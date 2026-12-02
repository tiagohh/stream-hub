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
import { pathToFileURL } from "node:url";
import { randomUUID } from "node:crypto";
import { appendFile, copyFile, mkdir, readFile, realpath, stat, unlink, writeFile } from "node:fs/promises";
import { release, version as osVersion } from "node:os";
import { SecretStore, guardCipher } from "./secrets";
import {
  FACEBOOK_SECRET_NAMES,
  YOUTUBE_SECRET_NAMES,
  parseEnv,
  parseSecretValues,
  secretCopyArg,
  secretNameArg,
} from "../shared/secrets";
import { configProblem } from "../shared/config";
import {
  bindProblem,
  defaultVideoPaths,
  prunePicks,
  uploadsProblem,
  videoPathsProblem,
  type VideoPaths,
} from "../shared/uploads";
import { JsonStore } from "./jsonstore";
import { JobScheduler, routedRunner } from "./scheduler";
import { YouTubeAuth, createYouTubeRunner } from "./youtube";
import { FacebookAuth, createFacebookRunner } from "./facebook";
import { isAllowedExternal } from "./external";
import { pathProblem } from "./videofile";
import { createLogger } from "./logger";
import { APP_ID } from "./appid";
import { isTrustedUrl } from "./trust";
import { errorPageUrl, isErrorPage } from "./errorpage";
import { defaultConfig } from "../shared/config";
import { writeFileAtomic } from "./atomicfile";
import { formatReport, reportFileName, runSelfCheck, summaryOf } from "./selfcheck";
import { jobsProblem } from "../shared/jobs";
import type { UploadsConfig } from "../shared/uploads";

const configPath = () => join(app.getPath("userData"), "config.json");

const secretCipher = guardCipher(
  {
    available: () => safeStorage.isAsyncEncryptionAvailable(),
    encrypt: (plain) => safeStorage.encryptStringAsync(plain),
    decrypt: async (data) => {
      const { result, shouldReEncrypt } = await safeStorage.decryptStringAsync(data);
      return { value: result, stale: shouldReEncrypt };
    },
  },
  () => process.argv.includes("--selftest"),
);
const secrets = new SecretStore(join(app.getPath("userData"), "secrets.json"), secretCipher);
// OAuth tokens live in their own file and namespace: the settings store, .env import and clipboard copy cannot reach them.
const youtubeTokens = new SecretStore(
  join(app.getPath("userData"), "youtube-secrets.json"),
  secretCipher,
  YOUTUBE_SECRET_NAMES,
);
const facebookTokens = new SecretStore(
  join(app.getPath("userData"), "facebook-secrets.json"),
  secretCipher,
  FACEBOOK_SECRET_NAMES,
);

// Packaged builds ship the icon next to the app (extraResources); in dev it sits in build/.
const iconPath = () =>
  app.isPackaged ? join(process.resourcesPath, "icon.ico") : join(__dirname, "../../build/icon.ico");

let win: BrowserWindow | null = null;
let tray: Tray | null = null;
let quitting = false;

// Must be set before ready so Windows toasts and the taskbar use the installer's identity (matches electron-builder appId).
app.setAppUserModelId(APP_ID);

const log = createLogger(join(app.getPath("userData"), "streamhub.log"));

// Notification objects are garbage collected (and their click handlers lost) unless something holds them.
const liveNotes = new Set<Notification>();
function notify(title: string, body: string, onClick?: () => void) {
  if (!Notification.isSupported()) return;
  const n = new Notification({ title, body });
  liveNotes.add(n);
  const release = () => void liveNotes.delete(n);
  n.on("click", () => {
    onClick?.();
    release();
  });
  n.on("close", release);
  n.show();
}

const smoke = process.argv.includes("--smoke");
// The self-check must work while StreamHub is already running, so it never takes the single-instance lock.
const selftest = process.argv.includes("--selftest");
const gotLock = selftest || app.requestSingleInstanceLock();
if (!gotLock) app.quit();

