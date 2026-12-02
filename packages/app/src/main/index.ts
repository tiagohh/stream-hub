import {
  type IpcMainInvokeEvent,
  app,
  BrowserWindow,
  Menu,
  Notification,
  Tray,
  clipboard,
  dialog,
  ipcMain,
  nativeImage,
  powerMonitor,
  powerSaveBlocker,
  safeStorage,
  shell,
} from "electron";
import { basename, join } from "node:path";
import { randomUUID } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { SecretStore } from "./secrets";
import { parseEnv } from "../shared/secrets";
import { configProblem } from "../shared/config";
import { uploadsProblem } from "../shared/uploads";
import { JsonStore } from "./jsonstore";
import { JobScheduler, notBuiltRunner } from "./scheduler";
import { jobsProblem } from "../shared/jobs";
import type { UploadsConfig } from "../shared/uploads";

const configPath = () => join(app.getPath("userData"), "config.json");

const secrets = new SecretStore(join(app.getPath("userData"), "secrets.json"), {
  available: () => safeStorage.isAsyncEncryptionAvailable(),
  encrypt: (plain) => safeStorage.encryptStringAsync(plain),
  decrypt: async (data) => {
    const { result, shouldReEncrypt } = await safeStorage.decryptStringAsync(data);
    return { value: result, stale: shouldReEncrypt };
  },
});

// Packaged builds ship the icon next to the app (extraResources); in dev it sits in build/.
const iconPath = () =>
  app.isPackaged ? join(process.resourcesPath, "icon.ico") : join(__dirname, "../../build/icon.ico");

let win: BrowserWindow | null = null;
let tray: Tray | null = null;
let quitting = false;

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();
else app.on("second-instance", () => showWindow());

function showWindow() {
  if (!win) return createWindow();
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

// Only our own window may call the IPC handlers (the packaged app is file://, dev is the Vite URL).
function trusted(e: IpcMainInvokeEvent) {
  const url = e.senderFrame?.url ?? "";
  if (win && e.sender !== win.webContents) throw new Error("Untrusted sender");
  const dev = process.env.ELECTRON_RENDERER_URL;
  try {
    const u = new URL(url);
    if (dev ? u.origin === new URL(dev).origin : u.protocol === "file:") return;
  } catch {
    // fall through
  }
  throw new Error("Untrusted sender");
}

function isAppUrl(url: string) {
  const dev = process.env.ELECTRON_RENDERER_URL;
  try {
    return dev ? new URL(url).origin === new URL(dev).origin : new URL(url).protocol === "file:";
  } catch {
    return false;
  }
}

function isHttps(url: string) {
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
}

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 760,
    backgroundColor: "#0b0b10",
    title: "StreamHub",
    icon: iconPath(),
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, "../preload/index.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: false,
    },
  });
  win.on("closed", () => (win = null));

  // Closing hides to tray so the scheduler keeps running.
  win.on("close", (e) => {
    if (!quitting) {
      e.preventDefault();
      win?.hide();
    }
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isHttps(url)) shell.openExternal(url);
    return { action: "deny" };
  });

  // The window must never leave the app; external pages open in the browser.
  const guard = (details: { url: string; preventDefault: () => void }) => {
    if (isAppUrl(details.url)) return;
    details.preventDefault();
    if (isHttps(details.url)) shell.openExternal(details.url);
  };
  win.webContents.on("will-navigate", guard);
  win.webContents.on("will-redirect", guard);
  const { session } = win.webContents;
  session.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
  session.setPermissionCheckHandler(() => false);

  if (process.env.ELECTRON_RENDERER_URL) win.loadURL(process.env.ELECTRON_RENDERER_URL);
  else win.loadFile(join(__dirname, "../renderer/index.html"));
}

function createTray() {
  tray = new Tray(nativeImage.createFromPath(iconPath()));
  tray.setToolTip("StreamHub");
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: "Open StreamHub", click: showWindow },
      { type: "separator" },
      {
        label: "Quit",
        click: () => {
          const waiting = scheduler.list().filter((j) => j.state === "scheduled" || j.state === "uploading");
          if (
            waiting.length &&
            dialog.showMessageBoxSync({
              type: "warning",
              buttons: ["Keep running", "Quit anyway"],
              defaultId: 0,
              cancelId: 0,
              title: "Posts are waiting",
              message: `${waiting.length} scheduled post(s) will not go out if you quit StreamHub.`,
            }) === 0
          )
            return;
          quitting = true;
          app.quit();
        },
      },
    ]),
  );
  tray.on("click", showWindow);
}

const configStore = new JsonStore(configPath(), configProblem);
const uploadsStore = new JsonStore(join(app.getPath("userData"), "uploads.json"), uploadsProblem);
const jobsStore = new JsonStore(join(app.getPath("userData"), "jobs.json"), jobsProblem);

