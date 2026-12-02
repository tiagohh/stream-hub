import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("streamhub", {
  storageStatus: (): Promise<{ available: boolean; backend: string; weak: boolean }> =>
    ipcRenderer.invoke("storage:status"),
  loadConfig: (): Promise<unknown | null> => ipcRenderer.invoke("config:load"),
  saveConfig: (config: unknown): Promise<void> => ipcRenderer.invoke("config:save", config),
  secretsStatus: (): Promise<Record<string, boolean>> => ipcRenderer.invoke("secrets:status"),
  secretsSet: (values: Record<string, string>): Promise<void> => ipcRenderer.invoke("secrets:set", values),
  secretsClear: (name: string): Promise<void> => ipcRenderer.invoke("secrets:clear", name),
  secretsCopy: (name: string): Promise<boolean> => ipcRenderer.invoke("secrets:copy", name),
  secretsImportEnv: (): Promise<{ canceled: boolean; imported: string[] }> =>
    ipcRenderer.invoke("secrets:import-env"),
});
