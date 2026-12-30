// The only bridge between the page and the computer. See src/native.ts.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("bigasan", {
  kind: "computer",
  deviceSecret: () => ipcRenderer.invoke("device-secret"),
  saveBackup: (day, text) => ipcRenderer.invoke("save-backup", day, text),
  showBackups: () => ipcRenderer.invoke("show-backups"),
  onLock: (lock) => {
    ipcRenderer.on("lock", () => lock());
  },
});
