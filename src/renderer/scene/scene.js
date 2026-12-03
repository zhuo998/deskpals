// 桌宠画面：键鼠事件驱动打字角色，每个角色的“脑子”（behavior.js）按性格决定自己干什么。
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const L = window.DPLayout;
  const KM = window.DPKeymap;
  const T = DP.TYPIST;
  const svg = document.getElementById('stage');
  const DEMO = !window.deskpals; // 没有主进程时（截图预览）用演示数据

  const api = window.deskpals || {
    getConfig: async () => ({
      config: { typist: 'cat-tuxedo', companions: ['dog-shiba', 'cat-orange', 'hamster', 'human-girl'], scale: 1, showKeyLabels: true, privacyMode: false, customCharacters: [] },
      status: { platform: 'darwin', permission: 'granted' }
    }),
    onConfig() {}, onStatus() {}, onInput() {},
    setIgnoreMouse() {}, resizeScene() {}, startDrag() {}, showMenu() {}, openSettings() {}, openPermission() {}
  };

  let cfg = null;
  let status = { platform: 'darwin', permission: 'granted' };
  let world = null;

  const now = () => performance.now() / 1000;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  // ---------- 搭场景 ----------
  function resolveDefs() {
    const custom = cfg.customCharacters || [];
    const typist = DP.findCharacter(cfg.typist, custom) || DP.PRESETS[0];
    const comps = (cfg.companions || [])
      .map((id) => DP.findCharacter(id, custom))
      .filter(Boolean)
      .slice(0, L.MAX_COMPANIONS);
    return { typist, comps };
  }

  function build() {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    const { typist: tdef, comps } = resolveDefs();
    const scale = cfg.scale || 1;
    const n = comps.length;
    const W = L.TYPIST_W + n * L.COMPANION_W;
    svg.setAttribute('viewBox', `0 ${-L.TOP} ${W} ${L.HEIGHT}`);
    const size = L.sceneSize(n, scale);
    api.resizeScene(size.w, size.h);
    const t0 = now();

    // 陪伴角色左右交替：左边放第 1、3 个，右边放第 2、4 个
    const left = comps.filter((_, i) => i % 2 === 0);
    const right = comps.filter((_, i) => i % 2 === 1);
    const typistSlotX = left.length * L.COMPANION_W;
    const tx = typistSlotX + L.TYPIST_ORIGIN;

    const root = el('g', {}, svg);
    const typist = DP.createTypist(tdef);
    const backWrap = el('g', { transform: `translate(${tx} 0)`, class: 'hit', 'data-role': 'typist' }, root);
    backWrap.appendChild(typist.back);
    root.appendChild(DP.drawDesk(0, W));

    const compList = [];
    const placeComp = (def, cx) => {
      const c = DP.createCompanion(def);
      const wrap = el('g', { transform: `translate(${cx} ${L.DESK_Y})`, class: 'hit', 'data-role': 'comp' }, root);
      wrap.appendChild(c.el);
      const item = { kind: 'comp', def, c, view: c, cx, wrap, hop: 0, lean: 0, hopUntil: 0, waveUntil: 0, nextWave: t0 + 8 + Math.random() * 15 };
      item.brain = c.rig ? new DP.Brain(def, item, t0) : null;
      wrap.dataset.idx = compList.length;
      compList.push(item);
    };
    // 左侧从靠近键盘的开始排
    left.forEach((def, i) => placeComp(def, typistSlotX - (i + 0.5) * L.COMPANION_W));
    right.forEach((def, i) => placeComp(def, typistSlotX + L.TYPIST_W + (i + 0.5) * L.COMPANION_W));

    const kbWrap = el('g', { transform: `translate(${tx} 0)` }, root);
    const kb = DP.createKeyboard();
    kbWrap.appendChild(kb.el);
    kbWrap.appendChild(kb.mouseEl);
    const frontWrap = el('g', { transform: `translate(${tx} 0)`, class: 'hit', 'data-role': 'typist' }, root);
    frontWrap.appendChild(typist.front);
    const fx = el('g', { class: 'fx' }, root);
    const bubble = el('g', { class: 'bubble hit', 'data-role': 'bubble', transform: `translate(${tx} 0)`, opacity: 0 }, root);

    const typistActor = { kind: 'typist', def: tdef, view: typist };
    typistActor.brain = typist.rig ? new DP.Brain(tdef, typistActor, t0) : null;
    const stage = new DP.Stage(fx, L.DESK_Y);
    stage.tx = tx;
    stage.actors = [typistActor, ...compList];
    stage.brains = stage.actors.map((a) => a.brain).filter(Boolean);
    stage.typistBrain = typistActor.brain;

    const prev = world;
    world = {
      W, tx, typist, tdef, kb, comps: compList, fx, bubble, stage, typistActor,
      paws: { l: T.restL.slice(), r: T.restR.slice(), state: 'idle', press: 0, lean: 0 },
      lastKey: { L: -9, R: -9 }, keyPos: { L: null, R: null }, pressT: { L: -9, R: -9 },
      lastMouse: prev ? prev.lastMouse : -9,
      lastInput: prev ? prev.lastInput : now(),
      typing: [], spaceFlip: false, cursor: prev ? prev.cursor : null,
      justReturned: false, typistHop: 0
    };
    drawBubble();
  }

  // 没有键鼠权限时，头上冒一个气泡
  function drawBubble() {
    const b = world.bubble;
    while (b.firstChild) b.removeChild(b.firstChild);
    const need = status.permission !== 'granted';
    b.setAttribute('opacity', need ? 1 : 0);
    b.style.pointerEvents = need ? 'auto' : 'none';
    if (!need) return;
    const lines = status.platform === 'darwin'
      ? ['点我去开启「辅助功能」权限', '我才能跟着你敲键盘～']
      : ['键鼠监听没有启动', '右键我看看设置'];
    b.setAttribute('transform', `translate(${world.tx + 70} 0)`);
    el('rect', { x: -78, y: -25, width: 156, height: 32, rx: 11, fill: '#fffaf1', stroke: '#e0a96d', 'stroke-width': 1.6 }, b);
    el('path', { d: 'M -46 6 l -10 9 l 0 -9 z', fill: '#fffaf1', stroke: '#e0a96d', 'stroke-width': 1.6, 'stroke-linejoin': 'round' }, b);
    el('rect', { x: -57, y: 4, width: 12, height: 3, fill: '#fffaf1' }, b);
    lines.forEach((s, i) => {
      const t = el('text', { x: 0, y: -12 + i * 12.5, 'text-anchor': 'middle' }, b);
      t.textContent = s;
    });
  }

  // ---------- 输入 ----------
  function onInput(ev) {
    if (!world) return;
    const t = now();
    if (t - world.lastInput > 15) world.justReturned = true; // 你离开了一阵又回来了
    world.lastInput = t;
    if (ev.t === 'key') {
      let side = ev.side;
      if (side === 'S') side = (world.spaceFlip = !world.spaceFlip) ? 'L' : 'R';
      let name = ev.name && KM.resolve(ev.name);
      if (!name || cfg.privacyMode) name = world.kb.randomKey(side);
      const pos = world.kb.keyPos(name);
      world.kb.press(name, t);
      world.lastKey[side] = t;
      world.pressT[side] = t;
      world.keyPos[side] = pos;
      world.typing.push(t);
      if (cfg.showKeyLabels && !cfg.privacyMode && ev.name && pos) {
        world.stage.text(t, KM.label(ev.name, status.platform), world.tx + pos[0], pos[1] - 8, 'label');
      }
    } else if (ev.t === 'mouse') {
      world.kb.setMouse(clamp(ev.nx, -1, 1), clamp(ev.ny, -1, 1));
      world.lastMouse = t;
      // rx/ry：相对本窗口的位置（Tauri 版）；x/y：屏幕坐标（截图演示用）
      world.cursor = ev.rx !== undefined ? { rx: ev.rx, ry: ev.ry } : { x: ev.x, y: ev.y };
    } else if (ev.t === 'click') {
      world.kb.click(ev.button, t);
      world.lastMouse = t;
      world.pressT.R = t;
    } else if (ev.t === 'wheel') {
      world.lastMouse = t;
    }
  }

  // ---------- 鼠标位置 → 眼睛朝向 ----------
  function lookAt(sx, sy) {
    const c = world.cursor;
    if (!c) return null;
    const scale = cfg.scale || 1;
    const lx = (c.rx !== undefined ? c.rx : c.x - window.screenX) / scale;
    const ly = (c.ry !== undefined ? c.ry : c.y - window.screenY) / scale - L.TOP;
    const dx = lx - sx;
    const dy = ly - sy;
    const d = Math.max(60, Math.hypot(dx, dy));
    return [clamp(dx / d, -1, 1), clamp(dy / d, -1, 1)];
  }

  function makeCtx(t, rate = 0) {
    const w = world;
    return w.stage.makeCtx(t, {
      userIdle: t - w.lastInput,
      typingRate: rate,
      cursorRecent: !!w.cursor && t - w.lastMouse < 3,
      justReturned: w.justReturned,
      cursorLook: (h) => lookAt(h[0], h[1])
    });
  }

  // ---------- 每帧 ----------
  let lastT = now();
  let acc = 0;
  function frame() {
    requestAnimationFrame(frame);
    if (!world) return;
    const t = now();
    const dt = Math.min(0.1, t - lastT);
    acc += dt;
    lastT = t;
    // 安静 5 秒后降帧省电：大家都在发呆/睡觉时每秒 20 帧，有人在做动作时 30 帧
    const w = world;
    const lively = w.stage.brains.some((b) => b.lively);
    if (t - w.lastInput > 5 && acc < (lively ? 1 / 30 : 0.05)) return;
    const step = acc;
    acc = 0;

    const P = w.paws;
    w.typing = w.typing.filter((x) => t - x < 1.5);
    const rate = w.typing.length / 1.5;
    const excited = rate > 4;

    // 所有角色的脑子先想好这一帧干什么
    const ctx = makeCtx(t, rate);
    for (const b of w.stage.brains) b.update(ctx);
    w.justReturned = false;

    // 打字角色：你在打字/用鼠标时跟着你；你停下来，它就按自己的性格干别的
    const tb = w.typistActor.brain;
    const tpose = tb ? tb.pose : null;
    const tActive = !!tb && t - w.lastInput >= 1.2;
    // 角色面朝你坐：你的右手 = 它的右爪 = 画面左边那只（也握鼠标）；你的左手 = 画面右边那只
    const HAND = { l: 'R', r: 'L' };
    const mouseActive = t - w.lastMouse < 0.9 && w.lastMouse > w.lastKey.R;
    const mp = w.kb.mousePos();
    const target = { l: T.restL.slice(), r: T.restR.slice() };
    if (tActive) {
      target.l = w.typist.pawTarget(tpose.pawL, 'l');
      target.r = w.typist.pawTarget(tpose.pawR, 'r');
    } else {
      if (mouseActive) target.l = [mp[0] - 1, mp[1] - 3];
      else if (t - w.lastKey.R < 0.6 && w.keyPos.R) target.l = [w.keyPos.R[0], w.keyPos.R[1] - 1];
      if (t - w.lastKey.L < 0.6 && w.keyPos.L) target.r = [w.keyPos.L[0], w.keyPos.L[1] - 1];
    }
    const f = Math.min(1, step * (tActive ? tpose.pawRate || 10 : 28));
    for (const s of ['l', 'r']) {
      const S = HAND[s];
      const press = Math.max(0, 1 - (t - w.pressT[S]) / 0.13);
      const ty = target[s][1] + press * 2.6;
      P[s][0] += (target[s][0] - P[s][0]) * f;
      P[s][1] += (ty - P[s][1]) * f;
      P[s][2] = press;
    }
    P.lean += ((mouseActive ? 1 : 0) - P.lean) * Math.min(1, step * 7);
    const recentL = t - w.pressT.L;
    const recentR = t - w.pressT.R;
    P.state = mouseActive ? 'mouse' : Math.min(recentL, recentR) < 0.16 ? (recentL < recentR ? 'left' : 'right') : 'idle';
    P.press = Math.max(P.l[2], P.r[2]);

    // 打字时看键盘，否则看鼠标（或者看它自己想看的）
    let tlook = lookAt(w.tx, 82) || [0, 0.3];
    if (t - Math.max(w.lastKey.L, w.lastKey.R) < 1) tlook = [((P.l[0] + P.r[0]) / 2) / 60, 0.7];
    if (tActive && tpose.look) tlook = tpose.look;
    const tSleep = tb ? !!tpose.sleep : t - w.lastInput > 60;
    w.typist.update(t, tlook, {
      sleeping: tSleep, excited, wag: excited && w.tdef.species === 'dog',
      bob: P.press * 1.4 - (w.typistHop > t ? Math.sin((w.typistHop - t) * 10) * 5 : 0),
      tilt: P.lean * 4,
      pose: tpose || undefined
    }, P);
    w.kb.update(t, step);

    // 陪伴角色
    for (const it of w.comps) {
      const b = it.brain;
      const hy = L.DESK_Y - it.c.height * 0.72;
      if (b) {
        const pose = b.pose;
        it.hop = pose.hop || 0;
        it.lean = pose.lean || 0;
        // 人物偶尔挥挥手
        const human = it.def.species === 'human';
        if (human && t > it.nextWave) { it.waveUntil = t + 1.4; it.nextWave = t + 15 + Math.random() * 25; }
        const look = pose.look || lookAt(it.cx, hy) || [clamp((w.tx - it.cx) / 120, -1, 1), 0.4];
        it.c.update(t, look, { pose, hop: it.hop, wave: human && t < it.waveUntil && !pose.sleep });
      } else {
        // 图片角色包：保持 v0.1 的简单动作
        const sleeping = t - w.lastInput > 60;
        const look = lookAt(it.cx, hy) || [clamp((w.tx - it.cx) / 120, -1, 1), 0.4];
        let hop = 0;
        if (t < it.hopUntil) hop = Math.abs(Math.sin((it.hopUntil - t) * 9)) * 10;
        else if (excited) hop = Math.max(0, Math.sin(t * 9 + it.cx)) * 3;
        it.c.update(t, look, { sleeping, excited, hop });
      }
    }

    w.stage.update(t);
  }

  // ---------- 鼠标交互：点穿透、拖动、摸摸、右键菜单 ----------
  // 窗口平时是点穿的（鼠标直接点到下面的桌面）。鼠标移到角色身上时关掉点穿，才能摸、拖、右键。
  let ignoring = true;
  let down = null;
  function setIgnore(v) {
    if (v === ignoring) return;
    ignoring = v;
    api.setIgnoreMouse(v);
  }
  function hitAt(target) {
    const hit = target && target.closest && target.closest('.hit');
    if (!hit || (hit.dataset.role === 'bubble' && status.permission === 'granted')) return null;
    return hit;
  }
  // 点穿时页面收不到鼠标事件：主程序报来鼠标相对窗口的位置，在这里判断指着谁
  function onPointer(p) {
    if (!world) return;
    if (!cfg.paused) onInput({ t: 'mouse', nx: p.nx, ny: p.ny, rx: p.rx, ry: p.ry });
    if (ignoring && !down && hitAt(document.elementFromPoint(p.rx, p.ry))) setIgnore(false);
  }
  window.addEventListener('mousemove', (e) => {
    if (down) {
      if (!down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 3) {
        // 拖动交给系统：比页面自己挪窗口顺滑，松手后主程序记住位置
        down = null;
        api.startDrag();
      }
      return;
    }
    setIgnore(!hitAt(e.target));
  });
  window.addEventListener('mouseleave', () => { if (!down) setIgnore(true); });
  svg.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    const hit = e.target.closest('.hit');
    if (!hit) return;
    down = { x: e.clientX, y: e.clientY, hit };
  });
  window.addEventListener('mouseup', () => {
    if (!down) return;
    onPet(down.hit);
    down = null;
  });
  svg.addEventListener('dblclick', (e) => {
    if (e.target.closest('.hit') && e.target.closest('.hit').dataset.role !== 'bubble') api.openSettings();
  });
  window.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    api.showMenu();
  });

  // 摸摸：每个角色按自己的性格反应（偷吃时被点到 = 当场抓包）
  function onPet(hit) {
    const t = now();
    const role = hit.dataset.role;
    if (role === 'bubble') { api.openPermission(); return; }
    const ctx = makeCtx(t);
    world.lastInput = t;
    if (role === 'comp') {
      const it = world.comps[+hit.dataset.idx];
      if (!it) return;
      if (it.brain) it.brain.onPet(ctx);
      else {
        it.hopUntil = t + 0.7;
        world.stage.text(t, '❤', it.cx, L.DESK_Y - it.c.height - 4, 'heart');
      }
    } else if (role === 'typist') {
      world.typistHop = t + 0.5;
      const b = world.typistActor.brain;
      if (b && b.has('aloof') && Math.random() < 0.5) world.stage.emote(world.typistActor, '哼', t);
      else world.stage.text(t, '❤', world.tx + 20, 20, 'heart');
    }
  }

  // ---------- 启动 ----------
  function needsRebuild(a, b) {
    return a.typist !== b.typist || a.scale !== b.scale ||
      JSON.stringify(a.companions) !== JSON.stringify(b.companions) ||
      JSON.stringify(a.customCharacters) !== JSON.stringify(b.customCharacters);
  }

  (async function init() {
    const r = await api.getConfig();
    cfg = r.config;
    status = r.status || status;
    build();
    requestAnimationFrame(frame);
    api.onConfig((c) => {
      const rebuild = needsRebuild(cfg, c);
      cfg = c;
      if (rebuild) build();
    });
    api.onStatus((s) => {
      status = s;
      if (world) drawBubble();
    });
    api.onInput(onInput);
    if (api.onPointer) api.onPointer(onPointer);

    if (DEMO) {
      // 截图预览：模拟按了几个键、鼠标在右边
      const keys = ['H', 'E', 'L', 'L', 'O'];
      keys.forEach((k, i) => setTimeout(() => onInput({ t: 'key', side: KM.side(k), name: k }), 60 * i));
      world.cursor = { x: window.screenX + 600, y: window.screenY + 40 };
      setTimeout(() => { window.__ready = true; }, 420);
    }
  })();
})();
