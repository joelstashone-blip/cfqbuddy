// Atelier: the small, safe bridge between the studio page and macOS.
const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('atelierNative', {
  saveFile: (opts) => ipcRenderer.invoke('save-file', opts),
  pathFor: (file) => {
    try {
      return webUtils.getPathForFile(file) || null;
    } catch (e) {
      return null;
    }
  },
  onMenu: (cb) => ipcRenderer.on('menu', (_e, cmd) => cb(cmd)),
  onOpenFile: (cb) => ipcRenderer.on('open-file', (_e, f) => cb(f)),
});
