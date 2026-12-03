// DeskPals 主进程：桌宠窗口、菜单栏图标、设置窗口、键鼠监听。
const { app, BrowserWindow, Tray, Menu, ipcMain, screen, nativeImage, shell, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

const snapshotArg = process.argv.find((a) => a.startsWith('--snapshot='));
if (snapshotArg) {
  // 开发用：把图库或图标渲染成 PNG（npm run gallery / npm run icons）
  require('./snapshot').run(snapshotArg.split('=')[1], process.argv);
} else {
  main();
}

function main() {
  const config = require('./config');
  const LAYOUT = require('../shared/layout');
  const RENDERER = path.join(__dirname, '..', 'renderer');
  const ASSETS = path.join(__dirname, '..', 'assets');
  const PRELOAD = path.join(__dirname, 'preload.js');
  const pkg = require('../../package.json');
  const REPO_URL = pkg.homepage || 'https://github.com/';

  let scene = null;
  let settings = null;
  let tray = null;
  let input = null;
  let permissionTimer = null;
  let drag = null;

  if (!app.requestSingleInstanceLock()) {
    app.quit();
    return;
  }
  app.on('second-instance', () => openSettings());

  // ---------- 状态 ----------
  function status() {
    return {
      platform: process.platform,
      version: app.getVersion(),
      permission: input ? (input.isStarted() ? 'granted' : 'needed') : 'needed'
    };
  }

  function broadcast(channel, payload) {
    for (const w of [scene, settings]) if (w && !w.isDestroyed()) w.webContents.send(channel, payload);
  }

  function applyConfig(patch) {
    const before = config.get();
    const cfg = config.set(patch);
    if ('launchAtLogin' in patch && patch.launchAtLogin !== before.launchAtLogin) {
      app.setLoginItemSettings({ openAtLogin: !!cfg.launchAtLogin });
    }
    broadcast('config', cfg);
    buildMenus();
    return cfg;
  }

  // ---------- 桌宠窗口 ----------
  function defaultPosition(size) {
    const wa = screen.getPrimaryDisplay().workArea;
    return { x: Math.round(wa.x + wa.width - size.w - 24), y: Math.round(wa.y + wa.height - size.h - 4) };
  }

  function onScreen(pos, size) {
    return screen.getAllDisplays().some((d) => {
      const b = d.workArea;
      return pos.x + size.w / 2 > b.x && pos.x + size.w / 2 < b.x + b.width && pos.y + size.h / 2 > b.y && pos.y + size.h / 2 < b.y + b.height;
    });
  }

  function createScene() {
    const cfg = config.get();
    const size = LAYOUT.sceneSize((cfg.companions || []).length, cfg.scale || 1);
    let pos = cfg.position;
    if (!pos || !onScreen(pos, size)) pos = defaultPosition(size);

    scene = new BrowserWindow({
      x: pos.x, y: pos.y, width: size.w, height: size.h,
      frame: false, transparent: true, resizable: false, hasShadow: false,
      alwaysOnTop: true, skipTaskbar: true, focusable: false, fullscreenable: false,
      minimizable: false, maximizable: false, backgroundColor: '#00000000',
      title: 'DeskPals',
      webPreferences: { preload: PRELOAD, contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false }
    });
    scene.setAlwaysOnTop(true, 'floating');
    if (process.platform === 'darwin') scene.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
    scene.setIgnoreMouseEvents(true, { forward: true });
    scene.loadFile(path.join(RENDERER, 'scene', 'index.html'));
    scene.on('closed', () => { scene = null; });
    logRendererErrors(scene, '桌宠');
  }

  function resizeScene(w, h) {
    if (!scene) return;
    const b = scene.getBounds();
    if (b.width === w && b.height === h) return;
    // 以底边中点为准，换角色时窗口不会乱跳
    const cx = b.x + b.width / 2;
    const bottom = b.y + b.height;
    scene.setBounds({ x: Math.round(cx - w / 2), y: Math.round(bottom - h), width: w, height: h });
    savePosition();
  }

  function savePosition() {
    if (!scene) return;
    const b = scene.getBounds();
    config.set({ position: { x: b.x, y: b.y } });
  }

  function resetPosition() {
    if (!scene) return;
    const b = scene.getBounds();
    const pos = defaultPosition({ w: b.width, h: b.height });
    scene.setBounds({ ...pos, width: b.width, height: b.height });
    savePosition();
  }

  // 开发时把页面里的报错打印到终端
  function logRendererErrors(win, name) {
    if (app.isPackaged) return;
    win.webContents.on('console-message', (e) => {
      const level = e.level !== undefined ? e.level : 0;
      if (level === 'error' || level === 'warning' || level >= 2) console.log(`[${name}] ${e.message} (${e.sourceId || ''}:${e.lineNumber || ''})`);
    });
    win.webContents.on('render-process-gone', (_e, d) => console.log(`[${name}] 页面崩溃`, d.reason));
  }

  // ---------- 设置窗口 ----------
  function openSettings(tab) {
    if (settings && !settings.isDestroyed()) {
      settings.show();
      settings.focus();
      if (tab) settings.webContents.send('settings:tab', tab);
      return;
    }
    settings = new BrowserWindow({
      width: 980, height: 700, minWidth: 820, minHeight: 560,
      title: 'DeskPals 设置', show: false, backgroundColor: '#f6f1e8',
      webPreferences: { preload: PRELOAD, contextIsolation: true, nodeIntegration: false, sandbox: true }
    });
    settings.setMenuBarVisibility(false);
    settings.loadFile(path.join(RENDERER, 'settings', 'index.html'), tab ? { hash: tab } : undefined);
    settings.once('ready-to-show', () => {
      settings.show();
      if (process.platform === 'darwin') app.focus({ steal: true });
      settings.focus();
    });
    settings.on('closed', () => { settings = null; });
    logRendererErrors(settings, '设置');
  }

  // ---------- 菜单 ----------
  function menuTemplate() {
    const cfg = config.get();
    const sizes = [[0.7, '小'], [0.85, '中'], [1, '大'], [1.25, '特大']];
    return [
      { label: '设置与角色…', click: () => openSettings() },
      { type: 'separator' },
      { label: '暂停键鼠同步', type: 'checkbox', checked: !!cfg.paused, click: (i) => applyConfig({ paused: i.checked }) },
      { label: '隐私模式（隐藏键名和键位）', type: 'checkbox', checked: !!cfg.privacyMode, click: (i) => applyConfig({ privacyMode: i.checked }) },
      { label: '显示按键名', type: 'checkbox', checked: !!cfg.showKeyLabels, enabled: !cfg.privacyMode, click: (i) => applyConfig({ showKeyLabels: i.checked }) },
      { label: '大小', submenu: sizes.map(([v, l]) => ({ label: l, type: 'radio', checked: Math.abs((cfg.scale || 1) - v) < 0.01, click: () => applyConfig({ scale: v }) })) },
      { label: '回到右下角', click: resetPosition },
      { type: 'separator' },
      { label: '开机自动启动', type: 'checkbox', checked: !!cfg.launchAtLogin, click: (i) => applyConfig({ launchAtLogin: i.checked }) },
      { type: 'separator' },
      { label: '退出 DeskPals', click: () => app.quit() }
    ];
  }

  function buildMenus() {
    if (tray) tray.setContextMenu(Menu.buildFromTemplate(menuTemplate()));
  }

  function createTray() {
    let img;
    if (process.platform === 'darwin') {
      img = nativeImage.createFromPath(path.join(ASSETS, 'trayTemplate.png'));
      img.setTemplateImage(true);
    } else {
      img = nativeImage.createFromPath(path.join(ASSETS, 'tray.png')).resize({ width: 16, height: 16 });
    }
    tray = new Tray(img);
    tray.setToolTip('DeskPals 桌伴');
    buildMenus();
    if (process.platform === 'win32') tray.on('double-click', () => openSettings());
  }

  // ---------- 键鼠权限 ----------
  function startInput(prompt) {
    const ok = input.start(prompt);
    broadcast('status', status());
    if (!ok && !permissionTimer) {
      // 用户在系统设置里打开权限后，自动开始
      permissionTimer = setInterval(() => {
        if (input.start(false)) {
          clearInterval(permissionTimer);
          permissionTimer = null;
          broadcast('status', status());
        }
      }, 2000);
    }
  }

  function openPermissionSettings() {
    if (process.platform === 'darwin') {
      shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility');
    }
  }

  // ---------- IPC ----------
  ipcMain.handle('config:get', () => ({ config: config.get(), status: status() }));
  ipcMain.handle('config:set', (_e, patch) => applyConfig(patch || {}));

  ipcMain.on('scene:ignore-mouse', (_e, ignore) => {
    if (scene) scene.setIgnoreMouseEvents(!!ignore, { forward: true });
  });
  ipcMain.on('scene:resize', (_e, { w, h }) => resizeScene(Math.round(w), Math.round(h)));
  ipcMain.on('scene:drag', (_e, { phase, x, y }) => {
    if (!scene) return;
    if (phase === 'start') {
      const b = scene.getBounds();
      drag = { sx: x, sy: y, bx: b.x, by: b.y, w: b.width, h: b.height };
    } else if (phase === 'move' && drag) {
      scene.setBounds({ x: Math.round(drag.bx + x - drag.sx), y: Math.round(drag.by + y - drag.sy), width: drag.w, height: drag.h });
    } else if (phase === 'end') {
      drag = null;
      savePosition();
    }
  });
  ipcMain.on('scene:menu', () => {
    if (scene) Menu.buildFromTemplate(menuTemplate()).popup({ window: scene });
  });
  ipcMain.on('open-settings', (_e, tab) => openSettings(tab));
  ipcMain.on('open-permission', () => openPermissionSettings());
  ipcMain.on('open-repo', () => shell.openExternal(REPO_URL));

  ipcMain.handle('character:export', async (_e, def) => {
    const win = settings && !settings.isDestroyed() ? settings : undefined;
    const r = await dialog.showSaveDialog(win, {
      title: '导出角色',
      defaultPath: `${(def && def.name) || '角色'}.deskpal.json`,
      filters: [{ name: 'DeskPals 角色', extensions: ['json'] }]
    });
    if (r.canceled || !r.filePath) return false;
    const out = { format: 'deskpals-character', version: 1, character: def };
    fs.writeFileSync(r.filePath, JSON.stringify(out, null, 2));
    return true;
  });

  ipcMain.handle('character:import', async () => {
    const win = settings && !settings.isDestroyed() ? settings : undefined;
    const r = await dialog.showOpenDialog(win, {
      title: '导入角色',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'DeskPals 角色', extensions: ['json'] }]
    });
    if (r.canceled) return [];
    const result = [];
    for (const f of r.filePaths) {
      try {
        const j = JSON.parse(fs.readFileSync(f, 'utf8'));
        const c = j && j.format === 'deskpals-character' ? j.character : j;
        if (c && typeof c === 'object' && c.name && c.species) result.push(c);
      } catch (_) { /* 跳过读不了的文件 */ }
    }
    return result;
  });

  // 开发用：DESKPALS_DEV_CAPTURE=目录 npm start，会把桌宠和设置窗口截图保存到该目录后退出
  async function devCapture(dir) {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    fs.mkdirSync(dir, { recursive: true });
    await wait(2500);
    fs.writeFileSync(path.join(dir, 'scene.png'), (await scene.webContents.capturePage()).toPNG());
    for (const tab of ['characters', 'editor', 'general']) {
      openSettings(tab);
      await wait(tab === 'characters' ? 2500 : 1200);
      fs.writeFileSync(path.join(dir, `settings-${tab}.png`), (await settings.webContents.capturePage()).toPNG());
    }
    console.log('截图已保存到', dir);
    app.quit();
  }

  // ---------- 启动 ----------
  app.whenReady().then(() => {
    if (process.platform === 'darwin' && app.dock) app.dock.hide();
    config.load();
    createScene();
    createTray();
    input = require('./input').create({
      onEvent: (ev) => { if (scene) scene.webContents.send('input', ev); },
      isPrivate: () => !!config.get().privacyMode,
      isPaused: () => !!config.get().paused
    });
    scene.webContents.once('did-finish-load', () => startInput(!process.env.DESKPALS_DEV_CAPTURE));
    if (!app.isPackaged && process.env.DESKPALS_DEV_CAPTURE) devCapture(process.env.DESKPALS_DEV_CAPTURE);
    screen.on('display-removed', () => {
      if (!scene) return;
      const b = scene.getBounds();
      if (!onScreen(b, { w: b.width, h: b.height })) resetPosition();
    });
  });

  app.on('window-all-closed', (e) => e.preventDefault());
  app.on('before-quit', () => {
    if (input) input.stop();
    config.save();
  });
}
