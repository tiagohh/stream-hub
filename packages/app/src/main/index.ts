import {
  type IpcMainInvokeEvent,
  app,
  BrowserWindow,
  Menu,
  Tray,
  clipboard,
  dialog,
  ipcMain,
  nativeImage,
  safeStorage,
  shell,
} from "electron";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { readFile, rename, stat, writeFile } from "node:fs/promises";
import { SecretStore } from "./secrets";
import { parseEnv } from "../shared/secrets";
import { configProblem } from "../shared/config";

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
      { label: "Quit", click: () => ((quitting = true), app.quit()) },
    ]),
  );
  tray.on("click", showWindow);
}

const quarantine = (file: string) => rename(file, `${file}.corrupt-${Date.now()}`).catch(() => undefined);

ipcMain.handle("config:load", async (e) => {
  trusted(e);
  let text: string;
  try {
    text = await readFile(configPath(), "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw err;
  }
  try {
    const config = JSON.parse(text);
    if (!configProblem(config)) return config;
  } catch {
    // unreadable: keep a copy, start from defaults
  }
  await quarantine(configPath());
  return null;
});

let saveQueue: Promise<unknown> = Promise.resolve();
ipcMain.handle("config:save", (e, config: unknown) => {
  trusted(e);
  const problem = configProblem(config);
  if (problem) throw new Error(problem);
  const json = JSON.stringify(config, null, 2);
  if (Buffer.byteLength(json) > 1_000_000) throw new Error("Config too large");
  const run = saveQueue.then(async () => {
    const tmp = `${configPath()}.${randomUUID()}.tmp`;
    await writeFile(tmp, json);
    await rename(tmp, configPath());
  });
  saveQueue = run.catch(() => undefined);
  return run;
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
    createWindow();
    createTray();
  });
}

app.on("before-quit", () => {
  quitting = true;
  void clearCopied();
});
