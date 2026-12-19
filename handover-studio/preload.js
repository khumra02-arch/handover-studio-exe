'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  isElectron: true,
  storeGet: (name) => ipcRenderer.invoke('store:get', name),
  storeSet: (name, data) => ipcRenderer.invoke('store:set', name, data),
  commitBatch: (payload) => ipcRenderer.invoke('batch:commit', payload),
  defaultAssets: () => ipcRenderer.invoke('assets:default'),
  fontCss: () => ipcRenderer.invoke('fonts:css'),
  appInfo: () => ipcRenderer.invoke('app:info'),
  openDataFolder: () => ipcRenderer.invoke('app:openData'),
  reveal: (p) => ipcRenderer.invoke('app:reveal', p),
  saveFile: (opts) => ipcRenderer.invoke('file:save', opts),
  openFile: (opts) => ipcRenderer.invoke('file:open', opts),
  print: (opts) => ipcRenderer.invoke('print:run', opts),
});
