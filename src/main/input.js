// 全局键鼠监听。只把“哪只手、哪个键、鼠标在哪”发给本机的画面，不保存、不上传。
const { screen, systemPreferences } = require('electron');
const { uIOhook, UiohookKey, EventType } = require('uiohook-napi');
const keymap = require('../shared/keymap');

const NAMES = {};
for (const [name, code] of Object.entries(UiohookKey)) if (!(code in NAMES)) NAMES[code] = name;

function create({ onEvent, isPrivate, isPaused }) {
  let started = false;
  let mouse = null;
  let mouseDirty = false;
  let timer = null;

  uIOhook.on('keydown', (e) => {
    if (isPaused()) return;
    const name = NAMES[e.keycode] || null;
    const side = keymap.side(name);
    onEvent({ t: 'key', side, name: isPrivate() ? null : name });
  });

  uIOhook.on('mousedown', (e) => {
    if (isPaused()) return;
    onEvent({ t: 'click', button: e.button });
  });

  uIOhook.on('wheel', () => {
    if (isPaused()) return;
    onEvent({ t: 'wheel' });
  });

  uIOhook.on('input', (e) => {
    if (e.type === EventType.EVENT_MOUSE_MOVED || e.type === EventType.EVENT_MOUSE_DRAGGED) {
      mouse = { x: e.x, y: e.y };
      mouseDirty = true;
    }
  });

  // 鼠标移动很频繁，每秒最多发 30 次
  function flushMouse() {
    if (!mouseDirty || !mouse || isPaused()) return;
    mouseDirty = false;
    let p = { x: mouse.x, y: mouse.y };
    if (process.platform === 'win32') p = screen.screenToDipPoint(p);
    const d = screen.getDisplayNearestPoint(p).bounds;
    const nx = ((p.x - d.x) / d.width) * 2 - 1;
    const ny = ((p.y - d.y) / d.height) * 2 - 1;
    onEvent({ t: 'mouse', x: p.x, y: p.y, nx, ny });
  }

  function hasPermission() {
    if (process.platform !== 'darwin') return true;
    return systemPreferences.isTrustedAccessibilityClient(false);
  }

  function start(prompt) {
    if (started) return true;
    if (!hasPermission()) {
      if (prompt) systemPreferences.isTrustedAccessibilityClient(true);
      return false;
    }
    try {
      uIOhook.start();
      started = true;
      timer = setInterval(flushMouse, 33);
      return true;
    } catch (err) {
      console.error('键鼠监听启动失败：', err);
      return false;
    }
  }

  function stop() {
    if (!started) return;
    clearInterval(timer);
    try { uIOhook.stop(); } catch (_) { /* 退出时忽略 */ }
    started = false;
  }

  return { start, stop, hasPermission, isStarted: () => started };
}

module.exports = { create };
