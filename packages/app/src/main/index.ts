import {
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
import { readFile, rename, stat, writeFile } from "node:fs/promises";
import { SecretStore } from "./secrets";
import { parseEnv } from "../shared/secrets";

const configPath = () => join(app.getPath("userData"), "config.json");

const secrets = new SecretStore(join(app.getPath("userData"), "secrets.json"), {
  available: () => safeStorage.isAsyncEncryptionAvailable(),
  encrypt: (plain) => safeStorage.encryptStringAsync(plain),
  decrypt: async (data) => (await safeStorage.decryptStringAsync(data)).result,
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
    },
  });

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
  win.webContents.on("will-navigate", (details) => {
    const appUrl = process.env.ELECTRON_RENDERER_URL;
    if (appUrl && new URL(details.url).origin === new URL(appUrl).origin) return;
    details.preventDefault();
    if (isHttps(details.url)) shell.openExternal(details.url);
  });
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

ipcMain.handle("config:load", async () => {
  try {
    return JSON.parse(await readFile(configPath(), "utf8"));
  } catch {
    return null;
  }
});

ipcMain.handle("config:save", async (_e, config: unknown) => {
  if (typeof config !== "object" || config === null) throw new Error("Invalid config");
  const json = JSON.stringify(config, null, 2);
  if (json.length > 1_000_000) throw new Error("Config too large");
  const tmp = `${configPath()}.tmp`;
  await writeFile(tmp, json);
  await rename(tmp, configPath());
});

ipcMain.handle("storage:status", async () => {
  const available = await safeStorage.isAsyncEncryptionAvailable();
  const backend = process.platform === "linux" ? safeStorage.getSelectedStorageBackend() : "os";
  return { available, backend, weak: backend === "basic_text" || !available };
});

ipcMain.handle("secrets:status", () => secrets.status());
ipcMain.handle("secrets:set", (_e, values: unknown) => {
  if (typeof values !== "object" || values === null) throw new Error("Invalid values");
  return secrets.setMany(values as Record<string, string>);
});
ipcMain.handle("secrets:clear", (_e, name: unknown) => secrets.clear(String(name)));

// The renderer never receives a secret; the main process puts it on the clipboard and clears it after 30 s.
ipcMain.handle("secrets:copy", async (_e, name: unknown) => {
  const value = await secrets.get(String(name));
  if (!value) return false;
  await clipboard.writeText(value);
  setTimeout(async () => {
    if ((await clipboard.readText()) === value) clipboard.clear();
  }, 30_000);
  return true;
});

ipcMain.handle("secrets:import-env", async () => {
  const pick = await dialog.showOpenDialog(win!, {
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

app.on("before-quit", () => (quitting = true));
