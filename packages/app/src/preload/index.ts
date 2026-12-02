import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("streamhub", {
  storageStatus: (): Promise<{ available: boolean; backend: string; weak: boolean }> =>
    ipcRenderer.invoke("storage:status"),
});
