// 角色绘制：用参数画出猫、狗、仓鼠、老鼠、兔子和人物。
// 每个角色有两种姿势：typist（坐在键盘前打字）和 companion（坐在桌上陪伴）。
// 所有图形都是 SVG 字符串，动画时只改几个带 class 的元素的 transform。
(function (root) {
  const DP = root.DP || (root.DP = {});
  let uidSeq = 0;
  const uid = () => 'dp' + (++uidSeq).toString(36) + Math.random().toString(36).slice(2, 6);

  // ---------- 颜色工具 ----------
  function hexToRgb(hex) {
    let c = String(hex || '#999').replace('#', '');
    if (c.length === 3) c = c.split('').map((x) => x + x).join('');
    const n = parseInt(c, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  }
  // amt < 0 变暗，> 0 变亮，范围 -1..1
  function shade(hex, amt) {
    const [r, g, b] = hexToRgb(hex);
    const t = amt < 0 ? 0 : 255;
    const p = Math.abs(amt);
    return rgbToHex(r + (t - r) * p, g + (t - g) * p, b + (t - b) * p);
  }
  function luminance(hex) {
    const [r, g, b] = hexToRgb(hex);
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  }
  const outline = (hex) => shade(hex, luminance(hex) < 0.25 ? 0.25 : -0.38);
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

  DP.color = { shade, luminance, outline };

  // 每个物种在陪伴姿势下的缩放，让仓鼠小、人大一些。
  const COMPANION_SCALE = { cat: 0.58, dog: 0.62, hamster: 0.44, mouse: 0.42, rabbit: 0.5, human: 0.64 };
  DP.COMPANION_SCALE = COMPANION_SCALE;

  // ---------- 五官 ----------
  // 眼睛带“眼皮”：用裁剪把眼睛上半部分遮掉，就能半睁（懒、困）；全闭时换成一条弧线
  // （‿ 睡觉，^ 开心/享受）。
  function eye(x, y, def, small) {
    const iris = def.eye || '#2a211d';
    const rx = small ? 5 : 6.6;
    const ry = small ? 6 : 8.2;
    const lc = '#1d1715';
    const cid = uid();
    const cid2 = uid();
    const pupil = luminance(iris) > 0.28
      ? `<ellipse class="dp-pupil" rx="${rx * 0.52}" ry="${ry * 0.78}" fill="${lc}"/>`
      : '';
    return `<g transform="translate(${x},${y})"><g class="dp-eye" data-rx="${rx}" data-ry="${ry}">
      <clipPath id="${cid}"><path class="dp-lidclip" d="M ${-rx - 4} ${-ry - 4} H ${rx + 4} V ${ry + 4} H ${-rx - 4} Z"/></clipPath>
      <clipPath id="${cid2}"><ellipse rx="${rx + 1}" ry="${ry + 1}"/></clipPath>
      <g class="dp-blink" clip-path="url(#${cid})">
        <ellipse rx="${rx}" ry="${ry}" fill="${iris}" stroke="${lc}" stroke-width="1.2"/>
        ${pupil}
        <circle cx="${rx * 0.32}" cy="${-ry * 0.38}" r="${rx * 0.36}" fill="#fff"/>
        <circle cx="${-rx * 0.3}" cy="${ry * 0.38}" r="${rx * 0.15}" fill="#fff" opacity=".75"/>
      </g>
      <g clip-path="url(#${cid2})"><path class="dp-lidline" d="M 0 0" fill="none" stroke="${lc}" stroke-width="1.9" opacity="0"/></g>
      <path class="dp-shut" d="M ${-rx} 0 Q 0 ${ry * 0.6} ${rx} 0" fill="none" stroke="${lc}" stroke-width="2" stroke-linecap="round" opacity="0"/>
      <path class="dp-happy" d="M ${-rx} ${ry * 0.25} Q 0 ${-ry * 0.55} ${rx} ${ry * 0.25}" fill="none" stroke="${lc}" stroke-width="2" stroke-linecap="round" opacity="0"/>
    </g></g>`;
  }
  // 张开的嘴（打哈欠、吃东西、吹口哨）和伸出来的舌头（舔爪、舔嘴），平时缩成 0
  function mouthParts(y, w = 1) {
    return `<g transform="translate(0 ${y})">
      <g class="dp-mouth-s" transform="scale(0)">
        <ellipse cy="5" rx="${6.4 * w}" ry="5.6" fill="#6b2a35" stroke="#3a1c20" stroke-width="1.3"/>
        <ellipse cy="8" rx="${3.8 * w}" ry="2.4" fill="#f08a9c"/>
      </g>
      <g class="dp-lick" transform="scale(1 0)" opacity="0">
        <path d="M -3.6 0.5 Q -3.8 8 0 8.5 Q 3.8 8 3.6 0.5 Z" fill="#f4899b" stroke="#c94c62" stroke-width="1.2" stroke-linejoin="round"/>
        <path d="M 0 2 v 4" stroke="#c94c62" stroke-width="1" stroke-linecap="round"/>
      </g></g>`;
  }
  function eyes(ex, ey, def, small) {
    return `<g class="dp-eyes">${eye(-ex, ey, def, small)}${eye(ex, ey, def, small)}</g>`;
  }
  function blush(x, y, rx = 7.5) {
    return `<ellipse cx="${-x}" cy="${y}" rx="${rx}" ry="${rx * 0.55}" fill="#ff7f96" opacity=".32"/>
            <ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${rx * 0.55}" fill="#ff7f96" opacity=".32"/>`;
  }
  function whiskers(x, y, color) {
    const one = `<path d="M ${-x} ${y} L ${-x - 20} ${y - 5} M ${-x} ${y + 5} L ${-x - 21} ${y + 6}" />`;
    return `<g stroke="${color}" stroke-width="1.3" stroke-linecap="round" opacity=".55" fill="none">
      ${one}<g transform="scale(-1,1)">${one}</g></g>`;
  }
  function catMouth(y, color) {
    return `<path d="M -7 ${y} q 3.5 5 7 0 q 3.5 5 7 0" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
  }

  // ---------- 头部（中心在 0,0，脸宽约 108） ----------
  function headCat(def, id) {
    const fur = def.fur;
    const ol = outline(fur);
    const p = def.pattern || 'solid';
    const pc = def.patternColor || shade(fur, -0.3);
    const pc2 = def.patternColor2 || '#3b3338';
    const inner = def.earInner || '#f7b8c0';
    const earFillL = (p === 'points' || p === 'tuxedo') ? pc : (p === 'cow' || p === 'calico') ? pc2 : fur;
    const earFillR = (p === 'points' || p === 'tuxedo' || p === 'cow') ? (p === 'cow' ? fur : pc) : (p === 'calico' ? def.patternColor : fur);
    const earShape = (fill, innerC) => `
      <path d="M -50 -8 Q -55 -54 -42 -70 Q -36 -75 -30 -69 Q -16 -54 -6 -40 Z" fill="${fill}" stroke="${ol}" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M -41 -21 Q -43 -47 -36 -58 Q -25 -48 -18 -38 Z" fill="${innerC}"/>`;
    let ears = `<g class="dp-ear" data-px="-30" data-py="-36">${earShape(earFillL, inner)}</g>
                <g transform="scale(-1,1)"><g class="dp-ear" data-px="-30" data-py="-36">${earShape(earFillR, inner)}</g></g>`;

    let patternSvg = '';
    if (p === 'tabby') {
      patternSvg = `<g stroke="${pc}" stroke-width="4.5" stroke-linecap="round" fill="none">
        <path d="M -12 -42 q 2 8 0 15"/><path d="M 0 -45 q 0 10 0 18"/><path d="M 12 -42 q -2 8 0 15"/>
        <path d="M -54 -2 q 9 1 15 -2"/><path d="M -53 8 q 9 0 13 -3"/>
        <path d="M 54 -2 q -9 1 -15 -2"/><path d="M 53 8 q -9 0 -13 -3"/></g>`;
    } else if (p === 'points') {
      patternSvg = `<ellipse cx="0" cy="12" rx="27" ry="23" fill="${pc}" opacity=".88"/>
                    <ellipse cx="0" cy="10" rx="34" ry="29" fill="${pc}" opacity=".22"/>`;
    } else if (p === 'calico') {
      patternSvg = `<path d="M -60 -50 L 2 -50 Q -4 -20 -22 -14 Q -44 -8 -60 4 Z" fill="${def.patternColor}"/>
                    <path d="M 60 -50 L 14 -50 Q 20 -28 36 -20 Q 50 -14 60 -8 Z" fill="${pc2}"/>`;
    } else if (p === 'tuxedo') {
      patternSvg = `<path d="M -26 46 Q -30 14 -10 4 Q -4 -12 0 -30 Q 4 -12 10 4 Q 30 14 26 46 Z" fill="${def.belly || '#fff'}"/>`;
    } else if (p === 'cow') {
      patternSvg = `<path d="M -60 -50 L 6 -50 Q 4 -22 -14 -12 Q -36 -2 -60 -10 Z" fill="${pc2}"/>
                    <ellipse cx="38" cy="22" rx="9" ry="7" fill="${pc2}"/>`;
    }
    const clip = patternSvg ? `<clipPath id="${id}-face"><ellipse rx="54" ry="45"/></clipPath>` : '';
    const muzzle = (p === 'solid' || p === 'tabby')
      ? `<ellipse cx="0" cy="17" rx="19" ry="12.5" fill="${def.belly || shade(fur, 0.35)}" opacity=".95"/>` : '';
    const lineC = luminance(fur) < 0.25 ? '#c9b8c4' : '#6b4f45';
    return {
      ears,
      head: `${clip}${ears}
        <ellipse rx="54" ry="45" fill="${fur}" stroke="${ol}" stroke-width="2.4"/>
        ${patternSvg ? `<g clip-path="url(#${id}-face)">${patternSvg}</g>` : ''}
        <g class="dp-face">${muzzle}
        ${eyes(19, 1, def)}
        <path d="M -4.5 9 h 9 q -1 4.5 -4.5 5.5 q -3.5 -1 -4.5 -5.5 z" fill="${def.nose || '#f08a9c'}"/>
        ${catMouth(15, lineC)}
        ${mouthParts(16)}
        ${blush(31, 15)}
        ${whiskers(34, 11, lineC)}</g>`,
      mouthY: 18
    };
  }

  function headDog(def, id) {
    const fur = def.fur;
    const ol = outline(fur);
    const muz = def.belly || '#fff8ee';
    const earC = def.earColor || fur;
    const inner = def.earInner || shade(fur, -0.15);
    const p = def.pattern || 'plain';
    let ears = '';
    let frontEars = '';
    if (def.ears === 'floppy') {
      const e = `<path d="M -40 -30 Q -66 -30 -64 4 Q -62 30 -48 34 Q -40 32 -38 8 Z" fill="${earC}" stroke="${ol}" stroke-width="2.4" stroke-linejoin="round"/>`;
      frontEars = `<g class="dp-ear" data-px="-42" data-py="-26">${e}</g><g transform="scale(-1,1)"><g class="dp-ear" data-px="-42" data-py="-26">${e}</g></g>`;
    } else {
      const e = `<path d="M -52 -10 Q -54 -54 -40 -70 Q -33 -75 -27 -68 Q -16 -52 -8 -38 Z" fill="${earC}" stroke="${ol}" stroke-width="2.4" stroke-linejoin="round"/>
                 <path d="M -42 -22 Q -43 -48 -35 -58 Q -24 -47 -18 -38 Z" fill="${inner}"/>`;
      ears = `<g class="dp-ear" data-px="-30" data-py="-36">${e}</g><g transform="scale(-1,1)"><g class="dp-ear" data-px="-30" data-py="-36">${e}</g></g>`;
    }
    let patternSvg = '';
    if (p === 'husky') {
      patternSvg = `<path d="M -60 8 Q -34 -6 -16 0 Q -10 -18 0 -16 Q 10 -18 16 0 Q 34 -6 60 8 L 60 60 L -60 60 Z" fill="${muz}"/>`;
    } else if (p === 'shiba') {
      patternSvg = `<ellipse cx="-32" cy="18" rx="20" ry="15" fill="${muz}"/><ellipse cx="32" cy="18" rx="20" ry="15" fill="${muz}"/>`;
    }
    const brows = (p === 'husky' || p === 'shiba')
      ? `<ellipse cx="-18" cy="-17" rx="5.5" ry="4" fill="${muz}"/><ellipse cx="18" cy="-17" rx="5.5" ry="4" fill="${muz}"/>` : '';
    let fluff = '';
    if (p === 'curly') {
      // 泰迪：一圈卷毛
      const pts = [];
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        pts.push(`<circle cx="${(Math.cos(a) * 50).toFixed(1)}" cy="${(Math.sin(a) * 42).toFixed(1)}" r="13" fill="${fur}" stroke="${ol}" stroke-width="2.2"/>`);
      }
      fluff = pts.join('');
    }
    return {
      ears: ears + frontEars,
      head: `<clipPath id="${id}-face"><ellipse rx="55" ry="46"/></clipPath>
        ${ears}${fluff}
        <ellipse rx="55" ry="46" fill="${fur}" stroke="${p === 'curly' ? 'none' : ol}" stroke-width="2.4"/>
        <g clip-path="url(#${id}-face)">${patternSvg}</g>
        <g class="dp-face">${brows}
        <ellipse cx="0" cy="19" rx="23" ry="16" fill="${muz}"/>
        ${eyes(19, -3, def)}
        <ellipse cx="0" cy="10" rx="8.5" ry="6" fill="#2b2222"/>
        <ellipse cx="-2.5" cy="8" rx="2.6" ry="1.5" fill="#fff" opacity=".7"/>
        <path d="M 0 16 v 4" stroke="#3a2a28" stroke-width="2" stroke-linecap="round"/>
        <g class="dp-tongue" opacity="0"><path d="M -5 22 q 5 12 10 0 z" fill="#ff7b8e" stroke="#c94c62" stroke-width="1.4"/></g>
        <path d="M -9 20 q 4.5 5 9 0 q 4.5 5 9 0" fill="none" stroke="#3a2a28" stroke-width="2" stroke-linecap="round"/>
        ${mouthParts(20, 1.15)}
        ${blush(33, 14)}</g>
        ${frontEars}`,
      mouthY: 22
    };
  }

  function headRodent(def, id) {
    // hamster（仓鼠）和 mouse（老鼠）
    const isMouse = def.species === 'mouse';
    const fur = def.fur;
    const ol = outline(fur);
    const inner = def.earInner || '#f7b2bf';
    const belly = def.belly || '#fffaf2';
    const er = isMouse ? 22 : 13;
    const ex = isMouse ? 38 : 34;
    const ey = isMouse ? -36 : -38;
    const ear = (x) => `<g class="dp-ear" data-px="${x * 0.7}" data-py="${ey + 8}">
      <circle cx="${x}" cy="${ey}" r="${er}" fill="${fur}" stroke="${ol}" stroke-width="2.4"/>
      <circle cx="${x}" cy="${ey + 1}" r="${er * 0.62}" fill="${inner}"/></g>`;
    // 腮帮子：吃东西时从脸两边鼓出来（仓鼠囤粮）
    const fw = isMouse ? 48 : 54;
    const puff = [-1, 1].map((s) => `<g class="dp-puff" data-cx="${s * (fw - 8)}" data-cy="16" transform="scale(0)">
      <circle cx="${s * (fw - 8)}" cy="16" r="19" fill="${fur}" stroke="${ol}" stroke-width="2.4"/></g>`).join('');
    return {
      ears: ear(-ex) + ear(ex),
      mouthY: 18,
      head: `${ear(-ex)}${ear(ex)}${puff}
        <clipPath id="${id}-face"><ellipse rx="${isMouse ? 48 : 54}" ry="44"/></clipPath>
        <ellipse rx="${isMouse ? 48 : 54}" ry="44" fill="${fur}"/>
        <g clip-path="url(#${id}-face)">
        ${isMouse ? `<ellipse cx="0" cy="18" rx="22" ry="15" fill="${belly}"/>`
                  : `<ellipse cx="-25" cy="20" rx="21" ry="17" fill="${belly}"/><ellipse cx="25" cy="20" rx="21" ry="17" fill="${belly}"/><ellipse cx="0" cy="26" rx="18" ry="16" fill="${belly}"/>`}
        </g>
        <ellipse rx="${isMouse ? 48 : 54}" ry="44" fill="none" stroke="${ol}" stroke-width="2.4"/>
        <g class="dp-face">${eyes(isMouse ? 17 : 19, -1, def, true)}
        <ellipse cx="0" cy="11" rx="4" ry="3" fill="${def.nose || '#f08a9c'}"/>
        <path d="M -5 16 q 2.5 3.5 5 0 q 2.5 3.5 5 0" fill="none" stroke="#6b4f45" stroke-width="1.6" stroke-linecap="round"/>
        ${mouthParts(16.5, 0.8)}
        ${blush(30, 14, 7)}
        ${whiskers(isMouse ? 26 : 30, 12, '#6b4f45')}</g>`
    };
  }

  function headRabbit(def, id) {
    const fur = def.fur;
    const ol = outline(fur);
    const inner = def.earInner || '#f7b2bf';
    const ear = `<g class="dp-ear" data-px="-18" data-py="-38">
      <ellipse cx="-20" cy="-68" rx="13" ry="32" fill="${fur}" stroke="${ol}" stroke-width="2.4" transform="rotate(-12 -20 -40)"/>
      <ellipse cx="-20" cy="-66" rx="6.5" ry="23" fill="${inner}" transform="rotate(-12 -20 -40)"/></g>`;
    return {
      ears: `${ear}<g transform="scale(-1,1)">${ear}</g>`,
      head: `${ear}<g transform="scale(-1,1)">${ear}</g>
        <ellipse rx="52" ry="44" fill="${fur}" stroke="${ol}" stroke-width="2.4"/>
        <g class="dp-face"><ellipse cx="0" cy="17" rx="16" ry="11" fill="${def.belly || shade(fur, 0.4)}"/>
        ${eyes(19, 0, def)}
        <path d="M -3.5 10 h 7 q -1 3.5 -3.5 4.5 q -2.5 -1 -3.5 -4.5 z" fill="${def.nose || '#f08a9c'}"/>
        <path d="M 0 14.5 v 3 M -6 19 q 3 3 6 -1.5 q 3 4.5 6 1.5" fill="none" stroke="#6b4f45" stroke-width="1.6" stroke-linecap="round"/>
        ${mouthParts(18.5, 0.85)}
        <rect x="-3" y="18.5" width="6" height="4.5" rx="1" fill="#fff" stroke="#c8bcb4" stroke-width=".8"/>
        ${blush(31, 14)}</g>`,
      mouthY: 21
    };
  }

  const HAIR_BACK = {
    long: 'M -50 -6 C -58 -64 58 -64 50 -6 L 56 56 Q 30 68 0 64 Q -30 68 -56 56 Z',
    bob: 'M -50 -6 C -58 -64 58 -64 50 -6 L 56 34 Q 30 46 0 44 Q -30 46 -56 34 Z',
    pigtails: '',
    buns: '',
    short: '', spiky: '', buzz: '', bald: ''
  };
  const HAIR_FRONT = {
    long: 'M -48 0 C -56 -52 -20 -66 4 -62 C 36 -60 56 -40 48 0 C 42 -22 28 -32 10 -34 C 2 -22 -14 -18 -26 -22 C -36 -18 -44 -10 -48 0 Z',
    bob: 'M -48 0 C -56 -52 -20 -66 4 -62 C 36 -60 56 -40 48 0 C 44 -18 36 -24 26 -26 L 18 -18 L 8 -26 L -4 -18 L -14 -26 L -24 -18 C -34 -20 -42 -12 -48 0 Z',
    pigtails: 'M -48 0 C -56 -52 -20 -66 4 -62 C 36 -60 56 -40 48 0 C 42 -22 28 -32 10 -34 C 2 -22 -14 -18 -26 -22 C -36 -18 -44 -10 -48 0 Z',
    buns: 'M -47 -4 C -52 -50 -20 -62 2 -60 C 30 -60 52 -44 47 -4 C 42 -22 30 -28 16 -28 L 8 -20 L 0 -28 L -8 -20 L -16 -28 C -30 -28 -42 -20 -47 -4 Z',
    short: 'M -46 -4 C -50 -50 -20 -62 2 -60 C 30 -60 52 -44 46 -4 C 44 -22 38 -30 30 -34 C 14 -28 -12 -30 -30 -34 C -38 -28 -44 -18 -46 -4 Z',
    spiky: 'M -46 -6 C -50 -36 -42 -52 -30 -58 L -26 -72 L -14 -61 L -2 -76 L 8 -61 L 22 -72 L 26 -56 C 42 -50 50 -34 46 -6 C 40 -24 30 -30 18 -30 L 10 -38 L 2 -28 L -10 -36 L -18 -28 C -30 -28 -40 -20 -46 -6 Z',
    buzz: 'M -44 -14 C -44 -46 -20 -58 0 -58 C 20 -58 44 -46 44 -14 C 30 -30 -30 -30 -44 -14 Z',
    bald: ''
  };

  function headHuman(def, id) {
    const skin = def.skin || '#ffd9bf';
    const ol = shade(skin, -0.35);
    const hair = def.hair || '#3b2a24';
    const hol = shade(hair, luminance(hair) < 0.2 ? 0.2 : -0.35);
    const style = def.hairStyle || 'short';
    let back = '';
    if (HAIR_BACK[style]) back += `<path d="${HAIR_BACK[style]}" fill="${hair}" stroke="${hol}" stroke-width="2.4" stroke-linejoin="round"/>`;
    if (style === 'pigtails') {
      back += [-1, 1].map((s) => `<ellipse cx="${s * 58}" cy="22" rx="15" ry="28" fill="${hair}" stroke="${hol}" stroke-width="2.4" transform="rotate(${s * -14} ${s * 58} 22)"/>
        <circle cx="${s * 50}" cy="-4" r="5" fill="${def.accent || '#ff6b8a'}"/>`).join('');
    }
    if (style === 'buns') {
      back += [-1, 1].map((s) => `<circle cx="${s * 34}" cy="-54" r="17" fill="${hair}" stroke="${hol}" stroke-width="2.4"/>`).join('');
    }
    const front = HAIR_FRONT[style] ? `<path d="${HAIR_FRONT[style]}" fill="${hair}" stroke="${hol}" stroke-width="2.4" stroke-linejoin="round"/>` : '';
    let acc = '';
    if (def.accessory === 'glasses') {
      acc = `<g fill="rgba(255,255,255,.18)" stroke="#2d2a2a" stroke-width="2.6">
        <circle cx="-17" cy="6" r="11.5"/><circle cx="17" cy="6" r="11.5"/></g>
        <path d="M -5.5 4 q 5.5 -4 11 0" fill="none" stroke="#2d2a2a" stroke-width="2.4"/>`;
    } else if (def.accessory === 'bow') {
      const c = def.accent || '#ff6b8a';
      acc = `<g transform="translate(30,-46) rotate(18)">
        <path d="M 0 0 L -15 -10 Q -18 0 -15 10 Z M 0 0 L 15 -10 Q 18 0 15 10 Z" fill="${c}" stroke="${shade(c, -0.35)}" stroke-width="1.8" stroke-linejoin="round"/>
        <circle r="4.5" fill="${shade(c, -0.12)}" stroke="${shade(c, -0.35)}" stroke-width="1.6"/></g>`;
    } else if (def.accessory === 'beard') {
      acc = `<path d="M -30 16 Q -28 46 0 48 Q 28 46 30 16 Q 22 30 0 30 Q -22 30 -30 16 Z" fill="${hair}" opacity=".9"/>`;
    }
    const browY = -10;
    const brows = style === 'bald' && def.accessory !== 'glasses' ? '' :
      `<path d="M -23 ${browY} q 6 -4 12 0 M 11 ${browY} q 6 -4 12 0" fill="none" stroke="${hair}" stroke-width="2.6" stroke-linecap="round"/>`;
    return {
      ears: '',
      head: `${back}
        <circle cx="-45" cy="8" r="8.5" fill="${skin}" stroke="${ol}" stroke-width="2.2"/>
        <circle cx="45" cy="8" r="8.5" fill="${skin}" stroke="${ol}" stroke-width="2.2"/>
        <ellipse rx="45" ry="47" fill="${skin}" stroke="${ol}" stroke-width="2.4"/>
        <g class="dp-face">${eyes(16, 7, def)}
        ${brows}
        <path d="M -1 15 q 1.5 2 3 0" fill="none" stroke="${ol}" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M -7 24 q 7 6 14 0" fill="none" stroke="#b4555a" stroke-width="2.2" stroke-linecap="round"/>
        ${mouthParts(24.5)}
        ${blush(27, 20)}
        ${def.accessory === 'bow' ? '' : acc}</g>
        ${front}${def.accessory === 'bow' ? acc : ''}`,
      mouthY: 27
    };
  }

  // 大头贴：用照片当脸。动物会保留耳朵，人只有一圈白边。
  function headPhoto(def, id) {
    const ring = def.photoRing || '#ffffff';
    let ears = '';
    if (def.species !== 'human') {
      const base = { ...def, photo: null };
      ears = HEAD[def.species] ? HEAD[def.species](base, id + 'e').ears : '';
    }
    return {
      ears,
      head: `${ears}
        <clipPath id="${id}-ph"><circle r="47"/></clipPath>
        <circle r="51" fill="${ring}" stroke="${shade(ring, -0.3)}" stroke-width="2"/>
        <image href="${esc(def.photo)}" x="-47" y="-47" width="94" height="94" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id}-ph)"/>
        <g class="dp-eyes"></g>`
    };
  }

  const HEAD = { cat: headCat, dog: headDog, hamster: headRodent, mouse: headRodent, rabbit: headRabbit, human: headHuman };

  function buildHead(def, id) {
    if (def.photo) return headPhoto(def, id);
    return (HEAD[def.species] || headCat)(def, id);
  }

  // ---------- 尾巴 ----------
  function tail(def, x, y, dir, scale = 1) {
    const sp = def.species;
    const fur = def.fur;
    const ol = outline(fur);
    const tipColor = def.pattern === 'points' ? def.patternColor : (def.tailTip || fur);
    let d;
    let w = 12;
    let color = tipColor;
    if (sp === 'cat') d = `M 0 0 C ${dir * 30} 2 ${dir * 42} -24 ${dir * 32} -48 C ${dir * 28} -58 ${dir * 20} -58 ${dir * 18} -52`;
    else if (sp === 'dog' && def.tail === 'curl') { d = `M 0 0 C ${dir * 22} 4 ${dir * 34} -18 ${dir * 22} -30 C ${dir * 12} -38 ${dir * 4} -26 ${dir * 12} -20`; w = 14; color = fur; }
    else if (sp === 'dog') { d = `M 0 0 C ${dir * 22} -2 ${dir * 34} -18 ${dir * 36} -38`; w = 13; color = fur; }
    else if (sp === 'mouse') { d = `M 0 0 C ${dir * 30} 6 ${dir * 44} -14 ${dir * 40} -34 C ${dir * 38} -44 ${dir * 30} -46 ${dir * 26} -40`; w = 4.5; color = def.tailColor || '#f4a7b5'; }
    else if (sp === 'rabbit') return `<g class="dp-tail" data-px="${x}" data-py="${y}"><circle cx="${x + dir * 6}" cy="${y - 6}" r="${11 * scale}" fill="${fur}" stroke="${ol}" stroke-width="2.2"/></g>`;
    else return '';
    const sw = w * scale;
    return `<g class="dp-tail" data-px="${x}" data-py="${y}"><g transform="translate(${x},${y}) scale(${scale})">
      <path d="${d}" fill="none" stroke="${outline(color)}" stroke-width="${(w + 4.5)}" stroke-linecap="round"/>
      <path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>
      ${def.pattern === 'tabby' && sp === 'cat' ? `<path d="${d}" fill="none" stroke="${def.patternColor}" stroke-width="${w}" stroke-dasharray="5 9" stroke-linecap="butt"/>` : ''}
    </g></g>`;
  }

  // ---------- 身体颜色 ----------
  function bodyColors(def) {
    if (def.photo && def.species === 'human') return { body: def.shirt || '#7fb3ff', belly: null, paw: def.skin || '#ffd9bf', arm: def.shirt || '#7fb3ff' };
    if (def.species === 'human') return { body: def.shirt || '#7fb3ff', belly: null, paw: def.skin || '#ffd9bf', arm: def.shirt || '#7fb3ff' };
    const p = def.pattern;
    let body = def.fur;
    let belly = def.belly || shade(def.fur, 0.35);
    let paw = def.fur;
    if (p === 'points') { paw = def.patternColor; }
    if (p === 'tuxedo') { paw = def.belly || '#fff'; }
    if (p === 'cow' || p === 'calico') { belly = def.belly || '#fff'; }
    if (def.species === 'dog' && (p === 'shiba' || p === 'husky')) paw = def.belly || '#fff';
    return { body, belly, paw, arm: def.fur };
  }

  // ---------- 打字姿势 ----------
  // 坐标原点：角色中线 x=0，y 向下。头中心 (0,82)，肩膀 (±27,142)，爪子默认在 (±24,176)。
  DP.TYPIST = { head: [0, 82], shoulderL: [-27, 142], shoulderR: [27, 142], restL: [-24, 188], restR: [24, 188] };

  function typistBack(def, id) {
    const c = bodyColors(def);
    const ol = outline(c.body);
    const h = buildHead(def, id);
    let bodySvg;
    if (def.species === 'human') {
      const skin = def.skin || '#ffd9bf';
      bodySvg = `<rect x="-9" y="116" width="18" height="18" fill="${skin}" stroke="${shade(skin, -0.35)}" stroke-width="2"/>
        <path d="M -50 216 C -54 164 -34 128 0 128 C 34 128 54 164 50 216 Z" fill="${c.body}" stroke="${ol}" stroke-width="2.4"/>
        <path d="M -12 128 L 0 142 L 12 128" fill="none" stroke="${shade(c.body, -0.25)}" stroke-width="2.4" stroke-linejoin="round"/>`;
    } else {
      const bodyD = 'M -50 216 C -55 160 -34 116 0 116 C 34 116 55 160 50 216 Z';
      // 虎斑条纹裁在身体里面（键盘放低以后身体侧面露出来了）
      bodySvg = `<clipPath id="bc${id}"><path d="${bodyD}"/></clipPath>
        <path d="${bodyD}" fill="${c.body}"/>
        ${c.belly ? `<ellipse cx="0" cy="174" rx="27" ry="36" fill="${c.belly}"/>` : ''}
        ${def.pattern === 'tabby' ? `<g clip-path="url(#bc${id})" stroke="${def.patternColor}" stroke-width="5" stroke-linecap="round"><path d="M -54 167 q 12 -2 18 5"/><path d="M -56 185 q 12 -2 18 5"/><path d="M 54 167 q -12 -2 -18 5"/><path d="M 56 185 q -12 -2 -18 5"/></g>` : ''}
        <path d="${bodyD}" fill="none" stroke="${ol}" stroke-width="2.4"/>`;
    }
    return `<g class="dp-held-back"></g><g class="dp-tailwrap">${tail(def, 40, 200, 1)}</g>
      <g class="dp-body" data-py="216">${bodySvg}</g>
      <g class="dp-head" data-px="0" data-py="124"><g transform="translate(0,82)">${h.head}</g></g>`;
  }

  function typistFront(def) {
    const c = bodyColors(def);
    const armOl = outline(c.arm);
    const pawOl = outline(c.paw);
    const toes = def.species === 'human' ? '' :
      `<path d="M -4 3 v 4 M 0 3.5 v 4.5 M 4 3 v 4" stroke="${pawOl}" stroke-width="1.3" stroke-linecap="round" opacity=".7"/>`;
    const arm = (side) => `
      <path class="dp-arm-ol-${side}" fill="none" stroke="${armOl}" stroke-width="19.5" stroke-linecap="round"/>
      <path class="dp-arm-${side}" fill="none" stroke="${c.arm}" stroke-width="15" stroke-linecap="round"/>
      <g class="dp-paw-${side}"><ellipse rx="${def.species === 'human' ? 8.5 : 10}" ry="${def.species === 'human' ? 8.5 : 8.6}" fill="${c.paw}" stroke="${pawOl}" stroke-width="2.2"/>${toes}</g>`;
    return arm('l') + arm('r') + '<g class="dp-held"></g>';
  }

  // ---------- 陪伴姿势（原点在屁股底部中心，坐在桌面上） ----------
  function companion(def, id) {
    const c = bodyColors(def);
    const ol = outline(c.body);
    const h = buildHead(def, id);
    let bodySvg;
    let paws;
    if (def.species === 'human') {
      const skin = def.skin || '#ffd9bf';
      bodySvg = `<rect x="-9" y="-62" width="18" height="16" fill="${skin}" stroke="${shade(skin, -0.35)}" stroke-width="2"/>
        <path d="M -40 0 C -44 -34 -28 -56 0 -56 C 28 -56 44 -34 40 0 Z" fill="${c.body}" stroke="${ol}" stroke-width="2.4"/>`;
      paws = `<g class="dp-wave" data-px="-30" data-py="-40"><path d="M -30 -40 Q -36 -22 -20 -14" fill="none" stroke="${c.arm}" stroke-width="13" stroke-linecap="round"/>
        <circle cx="-20" cy="-13" r="8" fill="${skin}" stroke="${shade(skin, -0.35)}" stroke-width="2"/></g>
        <path d="M 30 -40 Q 36 -22 20 -14" fill="none" stroke="${c.arm}" stroke-width="13" stroke-linecap="round"/>
        <circle cx="20" cy="-13" r="8" fill="${skin}" stroke="${shade(skin, -0.35)}" stroke-width="2"/>`;
      return `${tail(def, 30, -8, 1, 0.9)}
      <g class="dp-body" data-py="0">${bodySvg}${paws}</g>
      <g class="dp-head" data-px="0" data-py="-62"><g transform="translate(0,-104)">${h.head}</g></g>`;
    }
    bodySvg = `<path d="M -42 0 C -48 -40 -30 -74 0 -74 C 30 -74 48 -40 42 0 Z" fill="${c.body}" stroke="${ol}" stroke-width="2.4"/>
      ${c.belly ? `<ellipse cx="0" cy="-30" rx="21" ry="28" fill="${c.belly}"/>` : ''}`;
    const po = outline(c.paw);
    // 前腿平时藏着（和 v0.1 一样只露出爪子），抬起爪子时才显示出来
    const leg = (s) => `<g class="dp-leg-${s}" opacity="0">
      <path d="M 0 0" fill="none" stroke="${outline(c.arm)}" stroke-width="16" stroke-linecap="round"/>
      <path d="M 0 0" fill="none" stroke="${c.arm}" stroke-width="11.5" stroke-linecap="round"/></g>`;
    const paw = (s, x) => `<g class="dp-cpaw-${s}" transform="translate(${x} -4)">
      <ellipse rx="12" ry="8.5" fill="${c.paw}" stroke="${po}" stroke-width="2.2"/></g>`;
    return `<g class="dp-held-back"></g>
      ${tail(def, 30, -8, 1, 0.9)}
      <g class="dp-body" data-py="0">${bodySvg}</g>
      <g class="dp-head" data-px="0" data-py="-62"><g transform="translate(0,-104)">${h.head}</g></g>
      ${leg('l')}${leg('r')}${paw('l', -15)}${paw('r', 15)}
      <g class="dp-held"></g>`;
  }

  // ---------- 零食 ----------
  // 每个物种爱吃的东西：小鱼干、骨头、瓜子、奶酪、胡萝卜、饼干
  DP.SNACK_OF = { cat: 'fish', dog: 'bone', hamster: 'seed', mouse: 'cheese', rabbit: 'carrot', human: 'cookie' };
  DP.snackSvg = function (kind) {
    switch (kind) {
      case 'fish':
        return `<path d="M -13 0 Q -5 -7.5 6 -2.5 L 13 -7 Q 11 0 13 7 L 6 2.5 Q -5 7.5 -13 0 Z" fill="#e3a65a" stroke="#8a5a2b" stroke-width="1.6" stroke-linejoin="round"/>
          <path d="M -2 -4 q 2.2 4 0 8 M 2 -3.4 q 1.8 3.4 0 6.8" fill="none" stroke="#b97a3a" stroke-width="1.1" stroke-linecap="round"/>
          <circle cx="-8" cy="-1" r="1.3" fill="#3b2a20"/>`;
      case 'bone':
        return `<g fill="#fbf3e4" stroke="#b79f80" stroke-width="1.6">
          <circle cx="-10" cy="-3.6" r="3.8"/><circle cx="-10" cy="3.6" r="3.8"/><circle cx="10" cy="-3.6" r="3.8"/><circle cx="10" cy="3.6" r="3.8"/></g>
          <rect x="-10" y="-2.8" width="20" height="5.6" fill="#fbf3e4"/>
          <path d="M -9 -2.8 h 18 M -9 2.8 h 18" stroke="#b79f80" stroke-width="1.6"/>`;
      case 'seed':
        return `<path d="M 0 -10 Q 6.5 -2 4.5 6 Q 0 10.5 -4.5 6 Q -6.5 -2 0 -10 Z" fill="#3a3330" stroke="#1f1a18" stroke-width="1.3" stroke-linejoin="round"/>
          <path d="M -1.6 -6.5 q 1.6 6 -0.4 11.5 M 1.8 -5.5 q 1.4 6 0 10.5" fill="none" stroke="#efe8dc" stroke-width="1.2" stroke-linecap="round"/>`;
      case 'cheese':
        return `<path d="M -11 6 L 11 6 L 11 -7 Z" fill="#ffd45c" stroke="#c99a26" stroke-width="1.6" stroke-linejoin="round"/>
          <circle cx="6" cy="1" r="2" fill="#f2b93a"/><circle cx="1" cy="4" r="1.3" fill="#f2b93a"/><circle cx="8.5" cy="-3.5" r="1.1" fill="#f2b93a"/>`;
      case 'carrot':
        return `<path d="M 2 -9 l -3 -6 M 2 -9 l 1 -7 M 2 -9 l 5 -5" stroke="#5cae4e" stroke-width="2.4" stroke-linecap="round"/>
          <path d="M -3.5 -9 Q 2 -11 7.5 -9 L 3 12 Q 2 13.5 1 12 Z" fill="#ff9a3c" stroke="#c96a1c" stroke-width="1.5" stroke-linejoin="round"/>
          <path d="M 0 -3 h 3 M 1 3 h 3" stroke="#c96a1c" stroke-width="1.1" stroke-linecap="round"/>`;
      default:
        return `<circle r="10" fill="#e0a35e" stroke="#9b6a35" stroke-width="1.6"/>
          <circle cx="-3.5" cy="-3" r="1.6" fill="#5a3a22"/><circle cx="3.5" cy="-1" r="1.6" fill="#5a3a22"/><circle cx="-1" cy="4" r="1.6" fill="#5a3a22"/>`;
    }
  };

  // ---------- 图片角色包 ----------
  function spriteImage(src, cls, x, y, w, h, visible) {
    return `<image class="${cls}" href="${esc(src)}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMax meet" ${visible ? '' : 'opacity="0"'}/>`;
  }

  // ---------- 动画控制 ----------
  const SVGNS = 'http://www.w3.org/2000/svg';
  function g(cls) {
    const el = document.createElementNS(SVGNS, 'g');
    if (cls) el.setAttribute('class', cls);
    return el;
  }
  const num = (el, k, d = 0) => parseFloat(el.getAttribute(k)) || d;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const f2 = (v) => Math.round(v * 100) / 100;
  // 嘴在头里的位置（爪子把零食往这里送）
  const MOUTH_Y = { cat: 18, dog: 22, hamster: 18, mouse: 18, rabbit: 21, human: 27 };

  // 只在值变了的时候才写 DOM（每帧几十个属性，能省则省）
  const lastAttr = new WeakMap();
  function attr(el, k, v) {
    if (!el) return;
    let m = lastAttr.get(el);
    if (!m) lastAttr.set(el, (m = {}));
    if (m[k] === v) return;
    m[k] = v;
    el.setAttribute(k, v);
  }

  function drawEye(e, lid, shut, pupil, eyeS) {
    const closed = lid > 0.88;
    const key = closed ? `c${shut}${eyeS.toFixed(2)}` : `${lid.toFixed(3)}|${pupil.toFixed(2)}|${eyeS.toFixed(2)}`;
    if (key === e.key) return;
    e.key = key;
    e.el.setAttribute('transform', Math.abs(eyeS - 1) > 0.01 ? `scale(${eyeS.toFixed(3)})` : '');
    e.blink.setAttribute('opacity', closed ? 0 : 1);
    e.shut.setAttribute('opacity', closed && shut !== 'happy' ? 1 : 0);
    e.happy.setAttribute('opacity', closed && shut === 'happy' ? 1 : 0);
    if (closed) {
      e.line.setAttribute('opacity', 0);
      return;
    }
    const { rx, ry } = e;
    const cut = -ry - 3 + lid * (2 * ry + 3) * 0.95;
    const arc = ry * 0.28;
    const edge = `M ${-rx - 4} ${(cut + arc).toFixed(2)} Q 0 ${(cut - arc).toFixed(2)} ${rx + 4} ${(cut + arc).toFixed(2)}`;
    e.clip.setAttribute('d', `${edge} L ${rx + 4} ${ry + 4} L ${-rx - 4} ${ry + 4} Z`);
    e.line.setAttribute('d', edge);
    e.line.setAttribute('opacity', cut > -ry ? 1 : 0);
    if (e.pupil) e.pupil.setAttribute('transform', `scale(${pupil.toFixed(3)})`);
  }

  // Rig：把“姿势”画出来。所有数值都平滑过渡，不会瞬移。
  // pose 里可以写（都可省略）：
  //   look [x,y] 眼睛看哪（-1..1）   headX/headY 头平移   tilt 歪头（度）  bob 头上下  lookHead 头跟着眼睛转多少
  //   lid 0..1 眼皮（1=闭上）  shut 'sleep'|'happy' 闭眼的样子（‿ / ^）  pupil 瞳孔大小  eyeScale 瞪眼
  //   mouth 0..1 张嘴   lick 伸舌头   tongue 狗吐舌头   puff 0..1 鼓腮帮子
  //   ear -1..1（竖起..压平）   tailAmp / tailSpeed / tailBase 尾巴
  //   lie 0..1 趴下   curl 0..1 蜷起来睡   breath 呼吸幅度   sleep 睡着了
  //   pawL / pawR 爪子去哪：null 放下；['mouth',dx,dy] 嘴边；['side'] 身体外侧；['behind'] 身后；['abs',x,y]
  //   held { kind, size, back, at, rot, alpha } 爪子里的零食（back=在身体后面那一层）
  class Rig {
    constructor(root, opts = {}) {
      this.comp = !!opts.companion;
      this.headBase = opts.headBase || [0, 0];
      this.mouthY = opts.mouthY ?? 18;
      this.anchors = opts.anchors || {};
      this.head = root.querySelector('.dp-head');
      this.hp = this.head ? [num(this.head, 'data-px'), num(this.head, 'data-py')] : [0, 0];
      this.eyesG = root.querySelector('.dp-eyes');
      this.face = root.querySelector('.dp-face');
      this.eyes = [...root.querySelectorAll('.dp-eye')].map((el) => ({
        el, rx: num(el, 'data-rx'), ry: num(el, 'data-ry'),
        clip: el.querySelector('.dp-lidclip'), blink: el.querySelector('.dp-blink'),
        line: el.querySelector('.dp-lidline'), shut: el.querySelector('.dp-shut'), happy: el.querySelector('.dp-happy'),
        pupil: el.querySelector('.dp-pupil'), key: ''
      }));
      this.tail = root.querySelector('.dp-tail');
      this.tp = this.tail ? [num(this.tail, 'data-px'), num(this.tail, 'data-py')] : [0, 0];
      this.ears = [...root.querySelectorAll('.dp-ear')].map((el) => ({ el, px: num(el, 'data-px'), py: num(el, 'data-py') }));
      this.body = root.querySelector('.dp-body');
      this.by = this.body ? num(this.body, 'data-py') : 0;
      this.tongue = root.querySelector('.dp-tongue');
      this.wave = root.querySelector('.dp-wave');
      this.mouth = root.querySelector('.dp-mouth-s');
      this.lick = root.querySelector('.dp-lick');
      this.puffs = [...root.querySelectorAll('.dp-puff')].map((el) => ({ el, cx: num(el, 'data-cx'), cy: num(el, 'data-cy') }));
      this.legs = {};
      this.paws = {};
      for (const s of ['l', 'r']) {
        const leg = root.querySelector('.dp-leg-' + s);
        if (leg) this.legs[s] = { g: leg, paths: [...leg.querySelectorAll('path')] };
        this.paws[s] = root.querySelector('.dp-cpaw-' + s);
      }
      this.held = opts.held || root.querySelector('.dp-held');
      this.heldBack = root.querySelector('.dp-held-back');
      this.heldKey = '';
      const t = performance.now() / 1000;
      this.nextBlink = t + 1 + Math.random() * 3;
      this.blinkUntil = 0;
      this.earUntil = 0;
      this.nextEar = t + 3 + Math.random() * 6;
      this.earIdx = 0;
      this.phase = Math.random() * 10;
      this.tailPh = Math.random() * 10;
      this.lastT = null;
      this.s = { turn: 0, lid: 0, mouth: 0, lick: 0, ear: 0, lie: 0, curl: 0, hx: 0, hy: 0, tilt: 0, puff: 0, pupil: 1, eyeS: 1, lx: 0, ly: 0, tailBase: 0, tailAmp: 7 };
      this.pawPos = { l: [-15, -4], r: [15, -4] };
      this.headOff = [0, 0];
    }

    // 嘴在角色坐标里的位置
    mouthPos() {
      return [this.headBase[0] + this.headOff[0], this.headBase[1] + this.mouthY + this.headOff[1]];
    }

    // pose 里的爪子目标 → 坐标
    pawTarget(spec, rest) {
      if (!spec) return rest;
      const [k, a = 0, b = 0] = spec;
      if (k === 'mouth') {
        const m = this.mouthPos();
        return [m[0] + a, m[1] + b];
      }
      if (k === 'abs') return [a, b];
      const p = this.anchors[k];
      return p ? [p[0] + a, p[1] + b] : rest;
    }

    update(t, look, mood) {
      const first = this.lastT == null;
      const dt = first ? 1 / 30 : clamp(t - this.lastT, 0, 0.1);
      this.lastT = t;
      const P = mood.pose || {};
      const S = this.s;
      const go = (k, target, rate) => (S[k] = first ? target : S[k] + (target - S[k]) * (1 - Math.exp(-rate * dt)));
      const ph = t + this.phase;
      const sleeping = !!(mood.sleeping || P.sleep);

      // 身体：呼吸；趴下时变矮变宽
      const lie = go('lie', P.lie || 0, 3);
      const curl = go('curl', P.curl || 0, 2.2);
      const br = Math.sin(ph * (sleeping ? 1.5 : 2.2));
      if (this.body) {
        const amp = (P.breath ?? (sleeping ? 2 : 1)) * 0.011;
        const sx = 1 + lie * 0.1;
        const sy = (1 - lie * 0.28) * (1 + br * amp);
        attr(this.body, 'transform', `translate(0 ${this.by}) scale(${sx.toFixed(4)} ${sy.toFixed(4)}) translate(0 ${-this.by})`);
      }

      // 头
      let tiltT;
      let bob;
      if (sleeping && !this.comp) {
        tiltT = 9 + Math.sin(ph * 0.8) * 1.5;
        bob = 3;
      } else {
        tiltT = look[0] * 5 * (P.lookHead ?? 1) + (mood.tilt || 0) + (P.tilt || 0);
        bob = (mood.bob || 0) + (P.bob || 0) + br * 0.8;
      }
      const tilt = go('tilt', tiltT, P.tiltRate || 7);
      const hx = go('hx', P.headX || 0, 6);
      const hy = go('hy', P.headY || 0, 7);
      const drop = this.comp ? lie * 20 + curl * 18 : 0;
      this.headOff = [hx, hy + drop + bob];
      if (this.head) attr(this.head, 'transform', `translate(${f2(hx)} ${f2(this.headOff[1])}) rotate(${f2(tilt)} ${this.hp[0]} ${this.hp[1]})`);

      // 转脸：五官整体往看的方向挪（像 3/4 侧脸）
      const turn = go('turn', sleeping ? 0 : clamp(P.turn ?? look[0] * 0.3, -1, 1), P.turnRate || 7);
      if (this.face) attr(this.face, 'transform', Math.abs(turn) > 0.005 ? `translate(${f2(turn * 9)} 0)` : '');

      // 眼睛：看哪、眨眼、眼皮、瞳孔
      const lx = go('lx', sleeping ? 0 : look[0] * 3.4, P.lookRate || 12);
      const ly = go('ly', sleeping ? 2 : look[1] * 2.6, P.lookRate || 12);
      if (this.eyesG) attr(this.eyesG, 'transform', `translate(${f2(lx)} ${f2(ly)})`);
      if (t > this.nextBlink) {
        this.blinkUntil = t + 0.15;
        this.nextBlink = t + (P.blinkSlow ? 4.5 : 2.2) + Math.random() * 4;
        if (Math.random() < 0.12) this.nextBlink = t + 0.4; // 偶尔连眨两下
      }
      let lid = go('lid', sleeping ? 1 : clamp(P.lid || 0, 0, 1), P.lidRate || 9);
      if (t < this.blinkUntil && !P.noBlink && !DP.NO_BLINK) lid = 1;
      const pupil = go('pupil', P.pupil ?? 1, 5);
      const eyeS = go('eyeS', P.eyeScale ?? 1, 12);
      for (const e of this.eyes) drawEye(e, lid, P.shut || 'sleep', pupil, eyeS);

      // 耳朵：竖起 / 压平，偶尔抖一下
      if (t > this.nextEar && this.ears.length) {
        this.earUntil = t + 0.22;
        this.earIdx = Math.floor(Math.random() * this.ears.length);
        this.nextEar = t + 4 + Math.random() * 8;
      }
      const ear = go('ear', P.ear || 0, 6);
      this.ears.forEach((e, i) => {
        const tw = t < this.earUntil && i === this.earIdx ? -12 : 0;
        const a = (ear > 0 ? -ear * 30 : -ear * 8) + tw;
        attr(e.el, 'transform', Math.abs(a) > 0.05 ? `rotate(${f2(a)} ${e.px} ${e.py})` : '');
      });

      // 尾巴
      if (this.tail) {
        const speed = P.tailSpeed ?? (mood.wag ? 11 : sleeping ? 0.8 : 1.6);
        const amp = go('tailAmp', P.tailAmp ?? (mood.wag ? 14 : sleeping ? 2 : 7), 4);
        const base = go('tailBase', (P.tailBase || 0) + lie * 30, 3);
        this.tailPh += dt * speed;
        attr(this.tail, 'transform', `rotate(${f2(base + Math.sin(this.tailPh) * amp)} ${this.tp[0]} ${this.tp[1]})`);
      }

      // 嘴、舌头、腮帮子
      const m = go('mouth', P.mouth || 0, P.mouthRate || 18);
      if (this.mouth) attr(this.mouth, 'transform', m > 0.02 ? `scale(${(0.55 + 0.45 * m).toFixed(3)} ${m.toFixed(3)})` : 'scale(0)');
      const lk = go('lick', P.lick ? 1 : 0, 16);
      if (this.lick) {
        attr(this.lick, 'transform', `scale(1 ${lk.toFixed(3)})`);
        attr(this.lick, 'opacity', lk > 0.04 ? '1' : '0');
      }
      if (this.tongue) attr(this.tongue, 'opacity', P.tongue || (mood.excited && !sleeping) ? '1' : '0');
      const puff = go('puff', P.puff || 0, 3);
      for (const p of this.puffs) {
        const k = 0.45 + 0.9 * puff;
        attr(p.el, 'transform', puff > 0.02 ? `translate(${p.cx} ${p.cy}) scale(${k.toFixed(3)}) translate(${-p.cx} ${-p.cy})` : 'scale(0)');
      }
      if (this.wave) {
        const a = mood.wave ? -60 + Math.sin(t * 14) * 18 : 0;
        attr(this.wave, 'transform', a ? `rotate(${a.toFixed(1)} ${num(this.wave, 'data-px')} ${num(this.wave, 'data-py')})` : '');
      }

      // 陪伴姿势的爪子和前腿
      if (this.paws.l) {
        const rest = { l: [-15 - lie * 4, -4 + lie], r: [15 + lie * 4, -4 + lie] };
        const shY = -44 * (1 - lie * 0.28);
        const f = first ? 1 : 1 - Math.exp(-(P.pawRate || 10) * dt);
        for (const s of ['l', 'r']) {
          const tg = this.pawTarget(s === 'l' ? P.pawL : P.pawR, rest[s]);
          const pos = this.pawPos[s];
          pos[0] += (tg[0] - pos[0]) * f;
          pos[1] += (tg[1] - pos[1]) * f;
          attr(this.paws[s], 'transform', `translate(${f2(pos[0])} ${f2(pos[1])})`);
          const leg = this.legs[s];
          if (!leg) continue;
          const lift = Math.hypot((pos[0] - rest[s][0]) * 0.35, pos[1] - rest[s][1]);
          const op = clamp((lift - 3) / 7, 0, 1);
          attr(leg.g, 'opacity', op.toFixed(2));
          if (op > 0) {
            const side = s === 'l' ? -1 : 1;
            const sx = side * 16 * (1 + lie * 0.1);
            const d = `M ${f2(sx)} ${f2(shY)} Q ${f2((sx + pos[0]) / 2 + side * 5)} ${f2((shY + pos[1]) / 2 + 6)} ${f2(pos[0])} ${f2(pos[1])}`;
            for (const pth of leg.paths) attr(pth, 'd', d);
          }
        }
      }

      this.drawHeld(P.held);
    }

    // 爪子里的零食（藏起来时换到身体后面那一层）
    drawHeld(H) {
      const key = H ? H.kind + (H.back ? '|b' : '|f') : '';
      if (key !== this.heldKey) {
        this.heldKey = key;
        const svg = H ? `<g>${DP.snackSvg(H.kind)}</g>` : '';
        if (this.held) this.held.innerHTML = H && !H.back ? svg : '';
        if (this.heldBack) this.heldBack.innerHTML = H && H.back ? svg : '';
      }
      if (!H) return;
      const layer = H.back ? this.heldBack : this.held;
      const el = layer && layer.firstChild;
      if (!el) return;
      const L = this.pawPos.l;
      const R = this.pawPos.r;
      let at = H.at || 'paws';
      if (at === 'paws') at = [(L[0] + R[0]) / 2, (L[1] + R[1]) / 2 - 5];
      else if (at === 'pawL') at = [L[0] + 2, L[1] - 6];
      else if (at === 'pawR') at = [R[0] - 2, R[1] - 6];
      else if (typeof at === 'string') at = this.anchors[at] || [0, 0];
      attr(el, 'transform', `translate(${f2(at[0])} ${f2(at[1])}) rotate(${f2(H.rot || 0)}) scale(${(H.size ?? 1).toFixed(3)})`);
      attr(el, 'opacity', (H.alpha ?? 1).toFixed(2));
    }
  }

  // 创建打字角色：返回 { back, front, rig, update, pawTarget }
  DP.createTypist = function (def) {
    const id = uid();
    const back = g('dp-typist-back');
    const front = g('dp-typist-front');
    if (def.sprite && def.sprite.idle) {
      const sp = def.sprite;
      const h = 196 * (def.spriteScale || 1);
      const w = h * 1.1;
      const y = 208 - h + (def.spriteOffsetY || 0);
      back.innerHTML = '';
      front.innerHTML = `<g class="dp-sprite">${['idle', 'left', 'right', 'mouse'].map((k) => sp[k] ? spriteImage(sp[k], 'dp-sp-' + k, -w / 2, y, w, h, k === 'idle') : '').join('')}</g>`;
      const imgs = {};
      for (const k of ['idle', 'left', 'right', 'mouse']) imgs[k] = front.querySelector('.dp-sp-' + k);
      const wrap = front.querySelector('.dp-sprite');
      return {
        back, front, sprite: true,
        update(t, look, mood, paws) {
          let k = paws.state || 'idle';
          if (!imgs[k]) k = 'idle';
          for (const key in imgs) if (imgs[key]) imgs[key].setAttribute('opacity', key === k ? '1' : '0');
          let ty = mood.sleeping ? 2 : 0;
          let rot = 0;
          // 角色面朝你：你的左手 = 它的左爪 = 画面右边
          if (!sp.left && paws.state === 'left') { ty += paws.press * 4; rot = 2; }
          if (!sp.right && paws.state === 'right') { ty += paws.press * 4; rot = -2; }
          if (!sp.mouse && paws.state === 'mouse') rot = -3;
          const s = 1 + Math.sin(t * 2.2) * 0.01;
          wrap.setAttribute('transform', `translate(0 ${ty.toFixed(2)}) rotate(${rot} 0 208) translate(0 208) scale(1 ${s.toFixed(4)}) translate(0 -208)`);
        }
      };
    }
    back.innerHTML = typistBack(def, id);
    front.innerHTML = typistFront(def);
    const T = DP.TYPIST;
    const rig = new Rig(back, {
      headBase: [0, 82],
      mouthY: def.photo ? 22 : MOUTH_Y[def.species] ?? 20,
      held: front.querySelector('.dp-held'),
      anchors: { side: [-62, 150], behind: [-34, 160] }
    });
    const parts = {};
    for (const s of ['l', 'r']) {
      parts[s] = {
        arm: front.querySelector('.dp-arm-' + s),
        ol: front.querySelector('.dp-arm-ol-' + s),
        paw: front.querySelector('.dp-paw-' + s)
      };
    }
    return {
      back, front, rig,
      pawTarget(spec, s) {
        return rig.pawTarget(spec, s === 'l' ? T.restL : T.restR);
      },
      update(t, look, mood, paws) {
        rig.pawPos = { l: paws.l, r: paws.r };
        rig.update(t, look, mood);
        // 用鼠标时身体往左侧倾（鼠标在左边）；手臂从肩膀连到爪子
        const lean = paws.lean || 0;
        back.setAttribute('transform', lean > 0.001 ? `translate(${(-lean * 14).toFixed(2)} 0) rotate(${(-lean * 6).toFixed(2)} 0 216)` : '');
        for (const s of ['l', 'r']) {
          const sh0 = s === 'l' ? T.shoulderL : T.shoulderR;
          const sh = [sh0[0] - lean * (s === 'l' ? 24 : 12), sh0[1] + lean * (s === 'l' ? 3 : -2)];
          const p = paws[s];
          const d = `M ${sh[0].toFixed(2)} ${(sh[1] + (mood.sleeping ? 2 : 0)).toFixed(2)} Q ${((sh[0] * 1.15 + p[0]) / 2).toFixed(2)} ${((sh[1] + p[1]) / 2 + 4).toFixed(2)} ${p[0].toFixed(2)} ${p[1].toFixed(2)}`;
          parts[s].arm.setAttribute('d', d);
          parts[s].ol.setAttribute('d', d);
          const sq = p[2] || 0; // 按下时压扁
          parts[s].paw.setAttribute('transform', `translate(${p[0].toFixed(2)} ${p[1].toFixed(2)}) scale(${(1 + sq * 0.12).toFixed(3)} ${(1 - sq * 0.16).toFixed(3)})`);
        }
      }
    };
  };

  // 创建陪伴角色：返回 { el, rig, scale, height, update }
  DP.createCompanion = function (def) {
    const id = uid();
    const el = g('dp-companion');
    if (def.sprite && def.sprite.idle) {
      const h = 110 * (def.spriteScale || 1);
      const w = h;
      el.innerHTML = `<g class="dp-sprite">${spriteImage(def.sprite.idle, 'dp-sp-idle', -w / 2, -h, w, h, true)}</g>`;
      const wrap = el.querySelector('.dp-sprite');
      return {
        el, scale: 1, height: h,
        update(t, look, mood) {
          const s = 1 + Math.sin(t * 2.2) * (mood.sleeping ? 0.02 : 0.012);
          const hop = mood.hop || 0;
          wrap.setAttribute('transform', `translate(0 ${-hop}) scale(1 ${s.toFixed(4)}) rotate(${(look[0] * 3).toFixed(2)} 0 ${-h / 2})`);
        }
      };
    }
    const scale = COMPANION_SCALE[def.species] || 0.58;
    const inner = g('dp-companion-inner');
    inner.innerHTML = companion(def, id);
    el.appendChild(inner);
    const rig = new Rig(inner, {
      companion: true,
      headBase: [0, -104],
      mouthY: def.photo ? 22 : MOUTH_Y[def.species] ?? 20,
      anchors: { side: [-40, -34], behind: [-20, -38] }
    });
    return {
      el, rig, scale, height: 175 * scale,
      update(t, look, mood) {
        rig.update(t, look, mood);
        const hop = mood.hop || 0;
        const lean = (mood.pose && mood.pose.lean) || 0;
        inner.setAttribute('transform', `translate(${lean.toFixed(2)} ${(-hop).toFixed(2)}) rotate(${(lean * 0.9).toFixed(2)}) scale(${scale})`);
      }
    };
  };

  // 只要一个头（图标用）
  DP.headSvg = function (def) {
    return buildHead(def, uid()).head;
  };

  // 静态预览：给设置页、图库和图标用。返回完整 <svg> 字符串所需的 DOM 节点。
  DP.renderPreview = function (svg, def, pose, opts = {}) {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    const t = opts.t || 0.3;
    const look = opts.look || [0, 0];
    const mood = { ...(opts.mood || {}) };
    if (opts.pose) mood.pose = opts.pose;
    if (pose === 'typist') {
      const ty = DP.createTypist(def);
      const wrap = g();
      const ox = root.DPLayout ? root.DPLayout.TYPIST_ORIGIN + 8 : 158;
      wrap.setAttribute('transform', `translate(${ox} 0)`);
      wrap.appendChild(ty.back);
      if (DP.drawDesk) wrap.appendChild(DP.drawDesk(-ox, 276));
      if (DP.createKeyboard) {
        const kb = DP.createKeyboard(opts.platform);
        wrap.appendChild(kb.el);
        wrap.appendChild(kb.mouseEl);
        kb.update(0, 1);
      }
      wrap.appendChild(ty.front);
      svg.appendChild(wrap);
      const T = DP.TYPIST;
      ty.update(t, look, mood, opts.paws || { l: T.restL.slice(), r: T.restR.slice(), state: 'idle', press: 0 });
      svg.setAttribute('viewBox', `0 ${-(root.DPLayout ? root.DPLayout.TOP : 26)} 276 ${root.DPLayout ? root.DPLayout.HEIGHT : 270}`);
    } else {
      const c = DP.createCompanion(def);
      const wrap = g();
      wrap.setAttribute('transform', 'translate(70 132)');
      wrap.appendChild(c.el);
      svg.appendChild(wrap);
      c.update(t, look, mood);
      svg.setAttribute('viewBox', '0 0 140 140');
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