let sleepBlock: number | null = null;
const scheduler = new JobScheduler(
  jobsStore,
  notBuiltRunner,
  () => new Date(),
  (job) => {
    if (!Notification.isSupported()) return;
    const n = new Notification({
      title: "StreamHub needs you",
      body: `${job.platform}: ${job.detail ?? "Open StreamHub to see what happened."}`,
    });
    n.on("click", showWindow);
    n.show();
  },
  // Keep the PC awake only while a job still needs StreamHub to be running.
  (pending) => {
    if (pending && sleepBlock === null) sleepBlock = powerSaveBlocker.start("prevent-app-suspension");
    if (!pending && sleepBlock !== null) {
      powerSaveBlocker.stop(sleepBlock);
      sleepBlock = null;
    }
  },
);

ipcMain.handle("config:load", (e) => (trusted(e), configStore.load()));
ipcMain.handle("config:save", (e, config: unknown) => (trusted(e), configStore.save(config)));
ipcMain.handle("uploads:load", (e) => (trusted(e), uploadsStore.load()));
ipcMain.handle("uploads:save", async (e, value: unknown) => {
  trusted(e);
  await uploadsStore.save(value);
  await scheduler.sync((value as UploadsConfig).plans);
});
ipcMain.handle("jobs:list", (e) => (trusted(e), scheduler.list()));

// Start with Windows, hidden in the tray, so scheduled posts survive a reboot once the user signs in.
const startupState = () => {
  const s = app.getLoginItemSettings({ args: ["--hidden"] });
  return {
    openAtLogin: s.openAtLogin,
    executableWillLaunchAtLogin: s.executableWillLaunchAtLogin ?? s.openAtLogin,
  };
};
ipcMain.handle("startup:get", (e) => (trusted(e), startupState()));
ipcMain.handle("startup:set", (e, on: unknown) => {
  trusted(e);
  app.setLoginItemSettings({ openAtLogin: on === true, args: ["--hidden"] });
  return startupState();
});

// The video path stays here; the renderer only gets an id, the name and the size.
const pickedVideos = new Map<string, string>();
ipcMain.handle("uploads:pick-video", async (e) => {
  trusted(e);
  const pick = await dialog.showOpenDialog(win ?? BrowserWindow.getAllWindows()[0], {
    title: "Choose your edited video",
    properties: ["openFile"],
    filters: [{ name: "Video", extensions: ["mp4", "mov", "m4v", "webm", "mkv", "avi"] }],
  });
  if (pick.canceled || !pick.filePaths[0]) return null;
  const file = pick.filePaths[0];
  const info = await stat(file);
  if (!info.isFile()) throw new Error("That is not a file");
  const id = randomUUID();
  pickedVideos.clear();
  pickedVideos.set(id, file);
  return { id, name: basename(file), size: info.size };
});

ipcMain.handle("storage:status", async (e) => {
  trusted(e);
  const available = await safeStorage.isAsyncEncryptionAvailable();
  const backend = process.platform === "linux" ? safeStorage.getSelectedStorageBackend() : "os";
  return { available, backend, weak: backend === "basic_text" || !available };
});

ipcMain.handle("secrets:status", (e) => (trusted(e), secrets.status()));
ipcMain.handle("secrets:set", (e, values: unknown) => {
  trusted(e);
  if (typeof values !== "object" || values === null) throw new Error("Invalid values");
  return secrets.setMany(values as Record<string, string>);
});
ipcMain.handle("secrets:clear", (e, name: unknown) => (trusted(e), secrets.clear(String(name))));

// The renderer never receives a secret; the main process puts it on the clipboard and clears it after 30 s
// (or when the app quits). Windows clipboard history (Win+V) may still keep a copy; Electron cannot opt out.
let copied: { value: string; timer: NodeJS.Timeout } | null = null;
async function clearCopied() {
  if (!copied) return;
  clearTimeout(copied.timer);
  const { value } = copied;
  copied = null;
  if ((await clipboard.readText()) === value) clipboard.clear();
}
ipcMain.handle("secrets:copy", async (e, name: unknown) => {
  trusted(e);
  const value = await secrets.get(String(name));
  if (!value) return false;
  await clearCopied();
  await clipboard.writeText(value);
  copied = { value, timer: setTimeout(clearCopied, 30_000) };
  return true;
});

ipcMain.handle("secrets:import-env", async (e) => {
  trusted(e);
  const pick = await dialog.showOpenDialog(win ?? BrowserWindow.getAllWindows()[0], {
    title: "Choose your .env file",
    properties: ["openFile", "showHiddenFiles"],
    filters: [{ name: "Environment file", extensions: ["env", "*"] }],
  });
  if (pick.canceled || !pick.filePaths[0]) return { canceled: true, imported: [] as string[] };
  const file = pick.filePaths[0];
  if ((await stat(file)).size > 100_000) throw new Error("That file is too large to be a .env file");
  const values = parseEnv(await readFile(file, "utf8"));
  if (Object.keys(values).length) await secrets.setMany(values);
  return { canceled: false, imported: Object.keys(values) };
});

if (gotLock) {
  app.whenReady().then(() => {
    if (!process.argv.includes("--hidden")) createWindow();
    createTray();
    void scheduler.start();
    // After sleep or unlock, check at once (a few seconds later so the network is back).
    powerMonitor.on("resume", () => scheduler.wake(5000));
    powerMonitor.on("unlock-screen", () => scheduler.wake(1000));
  });
}

app.on("before-quit", () => {
  quitting = true;
  scheduler.stop();
  void clearCopied();
});
