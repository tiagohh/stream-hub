import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("streamhub", {
  storageStatus: (): Promise<{ available: boolean; backend: string; weak: boolean }> =>
    ipcRenderer.invoke("storage:status"),
  loadConfig: (): Promise<unknown | null> => ipcRenderer.invoke("config:load"),
  saveConfig: (config: unknown): Promise<void> => ipcRenderer.invoke("config:save", config),
});
