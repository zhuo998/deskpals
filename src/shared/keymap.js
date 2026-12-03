// 键位表：主进程和页面共用。
// 把 uiohook 的按键名映射到画面里键盘的位置（行、列、宽度），并决定用左爪还是右爪。
(function (root) {
  // 每行：[按键名, 宽度(单位键)]，按真实键盘从左到右排列，每行总宽 15。
  const ROWS = [
    [['Backquote', 1], ['1', 1], ['2', 1], ['3', 1], ['4', 1], ['5', 1], ['6', 1], ['7', 1], ['8', 1], ['9', 1], ['0', 1], ['Minus', 1], ['Equal', 1], ['Backspace', 2]],
    [['Tab', 1.5], ['Q', 1], ['W', 1], ['E', 1], ['R', 1], ['T', 1], ['Y', 1], ['U', 1], ['I', 1], ['O', 1], ['P', 1], ['BracketLeft', 1], ['BracketRight', 1], ['Backslash', 1.5]],
    [['CapsLock', 1.75], ['A', 1], ['S', 1], ['D', 1], ['F', 1], ['G', 1], ['H', 1], ['J', 1], ['K', 1], ['L', 1], ['Semicolon', 1], ['Quote', 1], ['Enter', 2.25]],
    [['Shift', 2.25], ['Z', 1], ['X', 1], ['C', 1], ['V', 1], ['B', 1], ['N', 1], ['M', 1], ['Comma', 1], ['Period', 1], ['Slash', 1], ['ShiftRight', 2.75]],
    [['Ctrl', 1.25], ['Alt', 1.25], ['Meta', 1.25], ['Space', 6.25], ['MetaRight', 1.25], ['AltRight', 1.25], ['Fn', 1.25], ['CtrlRight', 1.25]]
  ];

  const LAYOUT = {}; // name -> { row, x(中心, 0..15), w }
  ROWS.forEach((row, r) => {
    let x = 0;
    row.forEach(([name, w]) => {
      LAYOUT[name] = { row: r, x: x + w / 2, w };
      x += w;
    });
  });

  // 键盘上没画出来的键，挑一个最接近的位置。
  const ALIAS = {
    Escape: 'Backquote', F1: '1', F2: '2', F3: '3', F4: '4', F5: '5', F6: '6',
    F7: '7', F8: '8', F9: '9', F10: '0', F11: 'Minus', F12: 'Equal',
    Delete: 'Backspace', Insert: 'Backspace', Home: 'Backslash', End: 'Enter',
    PageUp: 'Backslash', PageDown: 'Enter', ArrowUp: 'Slash', ArrowDown: 'CtrlRight',
    ArrowLeft: 'AltRight', ArrowRight: 'CtrlRight', PrintScreen: 'Equal',
    ScrollLock: 'Equal', Pause: 'Equal', NumLock: 'Backspace'
  };

  function position(name) {
    if (!name) return null;
    if (LAYOUT[name]) return LAYOUT[name];
    if (ALIAS[name]) return LAYOUT[ALIAS[name]];
    if (/^Numpad/.test(name)) return LAYOUT.Enter;
    if (/^F\d+$/.test(name)) return LAYOUT.Equal;
    return null;
  }

  // 画面上实际画出来的那个键
  function resolve(name) {
    if (!name) return null;
    if (LAYOUT[name]) return name;
    if (ALIAS[name]) return ALIAS[name];
    if (/^Numpad/.test(name)) return 'Enter';
    if (/^F\d+$/.test(name)) return 'Equal';
    return null;
  }

  // 左右手：键盘中线大约在 T/Y 之间（x=7）。空格交替，由页面决定。
  function side(name) {
    const p = position(name);
    if (!p) return 'R';
    if (name === 'Space') return 'S';
    return p.x < 7.2 ? 'L' : 'R';
  }

  const MAC_LABELS = { Meta: '⌘', MetaRight: '⌘', Alt: '⌥', AltRight: '⌥', Ctrl: '⌃', CtrlRight: '⌃', Shift: '⇧', ShiftRight: '⇧', CapsLock: '⇪' };
  const WIN_LABELS = { Meta: 'Win', MetaRight: 'Win', Alt: 'Alt', AltRight: 'Alt', Ctrl: 'Ctrl', CtrlRight: 'Ctrl', Shift: 'Shift', ShiftRight: 'Shift', CapsLock: 'Caps' };
  const LABELS = {
    Backquote: '`', Minus: '-', Equal: '=', Backspace: '⌫', Tab: '⇥', BracketLeft: '[', BracketRight: ']',
    Backslash: '\\', Semicolon: ';', Quote: "'", Enter: '⏎', Comma: ',', Period: '.', Slash: '/',
    Space: '空格', Escape: 'Esc', Delete: 'Del', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
    PageUp: 'PgUp', PageDown: 'PgDn', Home: 'Home', End: 'End', Fn: 'fn'
  };

  function label(name, platform) {
    if (!name) return '';
    const plat = platform === 'darwin' ? MAC_LABELS : WIN_LABELS;
    if (plat[name]) return plat[name];
    if (LABELS[name]) return LABELS[name];
    if (/^Numpad/.test(name)) return name.replace('Numpad', '');
    return name;
  }

  const api = { ROWS, LAYOUT, position, resolve, side, label };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DPKeymap = api;
})(typeof window !== 'undefined' ? window : globalThis);
