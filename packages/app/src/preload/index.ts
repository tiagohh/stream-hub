import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("streamhub", {
  storageStatus: (): Promise<{ available: boolean; backend: string; weak: boolean }> =>
    ipcRenderer.invoke("storage:status"),
  loadConfig: (): Promise<unknown | null> => ipcRenderer.invoke("config:load"),
  saveConfig: (config: unknown): Promise<void> => ipcRenderer.invoke("config:save", config),
  loadUploads: (): Promise<unknown | null> => ipcRenderer.invoke("uploads:load"),
  saveUploads: (value: unknown): Promise<void> => ipcRenderer.invoke("uploads:save", value),
  listJobs: (): Promise<unknown[]> => ipcRenderer.invoke("jobs:list"),
  // The renderer supplies nothing: the main process builds the sign-in address and returns status only.
  youtubeStatus: (): Promise<{ state: "connected" | "not_connected" | "unavailable"; connecting: boolean }> =>
    ipcRenderer.invoke("youtube:status"),
  youtubeConnect: (): Promise<{
    state: "connected" | "not_connected" | "unavailable";
    connecting: boolean;
  }> => ipcRenderer.invoke("youtube:connect"),
  youtubeDisconnect: (): Promise<{
    state: "connected" | "not_connected" | "unavailable";
    connecting: boolean;
  }> => ipcRenderer.invoke("youtube:disconnect"),
  facebookStatus: (): Promise<{
    state: "connected" | "not_connected" | "unavailable";
    connecting: boolean;
  }> => ipcRenderer.invoke("facebook:status"),
  facebookConnect: (): Promise<{
    state: "connected" | "not_connected" | "unavailable";
    connecting: boolean;
  }> => ipcRenderer.invoke("facebook:connect"),
  facebookDisconnect: (): Promise<{
    state: "connected" | "not_connected" | "unavailable";
    connecting: boolean;
  }> => ipcRenderer.invoke("facebook:disconnect"),
  getStartup: (): Promise<{ openAtLogin: boolean; executableWillLaunchAtLogin: boolean }> =>
    ipcRenderer.invoke("startup:get"),
  setStartup: (on: boolean): Promise<{ openAtLogin: boolean; executableWillLaunchAtLogin: boolean }> =>
    ipcRenderer.invoke("startup:set", on),
  pickVideo: (): Promise<{ id: string; name: string; size: number } | null> =>
    ipcRenderer.invoke("uploads:pick-video"),
  secretsStatus: (): Promise<Record<string, boolean>> => ipcRenderer.invoke("secrets:status"),
  secretsSet: (values: Record<string, string>): Promise<void> => ipcRenderer.invoke("secrets:set", values),
  secretsClear: (name: string): Promise<void> => ipcRenderer.invoke("secrets:clear", name),
  secretsCopy: (name: string): Promise<boolean> => ipcRenderer.invoke("secrets:copy", name),
  secretsImportEnv: (): Promise<{ canceled: boolean; imported: string[] }> =>
    ipcRenderer.invoke("secrets:import-env"),
});