function showWindow() {
  if (!win) return createWindow();
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

// Only our own window may call the IPC handlers (the packaged app is file://, dev is the Vite URL).
function trusted(e: IpcMainInvokeEvent) {
  if (
    !win ||
    e.sender !== win.webContents ||
    e.senderFrame !== e.sender.mainFrame ||
    !isAppUrl(e.senderFrame?.url ?? "")
  ) {
    throw new Error("Untrusted sender");
  }
}

const rendererIndex = () => pathToFileURL(join(__dirname, "../renderer/index.html")).href;

const isAppUrl = (url: string) =>
  isTrustedUrl(url, {
    packaged: app.isPackaged,
    devUrl: process.env.ELECTRON_RENDERER_URL,
    indexFileUrl: rendererIndex(),
  });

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
    if (isAllowedExternal(url)) void shell.openExternal(url);
    return { action: "deny" };
  });

  // The window must never leave the app; allowlisted pages open in the browser, anything else is dropped.
  const guard = (details: { url: string; preventDefault: () => void }) => {
    if (isAppUrl(details.url)) return;
    details.preventDefault();
    if (isAllowedExternal(details.url)) void shell.openExternal(details.url);
  };
  win.webContents.on("will-navigate", guard);
  win.webContents.on("will-redirect", guard);
  const { session } = win.webContents;
  session.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
  session.setPermissionCheckHandler(() => false);

  // A blank window tells the owner nothing: log it, tell them, and show a plain error page.
  win.webContents.on("did-fail-load", (_e, code, description, url, isMainFrame) => {
    if (!isMainFrame || code === -3 || isErrorPage(url)) return; // -3 = aborted by a newer navigation
    reportProblem("The window failed to load", new Error(`${description} (${code}) ${url}`));
    void win?.loadURL(errorPageUrl(description));
  });

  if (!app.isPackaged && process.env.ELECTRON_RENDERER_URL) win.loadURL(process.env.ELECTRON_RENDERER_URL);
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
// Remembered video paths, keyed by opaque pick id. Only the main process reads this file.
const videoPathsStore = new JsonStore(join(app.getPath("userData"), "video-paths.json"), videoPathsProblem);
const loadPaths = async () => ((await videoPathsStore.load()) as VideoPaths | null) ?? defaultVideoPaths();
let pathsLock: Promise<unknown> = Promise.resolve();
const updatePaths = (fn: (p: VideoPaths) => VideoPaths | Promise<VideoPaths>) => {
  const run = pathsLock.then(async () => videoPathsStore.save(await fn(await loadPaths())));
  pathsLock = run.catch(() => undefined);
  return run;
};
const sessionPicks = new Set<string>();

const youtubeDeps = {
  settings: secrets,
  tokens: youtubeTokens,
  fetch: (...a: Parameters<typeof fetch>) => fetch(...a),
  now: () => Date.now(),
  loadPlans: async () => ((await uploadsStore.load()) as UploadsConfig | null)?.plans ?? [],
  loadPaths,
  // The URL is built in the main process (youtube.ts) and checked against the Google host allowlist there.
  openExternal: (url: string) => shell.openExternal(url),
};
const youtubeAuth = new YouTubeAuth(youtubeDeps);
const facebookDeps = {
  ...youtubeDeps,
  tokens: facebookTokens,
  // The URL is built in the main process (facebook.ts) and checked against the Meta host allowlist there.
};
const facebookAuth = new FacebookAuth(facebookDeps);

let sleepBlock: number | null = null;
const scheduler = new JobScheduler(
  jobsStore,
  routedRunner({
    youtube: createYouTubeRunner(youtubeDeps),
    facebook: createFacebookRunner(facebookDeps),
  }),
  () => new Date(),
  (job) =>
    notify(
      "StreamHub needs you",
      `${job.platform}: ${job.detail ?? "Open StreamHub to see what happened."}`,
      showWindow,
    ),
  // Keep the PC awake only while a job still needs StreamHub to be running.
  (pending) => {
    if (pending && sleepBlock === null) sleepBlock = powerSaveBlocker.start("prevent-app-suspension");
    if (!pending && sleepBlock !== null) {
      powerSaveBlocker.stop(sleepBlock);
      sleepBlock = null;
    }
  },
  (err) => reportProblem("The scheduler hit an error", err),
);

