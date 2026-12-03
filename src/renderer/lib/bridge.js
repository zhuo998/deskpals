// 页面能用的接口（window.deskpals），由 Tauri 主程序提供。
// 没有 Tauri 的环境（截图工具、直接用浏览器打开）不定义它，页面会用自带的演示数据。
(function () {
  const T = window.__TAURI__;
  if (!T || !T.core || !T.event) return;
  const invoke = T.core.invoke;

  function on(name, cb) {
    const p = T.event.listen(name, (e) => cb(e.payload));
    return () => p.then((unlisten) => unlisten());
  }

  // 页面报错转给主程序打印，方便排查
  window.addEventListener('error', (e) => invoke('log', { msg: `${e.message} (${(e.filename || '').split('/').pop()}:${e.lineno})` }));
  window.addEventListener('unhandledrejection', (e) => invoke('log', { msg: `未处理的 Promise 错误：${e.reason}` }));

  window.deskpals = {
    getConfig: () => invoke('config_get'),
    setConfig: (patch) => invoke('config_set', { patch }),
    onConfig: (cb) => on('config', cb),
    onStatus: (cb) => on('status', cb),
    onInput: (cb) => on('input', cb),
    onPointer: (cb) => on('pointer', cb), // 鼠标相对桌宠窗口的位置（点穿时页面收不到鼠标事件，靠它判断指着谁）
    onSettingsTab: (cb) => on('settings:tab', cb),

    setIgnoreMouse: (ignore) => invoke('scene_ignore_mouse', { ignore: !!ignore }),
    resizeScene: (w, h) => invoke('scene_resize', { w, h }),
    startDrag: () => invoke('scene_drag'), // 交给系统拖动窗口，松手后主程序自己记住位置
    showMenu: () => invoke('scene_menu'),
    openSettings: (tab) => invoke('open_settings', { tab: tab || null }),
    openPermission: () => invoke('open_permission'),
    openRepo: () => invoke('open_repo'),

    exportCharacter: (def) => invoke('character_export', { def }),
    importCharacters: () => invoke('character_import')
  };
})();
