const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('ember', {
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: (patch) => ipcRenderer.invoke('settings:set', patch),
  getDisplays: () => ipcRenderer.invoke('displays:get'),
  powerStatus: () => ipcRenderer.invoke('power:status'),
  setPower: (on) => ipcRenderer.invoke('power:set', on),
  startAmbient: () => ipcRenderer.invoke('ambient:start'),
  stopAmbient: () => ipcRenderer.invoke('ambient:stop'),
  deleteData: (opts) => ipcRenderer.invoke('data:delete', opts),
  dataPath: () => ipcRenderer.invoke('data:path'),
  version: () => ipcRenderer.invoke('app:version'),
  checkUpdates: () => ipcRenderer.invoke('update:check'),
  downloadUpdate: () => ipcRenderer.invoke('update:download'),
  installUpdate: () => ipcRenderer.invoke('update:install'),
  onUpdate: (fn) => ipcRenderer.on('update:event', (_e, ev) => fn(ev)),
  minimize:() => ipcRenderer.send('window:minimize'),
  maximize: () => ipcRenderer.send('window:maximize'),
  close: () => ipcRenderer.send('window:close'),
  onDisplaysChanged: (fn) => ipcRenderer.on('displays:changed', (_e, d) => fn(d)),
  onAmbientChanged: (fn) => ipcRenderer.on('ambient:changed', (_e, v) => fn(v)),
});
