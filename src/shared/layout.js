// 场景尺寸：主进程和页面共用，保证窗口大小和画面一致。
(function (root) {
  const LAYOUT = {
    TYPIST_W: 258, // 打字角色 + 键盘 + 鼠标垫
    TYPIST_ORIGIN: 150, // 打字角色中线距离它那一格左边的距离（左边留给鼠标垫）
    COMPANION_W: 104, // 每个陪伴角色占的宽度
    TOP: 26, // 头顶留白，放耳朵、爱心和 Zzz
    HEIGHT: 270,
    DESK_Y: 207, // 陪伴角色坐在桌面的这条线上
    MAX_COMPANIONS: 4
  };
  LAYOUT.sceneSize = function (companions, scale) {
    const n = Math.min(companions, LAYOUT.MAX_COMPANIONS);
    const w = LAYOUT.TYPIST_W + n * LAYOUT.COMPANION_W;
    return { w: Math.round(w * scale), h: Math.round(LAYOUT.HEIGHT * scale) };
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = LAYOUT;
  else root.DPLayout = LAYOUT;
})(typeof window !== 'undefined' ? window : globalThis);
