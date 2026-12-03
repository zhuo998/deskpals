// 性格和行为：每个角色有自己的“脑子”，决定这会儿干什么——发呆、趴着、打盹、打哈欠、伸懒腰、
// 舔爪洗脸、扑鼠标、撒娇、偷吃零食……然后输出一个 pose 交给 draw.js 去画。
// 角色之间会互相看：有人偷吃，醒着的会扭头盯着（馋的还流口水）；偷吃的抬头发现被盯，
// 就赶紧把零食塞到身后，闭眼吹口哨装没事，等没人看了再接着吃。睡着的看不见，所以夜里能安心吃夜宵。
(function (root) {
  const DP = root.DP || (root.DP = {});
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ramp = (x, a, b) => clamp((x - a) / (b - a), 0, 1);
  const bump = (x, a, b) => (x <= a || x >= b ? 0 : Math.sin(((x - a) / (b - a)) * Math.PI));
  const chance = (p) => Math.random() < p;

  // ---------- 性格 ----------
  DP.TRAITS = [
    ['lazy', '懒洋洋', '能趴着绝不坐着，眼睛总是半睁'],
    ['sleepy', '贪睡', '随时随地打个盹，你走开一会儿就睡了'],
    ['glutton', '贪吃', '偷偷摸出零食吃，被看见就藏起来'],
    ['curious', '好奇', '什么都要看一眼，有动静就盯着'],
    ['playful', '调皮', '扑鼠标、跟着你打字蹦蹦跳跳'],
    ['aloof', '高冷', '爱理不理，摸它可能“哼”一声，没事就舔毛'],
    ['clingy', '黏人', '老看着你慢慢眨眼，一摸就冒爱心'],
    ['timid', '胆小', '你打字太快会吓一跳']
  ];
  DP.TRAIT_LABEL = Object.fromEntries(DP.TRAITS.map(([k, l]) => [k, l]));
  DP.MAX_TRAITS = 2;
  const DEFAULT_TRAITS = { cat: ['curious'], dog: ['playful', 'clingy'], hamster: ['glutton'], mouse: ['glutton', 'timid'], rabbit: ['timid'], human: [] };
  DP.traitsOf = (def) => (Array.isArray(def.traits) ? def.traits : DEFAULT_TRAITS[def.species] || []);

  // 每种活动持续多久（秒）
  const DUR = {
    idle: [3, 8], loaf: [10, 22], nap: [20, 45], yawn: [2.4, 2.4], stretch: [3.4, 3.4], groom: [5, 8],
    play: [3, 5], adore: [3, 4.5], love: [2.2, 2.2], tsun: [2.2, 2.2], startle: [1.3, 1.3], cower: [2.5, 4],
    watch: [Infinity, Infinity], snack: [Infinity, Infinity]
  };
  // 这些时候顾不上看别人
  const BUSY = new Set(['nap', 'snack', 'startle', 'watch']);
  const CALM = new Set(['idle', 'nap', 'loaf', 'cower']);

  class Brain {
    constructor(def, actor, t) {
      this.def = def;
      this.actor = actor;
      this.sp = def.species;
      this.typist = actor.kind === 'typist';
      this.human = this.sp === 'human';
      this.paws = this.typist || !this.human; // 有爪子（手）可以拿东西
      this.rodent = this.sp === 'hamster' || this.sp === 'mouse';
      this.traits = new Set(DP.traitsOf(def));
      this.seed = Math.random() * 100;
      this.act = null;
      this.pose = {};
      this.snack = null;
      this.snackReady = t + (this.has('glutton') ? rand(6, 14) : rand(50, 120));
      this.nextDecide = t + rand(0.5, 3);
      this.gaze = { kind: 'user', until: 0, vec: [0, 0.12] };
      this.startleReady = 0;
      this.noticeDelay = this.rollNotice();
    }

    has(k) {
      return this.traits.has(k);
    }
    get name() {
      return this.act ? this.act.name : 'idle';
    }
    // 不是在发呆/睡觉，画面需要流畅一点
    get lively() {
      return !!this.act && !CALM.has(this.act.name);
    }
    // 多久没人理就犯困
    sleepAfter() {
      return this.has('sleepy') ? 20 : this.has('lazy') ? 30 : 60;
    }
    // 看到别人偷吃，多久才反应过来
    rollNotice() {
      let d = 1.1;
      if (this.has('curious')) d = 0.45;
      if (this.has('glutton')) d = Math.min(d, 0.55);
      if (this.has('lazy')) d += 1.2;
      if (this.has('aloof')) d += 0.6;
      return d * rand(0.8, 1.4);
    }

    start(name, t, dur, data = {}) {
      this.act = { name, t0: t, dur, data };
    }
    begin(name, t, data = {}) {
      const [a, b] = DUR[name];
      let d = rand(a, b);
      if (name === 'loaf' && this.has('lazy')) d *= 1.5;
      if (name === 'nap' && this.has('sleepy')) d *= 1.6;
      if (name === 'nap' || name === 'groom') data.side = chance(0.5) ? 1 : -1;
      this.start(name, t, d, data);
    }
    end(t, delay = rand(0.3, 1.5)) {
      this.act = null;
      this.nextDecide = t + delay;
    }

    // 零食现在露在外面吗（别人能看见）
    snackVisible() {
      const a = this.act;
      if (!a || a.name !== 'snack') return false;
      const ph = a.data.phase;
      return ph === 'eat' || ph === 'caught' || (ph === 'fetch' && a.data.k > 0.45);
    }
    // 正盯着 target 看，而且盯了一会儿了
    isWatching(target, t, min = 0.6) {
      const a = this.act;
      return !!a && a.name === 'watch' && a.data.target === target && !a.data.lostAt && t - a.t0 >= min;
    }
    anyoneWatching(ctx) {
      return ctx.brains.some((b) => b !== this && b.act && b.act.name === 'watch' && b.act.data.target === this && !b.act.data.lostAt);
    }

    // ---------- 每帧 ----------
    update(ctx) {
      const t = ctx.t;
      const P = (this.pose = {});
      // 性格带来的常态
      if (this.has('lazy')) {
        P.lid = 0.34;
        P.tailAmp = 4;
        P.tailSpeed = 1.1;
      }
      if (this.has('sleepy')) {
        P.lid = Math.max(P.lid || 0, 0.2);
        P.blinkSlow = true;
      }
      if (this.has('timid')) P.ear = 0.15;
      if (this.has('curious')) P.pupil = 1.12;
      // 仓鼠把藏起来的零食塞在腮帮子里
      if (this.rodent && this.snack && this.snack.hidden) P.puff = Math.min(1, this.snack.bites * 0.35);

      // 打字角色：你在打字、用鼠标的时候，它在帮你干活
      if (this.typist && ctx.userIdle < 1.2) {
        if (this.act) this.interrupt(ctx);
        this.nextDecide = Math.max(this.nextDecide, t + rand(2, 4));
        return P;
      }
      // 胆小：你打字太快会被吓一跳（睡着了也会被吓醒）
      if (this.has('timid') && !this.typist && ctx.typingRate > 5.5 && t > this.startleReady && this.name !== 'snack') {
        this.startleReady = t + rand(18, 30);
        this.begin('startle', t);
        ctx.emote(this, '!');
      }
      // 有人在偷吃？
      if (!BUSY.has(this.name)) this.checkEaters(ctx);
      if (this.act && t - this.act.t0 > this.act.dur) this.finishAct(ctx);
      if (!this.act && t >= this.nextDecide) this.decide(ctx);
      const a = this.act;
      if (a) this['do_' + a.name](ctx, a, t - a.t0);
      else this.do_idle(ctx, null, 0);
      return P;
    }

    // 打字角色被你打断：手里有零食就赶紧藏
    interrupt(ctx) {
      if (this.snackVisible()) {
        ctx.emote(this, '!');
        ctx.emote(this, 'sweat');
        this.snack.hidden = true;
        this.snackReady = ctx.t + rand(8, 15);
      }
      this.act = null;
    }

    checkEaters(ctx) {
      const t = ctx.t;
      for (const b of ctx.brains) {
        if (b === this || !b.snackVisible()) continue;
        const since = b.act.data.visibleSince;
        if (!since || t - since < this.noticeDelay) continue;
        const keepLie = this.name === 'loaf' && this.has('lazy');
        this.start('watch', t, Infinity, { target: b, keepLie });
        this.noticeDelay = this.rollNotice();
        ctx.emote(this, this.has('curious') && !this.has('glutton') ? '?' : '!');
        return;
      }
    }

    finishAct(ctx) {
      const t = ctx.t;
      const n = this.act.name;
      if (n === 'nap') return this.begin(this.paws && chance(0.55) ? 'stretch' : 'yawn', t);
      if (n === 'startle') return this.begin('cower', t);
      if (n === 'loaf' && (this.has('lazy') || this.has('sleepy')) && chance(0.35)) return this.begin('nap', t);
      this.end(t);
    }

    decide(ctx) {
      const t = ctx.t;
      const night = ctx.userIdle > this.sleepAfter();
      const lazy = this.has('lazy');
      const sleepy = this.has('sleepy');
      const W = [];
      const add = (n, w) => {
        if (w > 0) W.push([n, w]);
      };
      add('idle', night ? 0.6 : 3);
      if (!this.typist && !this.human) add('loaf', lazy ? 4 : sleepy ? 2 : 0.6);
      if (this.typist) add('nap', night ? 14 : sleepy && ctx.userIdle > 12 ? 1.5 : 0);
      else add('nap', night ? 14 : sleepy ? 2.2 : lazy ? 1 : 0.15);
      add('yawn', lazy || sleepy ? 1.2 : 0.45);
      if (this.paws) add('stretch', lazy ? 0.6 : 0.3);
      if (this.paws && !this.human && this.sp !== 'dog') add('groom', this.has('aloof') ? 2.4 : 0.9);
      if (this.paws && t >= this.snackReady && !this.anyoneWatching(ctx)) {
        const base = this.has('glutton') ? 2.6 : this.sp === 'dog' ? 0.35 : 0.15;
        add('snack', this.snack ? 7 : base * (night ? 1.5 : 1)); // 藏起来的还没吃完，惦记着
      }
      if (this.paws && !this.typist && !this.human && ctx.cursorRecent) add('play', this.has('playful') ? 3 : this.has('curious') ? 0.7 : 0);
      if (this.has('clingy')) add('adore', 1.3);
      let r = Math.random() * W.reduce((s, x) => s + x[1], 0);
      for (const [n, w] of W) {
        r -= w;
        if (r <= 0) return this.begin(n, t);
      }
      this.begin('idle', t);
    }

    // 被你点了一下（摸摸）
    onPet(ctx) {
      const t = ctx.t;
      const a = this.act;
      if (a && a.name === 'snack' && this.snackVisible()) {
        // 当场抓包
        a.data.by = 'user';
        a.data.phase = 'caught';
        a.data.pt = t;
        ctx.emote(this, '!');
        return;
      }
      if (a && a.name === 'nap') {
        if (this.has('sleepy') && chance(0.6)) {
          // 迷迷糊糊睁一下眼，又睡了
          a.data.groggyUntil = t + 1.8;
          ctx.emote(this, '?');
          return;
        }
      }
      if (this.has('aloof') && chance(0.55)) {
        this.begin('tsun', t);
        ctx.emote(this, '哼');
        return;
      }
      this.begin('love', t);
    }

    // 看哪：鼠标、你、主角、旁边的伙伴、随便看看
    lookAround(ctx) {
      const t = ctx.t;
      const G = this.gaze;
      if (t > G.until) {
        const opts = [];
        const add = (kind, w, extra) => {
          if (w > 0) opts.push([kind, w, extra]);
        };
        if (ctx.cursorRecent) add('cursor', this.has('curious') ? 6 : this.has('aloof') ? 0.3 : 2.5);
        add('user', this.has('clingy') ? 3 : 1.2);
        if (!this.typist && ctx.typist) add('typist', this.has('clingy') ? 2 : 0.7);
        const others = ctx.brains.filter((b) => b !== this);
        if (others.length) add('friend', 1, others[Math.floor(Math.random() * others.length)]);
        add('around', this.has('aloof') ? 3 : 1.6, [rand(-1, 1), this.has('aloof') ? rand(-0.7, -0.2) : rand(-0.6, 0.35)]);
        let r = Math.random() * opts.reduce((s, x) => s + x[1], 0);
        let pick = opts[0];
        for (const o of opts) {
          r -= o[1];
          if (r <= 0) {
            pick = o;
            break;
          }
        }
        G.kind = pick[0];
        G.friend = pick[0] === 'friend' ? pick[2] : null;
        G.vec = pick[0] === 'around' ? pick[2] : [0, 0.12];
        G.until = t + rand(1.5, 4.5);
        // 好奇的经常歪头
        G.tilt = this.has('curious') && chance(0.3) ? (chance(0.5) ? 1 : -1) * rand(7, 13) : 0;
      }
      let v;
      if (G.kind === 'cursor') v = ctx.cursorLook(this);
      else if (G.kind === 'typist') v = ctx.lookAtBrain(this, ctx.typist);
      else if (G.kind === 'friend') v = ctx.lookAtBrain(this, G.friend);
      else v = G.vec;
      this.pose.look = v || [0, 0.15];
      this.pose.turn = this.pose.look[0] * (this.has('lazy') ? 0.3 : 0.6);
      this.pose.tilt = (this.pose.tilt || 0) + (G.tilt || 0);
    }

    // ---------- 各种活动 ----------
    do_idle(ctx) {
      const P = this.pose;
      const t = ctx.t;
      this.lookAround(ctx);
      P.headX = P.look[0] * (this.has('lazy') ? 1 : 3);
      // 你打字很快时，活泼的跟着蹦
      if (!this.typist && ctx.typingRate > 4 && !this.has('lazy') && (this.has('playful') || this.has('clingy') || this.sp === 'dog')) {
        P.hop = Math.max(0, Math.sin(t * 9 + this.seed)) * 3;
        if (this.sp === 'dog') {
          P.tailSpeed = 11;
          P.tailAmp = 14;
          P.tongue = true;
        }
      }
    }

    // 趴着（揣手），眼睛半睁，偶尔慢慢眨一下
    do_loaf(ctx, a, k) {
      const P = this.pose;
      this.lookAround(ctx);
      P.look = [P.look[0] * 0.7, P.look[1] * 0.5];
      P.lookHead = 0.4;
      P.lie = 1;
      P.lid = Math.max(P.lid || 0, 0.5);
      const c = (k + this.seed) % 6;
      if (c < 0.9) P.lid = Math.max(P.lid, bump(c, 0, 0.9));
      P.pawL = ['abs', -9, -3];
      P.pawR = ['abs', 9, -3];
      P.tailBase = 15;
      P.tailAmp = 3;
      P.breath = 1.3;
    }

    // 蜷起来睡觉，冒 Zzz，偶尔翻个身
    do_nap(ctx, a, k) {
      const P = this.pose;
      const t = ctx.t;
      const d = a.data;
      if (ctx.userIdle > this.sleepAfter()) a.dur = Math.max(a.dur, k + 5); // 你不在，就一直睡
      if (ctx.justReturned && !d.woke) {
        d.woke = true;
        if (!(this.has('sleepy') && chance(0.6))) a.dur = Math.min(a.dur, k + rand(0.2, 1.5));
      }
      if (t < (d.groggyUntil || 0)) {
        P.lid = 0.6;
        P.lie = this.typist || this.human ? 0 : 1;
        P.curl = 0.3;
        return;
      }
      P.sleep = true;
      P.lid = 1;
      P.shut = 'sleep';
      P.breath = 2.2;
      P.tailAmp = 1.5;
      P.tailSpeed = 0.6;
      if (!this.typist && !this.human) {
        P.lie = 1;
        P.curl = 1;
        P.ear = 0.25;
        P.tailBase = 25;
        P.tilt = (d.side || 1) * 10;
        P.pawL = ['abs', -11, -3];
        P.pawR = ['abs', 11, -3];
      } else if (this.human && !this.typist) {
        P.tilt = (d.side || 1) * 8;
        P.headY = 3;
      }
      if (!d.flipAt) d.flipAt = rand(8, 18);
      if (k > d.flipAt) {
        d.side = -(d.side || 1);
        d.flipAt = k + rand(10, 25);
      }
      if (t > (d.nextZ || 0)) {
        ctx.emote(this, 'z');
        d.nextZ = t + 1.6;
      }
    }

    do_yawn(ctx, a, k) {
      const P = this.pose;
      const x = k / a.dur;
      const open = ramp(x, 0.05, 0.35) * (1 - ramp(x, 0.72, 0.92));
      P.mouth = open;
      if (open > 0.25) {
        P.lid = 1;
        P.shut = 'sleep';
      }
      P.ear = Math.max(P.ear || 0, open * 0.6);
      P.headY = -open * 3;
      P.tilt = -open * 4;
      P.lick = x > 0.9 && x < 0.99;
      P.look = [0, -0.2];
    }

    // 伸懒腰：陪伴的把前爪往两边伸、压低身子；打字的双手举过头顶
    do_stretch(ctx, a, k) {
      const P = this.pose;
      const x = k / a.dur;
      const e = ramp(x, 0, 0.25) * (1 - ramp(x, 0.75, 1));
      if (e > 0.5) {
        P.lid = 1;
        P.shut = 'happy';
      }
      P.mouth = bump(x, 0.3, 0.72) * 0.8;
      P.ear = e * 0.5;
      P.pawRate = 5;
      if (this.typist) {
        P.pawL = ['abs', -24 - 14 * e, 177 - 120 * e];
        P.pawR = ['abs', 24 + 14 * e, 177 - 120 * e];
        P.headY = -3 * e;
      } else {
        P.pawL = ['abs', -15 - 24 * e, -3];
        P.pawR = ['abs', 15 + 24 * e, -3];
        P.lie = 0.55 * e;
        P.headY = 8 * e;
        P.tailBase = -25 * e;
      }
    }

    // 舔爪子、用爪子洗脸；小鼠两只手一起搓脸
    do_groom(ctx, a, k) {
      const P = this.pose;
      const t = ctx.t;
      const side = a.data.side || 1;
      P.pawRate = 14;
      if (this.rodent) {
        const dy = -10 + Math.sin(t * 11) * 7;
        P.pawL = ['mouth', -9, dy];
        P.pawR = ['mouth', 9, dy];
        P.lid = 1;
        P.shut = 'happy';
        P.ear = 0.3;
        P.headY = 2;
        return;
      }
      const paw = side > 0 ? 'pawR' : 'pawL';
      const c = (k % 2.6) / 2.6;
      if (c < 0.55) {
        P[paw] = ['mouth', side * 4, 9];
        P.tilt = side * 7;
        P.lick = Math.sin(t * 16) > -0.3;
        P.mouth = 0.1;
        P.lid = 0.75;
        P.headY = 2 + Math.sin(t * 16) * 1.2;
        P.look = [side * 0.3, 0.6];
      } else {
        const ang = ((c - 0.55) / 0.45) * Math.PI * 2;
        P[paw] = ['mouth', side * (17 + 6 * Math.cos(ang)), -15 + 9 * Math.sin(ang)];
        P.tilt = side * 12;
        P.lid = 1;
        P.shut = 'happy';
        P.ear = 0.45;
      }
    }

    // 扑鼠标：压低身子扭屁股，然后蹦起来伸爪子拍
    do_play(ctx, a, k) {
      const P = this.pose;
      const t = ctx.t;
      const dir = ctx.cursorLook(this);
      if (!dir || !ctx.cursorRecent) {
        this.end(t);
        return this.do_idle(ctx);
      }
      P.look = dir;
      P.lookRate = 20;
      P.turn = dir[0] * 0.7;
      P.headX = dir[0] * 4;
      P.ear = -0.8;
      P.pupil = 1.55;
      P.lid = 0;
      const n = Math.floor(k / 1.4);
      const c = (k - n * 1.4) / 1.4;
      if (c < 0.6) {
        P.lie = 0.3;
        P.lean = Math.sin(t * 20) * 1.2;
        P.tailSpeed = 10;
        P.tailAmp = 5;
      } else {
        P.hop = bump(c, 0.6, 1) * 12;
        const side = n % 2 ? -1 : 1;
        P[side > 0 ? 'pawR' : 'pawL'] = ['abs', side * 16 + dir[0] * 20, -62 + dir[1] * 12];
        P.pawRate = 22;
        if (!a.data.shout) {
          a.data.shout = true;
          ctx.emote(this, '!');
        }
      }
    }

    // 黏人：看着你（或主角）慢慢眨眼——猫的“我喜欢你”
    do_adore(ctx, a, k) {
      const P = this.pose;
      const d = a.data;
      if (d.atUser === undefined) d.atUser = this.typist || !ctx.typist || chance(0.6);
      P.look = d.atUser ? [0, 0.1] : ctx.lookAtBrain(this, ctx.typist) || [0, 0.1];
      P.lid = Math.max(P.lid || 0, bump(k % 3, 1.2, 2.2));
      P.shut = 'happy';
      P.tilt = (d.tiltDir ??= chance(0.5) ? 1 : -1) * 6;
      if (this.sp === 'dog') {
        P.tailSpeed = 9;
        P.tailAmp = 13;
        P.tongue = true;
      }
      if (!d.heart && k > 1.2) {
        d.heart = true;
        ctx.emote(this, 'heart');
      }
    }

    // 被摸：眯眼、往手上蹭、冒爱心（黏人的冒三个）
    do_love(ctx, a, k) {
      const P = this.pose;
      const d = a.data;
      const v = ctx.cursorLook(this) || [0, 0];
      P.lid = 1;
      P.shut = 'happy';
      P.tilt = (v[0] >= 0 ? 1 : -1) * 10;
      P.headX = v[0] * 3;
      P.ear = 0.35;
      P.breath = 1.6;
      if (k < 0.35) P.hop = bump(k, 0, 0.35) * 8;
      const hearts = this.has('clingy') ? 3 : 1;
      d.h = d.h || 0;
      if (d.h < hearts && k > d.h * 0.45) {
        d.h++;
        ctx.emote(this, 'heart');
      }
      if (this.sp === 'dog') {
        P.tailSpeed = 11;
        P.tailAmp = 14;
        P.tongue = true;
      }
    }

    // 高冷：扭头不看你
    do_tsun(ctx) {
      const P = this.pose;
      const v = ctx.cursorLook(this) || [1, 0];
      const dir = v[0] >= 0 ? 1 : -1;
      P.look = [-dir, -0.4];
      P.turn = -dir;
      P.headX = -dir * 6;
      P.tilt = -dir * 10;
      P.lid = 0.55;
      P.ear = 0.3;
      P.tailAmp = 10;
      P.tailSpeed = 3;
    }

    do_startle(ctx, a, k) {
      const P = this.pose;
      P.hop = bump(k, 0, 0.35) * 10;
      P.eyeScale = 1.3;
      P.pupil = 0.6;
      P.ear = 1;
      P.lid = 0;
      P.noBlink = true;
      P.look = ctx.lookAtBrain(this, ctx.typist) || [0, 0.3];
      if (k > 0.3 && !a.data.s) {
        a.data.s = true;
        ctx.emote(this, 'sweat');
      }
    }

    // 吓完缩着，耳朵压平，偷偷看主角
    do_cower(ctx) {
      const P = this.pose;
      if (!this.human && !this.typist) P.lie = 0.45;
      P.ear = 0.9;
      P.lid = 0.15;
      P.look = ctx.lookAtBrain(this, ctx.typist) || [0, 0.3];
      P.tailAmp = 2;
    }

    // 围观别人偷吃：扭头、竖耳朵、瞳孔放大；馋的往那边凑、流口水
    do_watch(ctx, a, k) {
      const P = this.pose;
      const t = ctx.t;
      const d = a.data;
      const tg = d.target;
      const v = ctx.lookAtBrain(this, tg) || [0, 0];
      const lazy = this.has('lazy');
      const greedy = this.has('glutton') || this.sp === 'dog';
      P.look = v;
      P.lookRate = 16;
      P.turn = v[0] * (lazy ? 0.5 : 1);
      P.headX = v[0] * (lazy ? 1.5 : 6);
      P.tilt = (P.tilt || 0) + v[0] * 3;
      P.ear = -0.7;
      P.pupil = this.sp === 'cat' ? 1.5 : 1.25;
      P.lid = lazy ? 0.35 : 0;
      if (d.keepLie) P.lie = 1;
      if (!this.typist) P.lean = v[0] * (greedy ? 5 : 2.5);
      const lost = !tg.snackVisible();
      if (greedy && !lost) {
        P.mouth = 0.1;
        if (this.sp === 'dog') {
          P.tongue = true;
          P.tailSpeed = 10;
          P.tailAmp = 12;
        }
        if (!d.nextDrool) d.nextDrool = t + 1.2;
        if (t > d.nextDrool) {
          ctx.emote(this, 'drool');
          d.nextDrool = t + rand(1.6, 2.6);
        }
      }
      // 东西不见了：愣一下，歪头“？”，再盯一会儿
      if (lost) {
        if (!d.lostAt) {
          d.lostAt = t;
          d.side = v[0] >= 0 ? 1 : -1;
        }
        const lk = t - d.lostAt;
        if (lk > 0.5 && !d.said) {
          d.said = true;
          ctx.emote(this, this.has('curious') || greedy ? '?' : '…');
        }
        P.tilt += d.side * 9 * ramp(lk, 0.3, 0.8);
        if (lk > (greedy ? 3.2 : 2)) this.end(t, rand(0.5, 2));
      }
    }

    // 偷吃：左看右看 → 从身后摸出零食 → 嚼嚼嚼、抬头瞄一眼 →（被看见）愣住、冒汗 →
    // 塞回身后 → 闭眼吹口哨装没事。没人看就一直吃完，舔舔嘴。
    do_snack(ctx, a) {
      const P = this.pose;
      const t = ctx.t;
      const d = a.data;
      if (!this.snack) this.snack = { kind: DP.SNACK_OF[this.sp] || 'cookie', bites: 0, max: this.rodent ? 3 : 4 };
      const S = this.snack;
      S.hidden = false;
      if (!d.phase) {
        d.phase = 'sneak';
        d.pt = t;
      }
      const go = (ph) => {
        d.phase = ph;
        d.pt = t;
        d.k = 0;
      };
      const k = t - d.pt;
      d.k = k;
      const size = 1.35 * (1 - S.bites / (S.max + 1.5));
      const hold = () => {
        P.pawL = ['mouth', -7, 12];
        P.pawR = ['mouth', 7, 12];
        P.held = { kind: S.kind, size, at: 'paws' };
      };
      const watchers = () => ctx.brains.filter((b) => b !== this && b.isWatching(this, t));
      const towards = (who) => (who === 'user' || !who ? 0 : ctx.dirTo(this, who));
      if (this.rodent) P.puff = Math.min(1, S.bites * 0.35 + (d.phase === 'eat' ? 0.2 : 0));

      switch (d.phase) {
        case 'sneak': {
          const x = k < 0.45 ? -1 : k < 0.9 ? 1 : k < 1.3 ? -1 : 0;
          P.look = [x, 0.15];
          P.lookRate = 20;
          P.turn = x * 0.9;
          P.turnRate = 14;
          P.headX = x * 3;
          P.ear = 0.4;
          P.lid = 0;
          if (!this.typist && !this.human) P.lie = 0.15;
          if (k > 1.7) {
            if (this.anyoneWatching(ctx)) {
              this.snackReady = t + rand(5, 10);
              return this.end(t);
            }
            go('fetch');
          }
          break;
        }
        case 'fetch': {
          P.look = [0, 0.4];
          P.ear = 0.3;
          P.pawRate = 12;
          if (k < 0.45) {
            P.pawL = ['side'];
            P.held = { kind: S.kind, size, at: 'pawL', back: true };
          } else {
            if (!d.visibleSince) d.visibleSince = t;
            hold();
          }
          if (k > 1.0) go('eat');
          break;
        }
        case 'eat': {
          if (!d.visibleSince) d.visibleSince = t;
          hold();
          const n = Math.floor(k / 1.4);
          const c = k - n * 1.4;
          if (c < 0.9) {
            P.mouth = 0.15 + 0.4 * Math.abs(Math.sin(t * 13));
            P.mouthRate = 30;
            P.headY = 3;
            P.lid = 1;
            P.shut = 'happy';
            P.tailAmp = 9;
            P.tailSpeed = 3;
            if (c > 0.3 && d.bitten !== n) {
              d.bitten = n;
              S.bites++;
            }
            if (t > (d.nextCrumb || 0)) {
              ctx.crumb(this);
              d.nextCrumb = t + rand(0.25, 0.45);
            }
          } else {
            // 抬头瞄一眼
            if (d.glanceN !== n) {
              d.glanceN = n;
              const ws = watchers();
              d.glanceDir = ws.length ? towards(ws[0]) : chance(0.5) ? 1 : -1;
            }
            P.look = [d.glanceDir, 0];
            P.lookRate = 20;
            P.turn = d.glanceDir * 0.8;
            P.turnRate = 14;
            P.headX = d.glanceDir * 3;
            P.headY = -1;
            P.lid = 0;
            P.mouth = 0.08;
            if (c > 1.1 && d.checked !== n) {
              d.checked = n;
              const ws = watchers();
              if (ws.length) {
                d.by = ws[0];
                go('caught');
                ctx.emote(this, '!');
              } else if (S.bites >= S.max) go('finish');
            }
          }
          break;
        }
        case 'caught': {
          hold();
          P.look = [towards(d.by), d.by === 'user' ? 0.1 : 0];
          P.lookRate = 25;
          P.turn = towards(d.by) * 0.9;
          P.turnRate = 20;
          P.eyeScale = 1.3;
          P.pupil = 0.6;
          P.lid = 0;
          P.ear = 0.9;
          P.noBlink = true;
          if (k > 0.35 && !d.sweat) {
            d.sweat = true;
            ctx.emote(this, 'sweat');
          }
          if (k > 0.9) go('hide');
          break;
        }
        case 'hide': {
          P.pawRate = 18;
          P.eyeScale = 1.15;
          P.ear = 0.6;
          P.noBlink = true;
          P.look = [towards(d.by), 0];
          if (k < 0.4) {
            P.pawL = ['side'];
            P.pawR = ['side', 14, 6];
            P.held = { kind: S.kind, size, at: 'pawL' };
          } else {
            if (k < 0.7) P.pawL = ['side'];
            P.held = { kind: S.kind, size, at: 'behind', back: true, alpha: 1 - ramp(k, 0.55, 0.85) };
          }
          if (k > 0.9) {
            S.hidden = true;
            d.visibleSince = 0;
            go('innocent');
          }
          break;
        }
        case 'innocent': {
          S.hidden = true;
          const dir = towards(d.by) || 1;
          P.look = [-dir, -0.6];
          P.turn = -dir;
          P.headX = -dir * 4;
          P.tilt = -dir * 8;
          P.lid = k > 0.5 ? 1 : 0;
          P.shut = 'happy';
          P.mouth = 0.16 + Math.sin(t * 6) * 0.04;
          P.mouthRate = 10;
          P.tailAmp = 9;
          P.tailSpeed = 2.4;
          if (k > 0.4 && !d.n1) {
            d.n1 = true;
            ctx.emote(this, '♪');
          }
          if (k > 1.6 && !d.n2) {
            d.n2 = true;
            ctx.emote(this, '♪');
          }
          if (k > 3) {
            this.snackReady = t + rand(6, 12);
            this.end(t, rand(1, 2));
          }
          break;
        }
        case 'finish': {
          P.lid = 1;
          P.shut = 'happy';
          P.lick = k > 0.3 && k < 1.4 && Math.sin(t * 9) > -0.4;
          P.mouth = P.lick ? 0.12 : 0;
          P.tilt = 5;
          P.tailAmp = 8;
          P.puff = 0;
          if (!d.done) {
            d.done = true;
            ctx.emote(this, '♪');
          }
          if (k > 2.2) {
            this.snack = null;
            this.snackReady = t + (this.has('glutton') ? rand(25, 50) : rand(90, 180));
            this.end(t);
          }
          break;
        }
      }
    }
  }

  DP.Brain = Brain;
})(typeof window !== 'undefined' ? window : globalThis);
