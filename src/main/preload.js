// 页面能用的接口：只开放这几个，页面拿不到 Node 和文件系统。
const { contextBridge, ipcRenderer } = require('electron');

function on(channel, cb) {
  const fn = (_e, payload) => cb(payload);
  ipcRenderer.on(channel, fn);
  return () => ipcRenderer.removeListener(channel, fn);
}

contextBridge.exposeInMainWorld('deskpals', {
  getConfig: () => ipcRenderer.invoke('config:get'),
  setConfig: (patch) => ipcRenderer.invoke('config:set', patch),
  onConfig: (cb) => on('config', cb),
  onStatus: (cb) => on('status', cb),
  onInput: (cb) => on('input', cb),
  onSettingsTab: (cb) => on('settings:tab', cb),

  setIgnoreMouse: (ignore) => ipcRenderer.send('scene:ignore-mouse', ignore),
  resizeScene: (w, h) => ipcRenderer.send('scene:resize', { w, h }),
  drag: (phase, x, y) => ipcRenderer.send('scene:drag', { phase, x, y }),
  showMenu: () => ipcRenderer.send('scene:menu'),
  openSettings: (tab) => ipcRenderer.send('open-settings', tab),
  openPermission: () => ipcRenderer.send('open-permission'),
  openRepo: () => ipcRenderer.send('open-repo'),

  exportCharacter: (def) => ipcRenderer.invoke('character:export', def),
  importCharacters: () => ipcRenderer.invoke('character:import')
});
