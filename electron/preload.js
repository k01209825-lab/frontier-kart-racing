// Frontier Kart Racing - Safe Electron Preload Bridge
'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('FKR_DESKTOP', {
  isElectron: true,
  platform: process.platform,
  toggleFullscreen: () => ipcRenderer.invoke('fkr:toggle-fullscreen'),
  isFullscreen: () => ipcRenderer.invoke('fkr:is-fullscreen'),
  quitApp: () => ipcRenderer.invoke('fkr:quit'),
  startLocalHost: (opts) => ipcRenderer.invoke('fkr:start-local-host', opts || {}),
  stopLocalHost: () => ipcRenderer.invoke('fkr:stop-local-host'),
  getLocalHostStatus: () => ipcRenderer.invoke('fkr:get-local-host-status'),
  getLanInfo: (port) => ipcRenderer.invoke('fkr:get-lan-info', port || 8765)
});