// Logged every time; the user is told at most once per 10 minutes so a repeating failure cannot spam.
let lastWarned = 0;
function reportProblem(message: string, err: unknown) {
  void log(message, err);
  if (Date.now() - lastWarned < 600_000) return;
  lastWarned = Date.now();
  notify(
    "StreamHub had a problem",
    "Scheduled posts may not go out. Details are in streamhub.log in the StreamHub data folder.",
    showWindow,
  );
}

// Starts the scheduler, then rebuilds jobs from the saved plans so a lost or quarantined jobs.json is restored.
async function startScheduler() {
  await scheduler.start();
  try {
    const saved = (await uploadsStore.load()) as UploadsConfig | null;
    if (saved) await scheduler.sync(saved.plans);
  } catch (err) {
    reportProblem("Could not rebuild jobs from the saved plans", err);
    scheduler.wake(0);
  }
}

ipcMain.handle("config:load", (e) => (trusted(e), configStore.load()));
ipcMain.handle("config:save", (e, config: unknown) => (trusted(e), configStore.save(config)));
ipcMain.handle("uploads:load", (e) => (trusted(e), uploadsStore.load()));
ipcMain.handle("uploads:save", async (e, value: unknown) => {
  trusted(e);
  // Validate first, then bind each plan's video to a file this app really picked, then save and sync.
  const problem = uploadsProblem(value);
  if (problem) throw new Error(problem);
  const cfg = value as UploadsConfig;
  const bind = bindProblem(cfg.plans, await loadPaths());
  if (bind) throw new Error(bind);
  await uploadsStore.save(cfg);
  await updatePaths((p) => prunePicks(p, cfg.plans, sessionPicks));
  await scheduler.sync(cfg.plans);
});
ipcMain.handle("jobs:list", (e) => (trusted(e), scheduler.list()));

ipcMain.handle("youtube:status", (e) => (trusted(e), youtubeAuth.status()));
ipcMain.handle("youtube:connect", (e) => (trusted(e), youtubeAuth.connect()));
ipcMain.handle("youtube:disconnect", (e) => (trusted(e), youtubeAuth.disconnect()));
ipcMain.handle("facebook:status", (e) => (trusted(e), facebookAuth.status()));
ipcMain.handle("facebook:connect", (e) => (trusted(e), facebookAuth.connect()));
ipcMain.handle("facebook:disconnect", (e) => (trusted(e), facebookAuth.disconnect()));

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
  // Registering the dev Electron binary as a login item would launch a bare Electron at sign-in.
  if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: on === true, args: ["--hidden"] });
  return startupState();
});

// The video path stays here (video-paths.json); the renderer only gets an opaque id, the name and the size.
ipcMain.handle("uploads:pick-video", async (e) => {
  trusted(e);
  const pick = await dialog.showOpenDialog(win ?? BrowserWindow.getAllWindows()[0], {
    title: "Choose your edited video",
    properties: ["openFile"],
    filters: [{ name: "Video", extensions: ["mp4", "mov", "m4v", "webm", "mkv", "avi"] }],
  });
  if (pick.canceled || !pick.filePaths[0]) return null;
  const file = pick.filePaths[0];
  const real = await realpath(file);
  const bad = pathProblem(real);
  if (bad) throw new Error(bad);
  const info = await stat(real);
  if (!info.isFile()) throw new Error("That is not a file");
  const id = randomUUID();
  const name = basename(real);
  sessionPicks.add(id);
  await updatePaths((p) => ({
    version: 1,
    picks: { ...p.picks, [id]: { path: real, name, size: info.size, mtimeMs: info.mtimeMs } },
  }));
  return { id, name, size: info.size };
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
  return secrets.setMany(parseSecretValues(values));
});
ipcMain.handle("secrets:clear", (e, name: unknown) => (trusted(e), secrets.clear(secretNameArg(name))));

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
  const value = await secrets.get(secretCopyArg(name));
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

