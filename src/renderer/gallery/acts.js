// 动作表：用真正的 behavior.js 跑一段模拟（固定随机种子，结果每次一样），
// 停在某个时刻截下来，检查每个动作、偷吃的整个过程画得对不对（npm run acts）。
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const L = window.DPLayout;
  const T = DP.TYPIST;
  const DT = 1 / 30;
  DP.NO_BLINK = true; // 截图时别正好赶上眨眼

  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function seeded(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const lookVec = (from, to) => {
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    const d = Math.max(60, Math.hypot(dx, dy));
    return [dx / d, dy / d];
  };

  // 搭一个小场景：可选的打字角色 + 几个陪伴角色
  function build(svg, spec, t0) {
    const hasT = !!spec.typist;
    const n = spec.comps.length;
    const W = (hasT ? L.TYPIST_W : 16) + n * L.COMPANION_W;
    const root = el('g', {}, svg);
    const tx = hasT ? L.TYPIST_ORIGIN : 0;
    let typistActor = null;
    let front = null;
    if (hasT) {
      const def = DP.findCharacter(spec.typist);
      const view = DP.createTypist(def);
      el('g', { transform: `translate(${tx} 0)` }, root).appendChild(view.back);
      typistActor = { kind: 'typist', def, view, paws: { l: T.restL.slice(), r: T.restR.slice(), state: 'idle', press: 0, lean: 0 } };
      front = view.front;
    }
    root.appendChild(DP.drawDesk(0, W));
    const comps = spec.comps.map((id, i) => {
      const def = DP.findCharacter(id);
      const view = DP.createCompanion(def);
      const cx = (hasT ? L.TYPIST_W : 8) + (i + 0.5) * L.COMPANION_W;
      el('g', { transform: `translate(${cx} ${L.DESK_Y})` }, root).appendChild(view.el);
      return { kind: 'comp', def, view, cx, hop: 0, lean: 0 };
    });
    if (hasT) {
      const kbWrap = el('g', { transform: `translate(${tx} 0)` }, root);
      const kb = DP.createKeyboard();
      kbWrap.appendChild(kb.el);
      kbWrap.appendChild(kb.mouseEl);
      kb.update(0, 1);
      el('g', { transform: `translate(${tx} 0)` }, root).appendChild(front);
    }
    const fx = el('g', { class: 'fx' }, root);
    const stage = new DP.Stage(fx, L.DESK_Y);
    stage.tx = tx;
    const all = (typistActor ? [typistActor] : []).concat(comps);
    for (const a of all) a.brain = new DP.Brain(a.def, a, t0);
    stage.actors = all;
    stage.brains = all.map((a) => a.brain);
    stage.typistBrain = typistActor ? typistActor.brain : null;
    svg.setAttribute('viewBox', hasT ? `0 -26 ${W} 270` : `0 64 ${W} 170`);
    return { stage, all, comps, typistActor };
  }

  function step(sim, t, spec) {
    const cursor = spec.cursor;
    const ctx = sim.stage.makeCtx(t, {
      userIdle: spec.userIdle ?? 8,
      cursorRecent: !!cursor,
      cursorLook: cursor ? (h) => lookVec(h, cursor) : null
    });
    for (const b of sim.stage.brains) b.update(ctx);
    for (const a of sim.all) {
      const P = a.brain.pose;
      if (a.kind === 'typist') {
        const f = Math.min(1, DT * (P.pawRate || 10));
        for (const s of ['l', 'r']) {
          const tg = a.view.pawTarget(s === 'l' ? P.pawL : P.pawR, s);
          a.paws[s][0] += (tg[0] - a.paws[s][0]) * f;
          a.paws[s][1] += (tg[1] - a.paws[s][1]) * f;
        }
        a.view.update(t, P.look || [0, 0.3], { sleeping: !!P.sleep, pose: P }, a.paws);
      } else {
        a.hop = P.hop || 0;
        a.lean = P.lean || 0;
        a.view.update(t, P.look || [0, 0.2], { pose: P, hop: a.hop });
      }
    }
    sim.stage.update(t);
    return ctx;
  }

  // 一张卡片：搭场景 → 设定谁在干什么 → 模拟到条件满足
  function card(rowId, spec) {
    Math.random = seeded(spec.seed || 7);
    const box = document.createElement('div');
    box.className = 'card' + (spec.typist ? ' wide' : '');
    const svg = document.createElementNS(NS, 'svg');
    box.appendChild(svg);
    document.getElementById(rowId).appendChild(box);
    const t0 = 100;
    const sim = build(svg, spec, t0);
    const brains = sim.all.map((a) => a.brain);
    // 没安排的角色先安静地发呆（还是会被偷吃吸引过去）
    brains.forEach((b, i) => {
      const f = spec.force && spec.force[i];
      if (f === 'pet') b.onPet(sim.stage.makeCtx(t0, {}));
      else if (f) {
        b.begin(f, t0);
        if (f === 'tsun') sim.stage.emote(b.actor, '哼', t0);
      } else b.start('idle', t0, 999);
      b.nextDecide = Infinity;
    });
    let t = t0;
    let ok = false;
    const maxT = spec.maxT || 30;
    while (t - t0 < maxT) {
      t += DT;
      step(sim, t, spec);
      simT = t;
      if (spec.until ? spec.until(brains, t, t0) : t - t0 >= spec.time) {
        ok = true;
        break;
      }
    }
    if (!ok) box.classList.add('miss');
    const label = document.createElement('div');
    label.textContent = spec.title + (ok ? '' : '（没等到）');
    box.appendChild(label);
    if (spec.who) {
      const w = document.createElement('div');
      w.className = 'who';
      w.textContent = spec.who;
      box.appendChild(w);
    }
  }

  // ---------- 偷吃的全过程 ----------
  let simT = 0;
  const phase = (b, ph, k) => b.act && b.act.name === 'snack' && b.act.data.phase === ph && simT - b.act.data.pt >= k;
  const story = (title, until) => card('story', {
    title, comps: ['cat-lihua', 'cat-orange', 'cat-blue'], force: { 1: 'snack', 2: 'nap' }, seed: 11, until
  });
  story('① 左看右看，有没有人', (B) => phase(B[1], 'sneak', 0.3));
  story('② 从身后摸出小鱼干', (B) => phase(B[1], 'fetch', 0.75));
  story('③ 嚼嚼嚼～狸花猫扭头盯着', (B, t) => phase(B[1], 'eat', 0) && B[0].isWatching(B[1], t, 0.3) && ((t - B[1].act.data.pt) % 1.4) < 0.7);
  story('④ 抬头一看：被发现了！', (B) => phase(B[1], 'caught', 0.5));
  story('⑤ 赶紧塞到身后', (B) => phase(B[1], 'hide', 0.5));
  story('⑥ 闭眼吹口哨装没事', (B) => phase(B[1], 'innocent', 1.0));
  story('⑦ 狸花猫：？东西呢', (B, t) => B[0].act && B[0].act.name === 'watch' && B[0].act.data.lostAt && t - B[0].act.data.lostAt > 0.9);

  card('story2', {
    title: '你一停手，主角就偷吃', who: '奶牛猫在键盘前偷吃，金毛馋得流口水', typist: 'cat-tuxedo', comps: ['dog-golden'], force: { 0: 'snack' }, seed: 5,
    until: (B, t) => phase(B[0], 'eat', 0) && B[1].isWatching(B[0], t, 0.3) && ((t - B[0].act.data.pt) % 1.4) < 0.7
  });
  card('story2', {
    title: '仓鼠把腮帮子塞满', who: '仓鼠（贪吃）', comps: ['hamster'], force: { 0: 'snack' }, seed: 3,
    until: (B, t) => phase(B[0], 'eat', 0) && B[0].snack.bites >= 2 && ((t - B[0].act.data.pt) % 1.4) < 0.7
  });
  card('story2', {
    title: '柴犬也想吃', who: '橘猫偷吃，柴犬吐舌头', comps: ['cat-orange', 'dog-shiba'], force: { 0: 'snack' }, seed: 9,
    until: (B, t) => phase(B[0], 'eat', 0) && B[1].isWatching(B[0], t, 0.4) && ((t - B[0].act.data.pt) % 1.4) < 0.7
  });

  // ---------- 日常动作 ----------
  const solo = (title, who, id, act, time, extra = {}) => card('solo', { title, who, comps: [id], force: { 0: act }, time, seed: 2, ...extra });
  solo('发呆', '橘猫（懒洋洋：眼睛半睁）', 'cat-orange', null, 1.2);
  solo('趴着揣手', '英短蓝猫（懒）', 'cat-blue', 'loaf', 3);
  solo('蜷起来睡觉', '英短蓝猫（贪睡）', 'cat-blue', 'nap', 2.6);
  solo('打哈欠', '狸花猫', 'cat-lihua', 'yawn', 1.2);
  solo('伸懒腰', '三花猫', 'cat-calico', 'stretch', 1.6);
  solo('舔爪子', '黑猫（高冷，爱舔毛）', 'cat-black', 'groom', 0.8);
  solo('洗脸', '黑猫', 'cat-black', 'groom', 1.95);
  solo('搓脸', '仓鼠', 'hamster', 'groom', 1.0);
  solo('扑鼠标', '奶牛猫（调皮）', 'cat-tuxedo', 'play', 1.22, { cursor: [150, 40] });
  solo('被摸：眯眼冒爱心', '暹罗猫（黏人）', 'cat-siamese', 'pet', 1.0);
  solo('被摸：哼', '黑猫（高冷）', 'cat-black', 'tsun', 0.7);
  solo('被吓一跳', '小白兔（胆小）', 'rabbit', 'startle', 0.25);
  solo('看着你摇尾巴', '金毛（黏人）', 'dog-golden', 'adore', 1.6);

  window.__ready = true;
})();
