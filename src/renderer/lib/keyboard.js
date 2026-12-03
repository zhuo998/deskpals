// 键盘、鼠标垫和桌子。坐标和打字角色一致：x=0 是角色中线。
(function (root) {
  const DP = root.DP || (root.DP = {});
  const SVGNS = 'http://www.w3.org/2000/svg';
  const KM = root.DPKeymap;

  // 键盘是给角色用的：它面朝你坐着，所以键盘转了 180°。
  // 画面上从上到下：空格那一排（靠它）……数字那一排（靠你）；左右也反过来，Q 在画面右边。
  // 键盘平放在桌上，斜着看过去，所以压得比较扁。
  const U = 9.7; // 一个键的宽度
  const ROW_Y = 182.5; // 画面上第一排（空格排）的顶部
  const ROW_H = 4.6; // 行距
  const KEY_H = 3.9;
  const NROW = 5;
  const screenRow = (r) => NROW - 1 - r; // 键位表的第 r 行画在第几排
  const rowScale = (d) => 0.92 + 0.02 * d; // 越靠近你越宽，看起来有一点透视
  const kx = (x, d) => -(x - 7.5) * U * rowScale(d);
  const TOP = ROW_Y - 2.5;
  const BOTTOM = ROW_Y + ROW_H * (NROW - 1) + KEY_H + 2.5;

  const COLORS = {
    base: '#e8dfd1', baseEdge: '#c9bca8', key: '#fffaf1', keyEdge: '#d9cfbf',
    mod: '#d9cfc0', accent: '#f39a7b', pressed: '#ffd36e', pressedEdge: '#d9a93c'
  };
  const MODS = new Set(['Backquote', 'Backspace', 'Tab', 'Backslash', 'CapsLock', 'Enter', 'Shift', 'ShiftRight', 'Ctrl', 'Alt', 'Meta', 'MetaRight', 'AltRight', 'Fn', 'CtrlRight']);

  function el(tag, attrs) {
    const e = document.createElementNS(SVGNS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }

  DP.KEYBOARD = { left: kx(15, 4) - 5, right: kx(0, 4) + 5, top: TOP, bottom: BOTTOM + 3 };
  // 鼠标垫在左边：角色面朝你坐着，它的右手在画面左边
  DP.MOUSEPAD = { x: -138, y: 191, w: 52, h: 16 };

  DP.drawDesk = function (x, w) {
    const gEl = el('g', { class: 'dp-desk hit' });
    gEl.appendChild(el('rect', { x: x + 4, y: 202, width: w - 8, height: 36, rx: 9, fill: '#b9844f' }));
    gEl.appendChild(el('rect', { x: x + 4, y: 202, width: w - 8, height: 11, rx: 5.5, fill: '#dcaa6f' }));
    gEl.appendChild(el('rect', { x: x + 10, y: 204, width: w - 20, height: 2.2, rx: 1.1, fill: '#f0c993', opacity: '.8' }));
    gEl.appendChild(el('path', { d: `M ${x + 14} 222 h ${w - 28}`, stroke: '#a7733f', 'stroke-width': 1.6, 'stroke-linecap': 'round', opacity: '.55' }));
    return gEl;
  };

  DP.createKeyboard = function () {
    const kb = el('g', { class: 'dp-keyboard hit' });
    const half = (d) => 7.5 * U * rowScale(d) + 4.5;
    const T0 = half(-0.6), B0 = half(NROW - 0.4);
    kb.appendChild(el('path', { d: `M ${-B0} ${BOTTOM} L ${-B0 + 1} ${BOTTOM + 3} L ${B0 - 1} ${BOTTOM + 3} L ${B0} ${BOTTOM} Z`, fill: COLORS.baseEdge, stroke: COLORS.baseEdge, 'stroke-width': 4, 'stroke-linejoin': 'round' }));
    kb.appendChild(el('path', { d: `M ${-T0} ${TOP} L ${T0} ${TOP} L ${B0} ${BOTTOM} L ${-B0} ${BOTTOM} Z`, fill: COLORS.base, stroke: COLORS.base, 'stroke-width': 4, 'stroke-linejoin': 'round' }));
    const keys = {};
    KM.ROWS.forEach((row, r) => {
      const d = screenRow(r);
      let x = 0;
      row.forEach(([name, w]) => {
        const y = ROW_Y + d * ROW_H;
        const x0 = kx(x + w, d) + 0.6;
        const x1 = kx(x, d) - 0.6;
        const base = name === 'Escape' || name === 'Enter' ? COLORS.accent : MODS.has(name) ? COLORS.mod : COLORS.key;
        const shadow = el('rect', { x: x0, y: y + 0.9, width: x1 - x0, height: KEY_H, rx: 1.2, fill: COLORS.keyEdge });
        const top = el('rect', { x: x0, y, width: x1 - x0, height: KEY_H - 0.5, rx: 1.2, fill: base });
        kb.appendChild(shadow);
        kb.appendChild(top);
        keys[name] = { top, base, cx: (x0 + x1) / 2, cy: y + KEY_H / 2, until: 0 };
        x += w;
      });
    });

    // 鼠标垫和鼠标
    const P = DP.MOUSEPAD;
    const mouseG = el('g', { class: 'dp-mouse hit' });
    mouseG.appendChild(el('rect', { x: P.x, y: P.y + 2, width: P.w, height: P.h, rx: 6, fill: '#6fa79f' }));
    mouseG.appendChild(el('rect', { x: P.x, y: P.y, width: P.w, height: P.h, rx: 6, fill: '#93c9c0' }));
    // 鼠标是给角色用的：按键朝外（朝你，画面下方），它的左键在画面右边。平放着斜看，所以是扁的
    const mouse = el('g', {});
    mouse.appendChild(el('ellipse', { cx: 0, cy: 1.8, rx: 8.3, ry: 6.6, fill: '#bfb5a8' }));
    mouse.appendChild(el('ellipse', { cx: 0, cy: 0, rx: 8, ry: 6.4, fill: '#fffaf1', stroke: '#cfc4b4', 'stroke-width': 1.2 }));
    const btnL = el('path', { d: 'M 7.6 0.8 Q 7.6 6.1 0 6.3 L 0 0.8 Z', fill: '#fffaf1', stroke: '#cfc4b4', 'stroke-width': 1 });
    const btnR = el('path', { d: 'M -7.6 0.8 Q -7.6 6.1 0 6.3 L 0 0.8 Z', fill: '#fffaf1', stroke: '#cfc4b4', 'stroke-width': 1 });
    mouse.appendChild(btnL);
    mouse.appendChild(btnR);
    mouse.appendChild(el('rect', { x: -1.2, y: 1.8, width: 2.4, height: 2.8, rx: 1.2, fill: '#b5aa9b' }));
    mouseG.appendChild(mouse);
    const mpos = { x: P.x + P.w / 2, y: P.y + P.h / 2, tx: P.x + P.w / 2, ty: P.y + P.h / 2 };
    let btnUntil = [0, 0];

    return {
      el: kb,
      mouseEl: mouseG,
      keyPos(name) {
        const k = keys[KM.resolve(name)];
        return k ? [k.cx, k.cy] : null;
      },
      // 某一侧的随机键（隐私模式或未知键）
      randomKey(side) {
        const names = Object.keys(keys).filter((n) => {
          const s = KM.side(n);
          return side === 'L' ? s === 'L' : s === 'R';
        });
        return names[Math.floor(Math.random() * names.length)];
      },
      press(name, t) {
        const k = keys[KM.resolve(name)];
        if (k) k.until = t + 0.14;
      },
      // nx, ny: -1..1
      setMouse(nx, ny) {
        mpos.tx = P.x + P.w / 2 + nx * (P.w / 2 - 10);
        mpos.ty = P.y + P.h / 2 + ny * (P.h / 2 - 5);
      },
      click(button, t) {
        btnUntil[button === 2 ? 1 : 0] = t + 0.14;
      },
      mousePos() {
        return [mpos.x, mpos.y];
      },
      update(t, dt) {
        for (const name in keys) {
          const k = keys[name];
          const on = t < k.until;
          if (on !== k.on) {
            k.on = on;
            k.top.setAttribute('fill', on ? COLORS.pressed : k.base);
            k.top.setAttribute('transform', on ? 'translate(0 0.9)' : '');
          }
        }
        const f = Math.min(1, dt * 18);
        mpos.x += (mpos.tx - mpos.x) * f;
        mpos.y += (mpos.ty - mpos.y) * f;
        mouse.setAttribute('transform', `translate(${mpos.x.toFixed(2)} ${mpos.y.toFixed(2)})`);
        btnL.setAttribute('fill', t < btnUntil[0] ? '#ffd36e' : '#fffaf1');
        btnR.setAttribute('fill', t < btnUntil[1] ? '#ffd36e' : '#fffaf1');
      }
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