// Packaged smoke test (CI): the window loads, the preload bridge answers, config.json can be written. Exit code is the result.
async function runSmoke() {
  const watchdog = setTimeout(() => void finishSmoke("timed out after 60 s"), 60_000);
  const finishSmoke = async (problem: string | null) => {
    clearTimeout(watchdog);
    await log(problem ? `SMOKE FAIL: ${problem}` : "SMOKE OK");
    app.exit(problem ? 1 : 0);
  };
  try {
    createWindow();
    const w = win!;
    await new Promise<void>((resolve, reject) => {
      w.webContents.once("did-finish-load", () => resolve());
      w.webContents.once("did-fail-load", (_e, _c, description) => reject(new Error(description)));
    });
    const bridge = await w.webContents.executeJavaScript(
      `(async () => { if (typeof window.streamhub?.loadConfig !== "function") return "missing"; await window.streamhub.loadConfig(); return "ok"; })()`,
    );
    if (bridge !== "ok") return await finishSmoke(`preload API is ${bridge}`);
    // A fresh user-data folder has no config.json until the owner saves once, so the smoke run saves the defaults.
    if ((await configStore.load()) === null) {
      await configStore.save(defaultConfig(Intl.DateTimeFormat().resolvedOptions().timeZone));
    }
    await stat(configPath());
    await finishSmoke(null);
  } catch (err) {
    await finishSmoke(err instanceof Error ? err.message : String(err));
  }
}

// Post-install self-check for the client: no window, no secrets read, writes a plain-text report.
async function runSelfTest() {
  const dir = app.getPath("userData");
  const logFile = join(dir, "streamhub.log");
  const readTextOrNull = (f: string) =>
    readFile(join(dir, f), "utf8").catch((e: NodeJS.ErrnoException) => {
      if (e.code === "ENOENT") return null;
      throw e;
    });
  const results = await runSelfCheck({
    versions: {
      app: app.getVersion(),
      electron: process.versions.electron,
      chrome: process.versions.chrome,
      node: process.versions.node,
      os: `${osVersion()} ${release()}`,
    },
    now: () => new Date(),
    userDataWritable: async () => {
      const probe = join(dir, `.selftest-${randomUUID()}.tmp`);
      await mkdir(dir, { recursive: true });
      await writeFile(probe, "x");
      await unlink(probe);
    },
    atomicWriteRoundTrip: async () => {
      const target = join(dir, `.selftest-${randomUUID()}.json`);
      await writeFileAtomic(target, "{}");
      await unlink(target);
    },
    logWritable: () => appendFile(logFile, `${new Date().toISOString()} self-check ran\n`),
    safeStorageAvailable: () => safeStorage.isAsyncEncryptionAvailable(),
    notificationSupported: () => Notification.isSupported(),
    head: async (url, timeoutMs) => {
      const r = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(timeoutMs) });
      return { status: r.status, date: r.headers.get("date") ?? undefined };
    },
    readJsonText: readTextOrNull,
    secretsFile: () =>
      stat(join(dir, "secrets.json")).then(
        (i) => ({ exists: true, size: i.size }),
        () => ({ exists: false, size: 0 }),
      ),
    loginItemEnabled: () => app.getLoginItemSettings({ args: ["--hidden"] }).openAtLogin,
    powerBlockRoundTrip: () => {
      const id = powerSaveBlocker.start("prevent-app-suspension");
      const started = powerSaveBlocker.isStarted(id);
      powerSaveBlocker.stop(id);
      return started;
    },
  });
  const places: Array<[string, string]> = [
    [dir, "<StreamHub data folder>"],
    [app.getPath("appData"), "%APPDATA%"],
    [app.getPath("home"), "%USERPROFILE%"],
    [app.getPath("temp"), "%TEMP%"],
  ];
  const now = new Date();
  const text = formatReport(
    results,
    {
      versions: {
        app: app.getVersion(),
        electron: process.versions.electron,
        chrome: process.versions.chrome,
        node: process.versions.node,
        os: `${osVersion()} ${release()}`,
      },
      now: () => now,
    },
    places,
  );
  const name = reportFileName(now);
  let problem = summaryOf(results).fail > 0;
  try {
    await writeFile(join(dir, name), text);
    await copyFile(join(dir, name), join(app.getPath("desktop"), name)).catch(() => undefined);
  } catch {
    problem = true;
  }
  app.exit(problem ? 1 : 0);
}

if (selftest) {
  app.whenReady().then(() => void runSelfTest().catch(() => app.exit(1)));
} else if (gotLock) {
  app.whenReady().then(() => {
    app.on("second-instance", () => showWindow());
    if (smoke) {
      void runSmoke();
      return;
    }
    if (!process.argv.includes("--hidden")) createWindow();
    createTray();
    void startScheduler();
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
