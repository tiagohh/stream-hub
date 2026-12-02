import { app, BrowserWindow, Menu, Tray, ipcMain, nativeImage, safeStorage, shell } from "electron";
import { join } from "node:path";
import { readFile, rename, writeFile } from "node:fs/promises";

const configPath = () => join(app.getPath("userData"), "config.json");

let win: BrowserWindow | null = null;
let tray: Tray | null = null;
let quitting = false;

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();
app.on("second-instance", () => showWindow());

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
  win.webContents.on("will-navigate", (e, url) => {
    const appUrl = process.env.ELECTRON_RENDERER_URL;
    if (appUrl && url.startsWith(appUrl)) return;
    e.preventDefault();
    if (isHttps(url)) shell.openExternal(url);
  });
  win.webContents.session.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));

  if (process.env.ELECTRON_RENDERER_URL) win.loadURL(process.env.ELECTRON_RENDERER_URL);
  else win.loadFile(join(__dirname, "../renderer/index.html"));
}

function createTray() {
  tray = new Tray(nativeImage.createEmpty());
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

ipcMain.handle("storage:status", () => {
  const available = safeStorage.isEncryptionAvailable();
  const backend = process.platform === "linux" ? safeStorage.getSelectedStorageBackend() : "os";
  return { available, backend, weak: backend === "basic_text" || !available };
});

if (gotLock) {
  app.whenReady().then(() => {
    createWindow();
    createTray();
  });
}

app.on("before-quit", () => (quitting = true));
