// 舞台：知道每个角色的头和嘴在画面哪里，负责头顶冒出来的小表情
// （! ? ♪ … 哼 ❤ z、汗滴、口水、饼干渣）和按键飘字。场景和截图工具共用。
(function (root) {
  const DP = root.DP || (root.DP = {});
  const NS = 'http://www.w3.org/2000/svg';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);

  const TEXT_STYLE = {
    '!': 'fill:#f0643c;font-size:17px;font-weight:900',
    '?': 'fill:#5b8fe0;font-size:16px;font-weight:900',
    '…': 'fill:#8b7f78;font-size:15px;font-weight:900',
    '♪': 'fill:#5aa0e0;font-size:15px',
    '哼': 'fill:#a8604c;font-size:12px',
    '❤': 'fill:#ff6b8a;font-size:14px',
    z: 'fill:#8a7ca8;font-size:12px'
  };
  // 每种飘字怎么动：往上飘多高、活多久、往旁边飘多少
  const MOTION = {
    label: { rise: 26, life: 0.8 },
    emote: { rise: 12, life: 1.5, dx: 0 },
    note: { rise: 22, life: 1.7, dx: -12 },
    heart: { rise: 34, life: 1.6 },
    z: { rise: 34, life: 1.6, dx: 10 },
    sweat: { rise: -7, life: 1.1, dx: 0 },
    drool: { rise: -12, life: 0.9, dx: 0 }
  };

  function make(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  class Stage {
    constructor(layer, deskY) {
      this.layer = layer;
      this.deskY = deskY;
      this.tx = 0; // 打字角色的中线
      this.actors = [];
      this.brains = [];
      this.typistBrain = null;
      this.items = [];
    }

    // ---------- 角色在画面里的位置 ----------
    headOf(a) {
      const rig = a.view.rig;
      const o = rig ? rig.headOff : [0, 0];
      if (a.kind === 'typist') return [this.tx + o[0], 82 + o[1]];
      const s = a.view.scale;
      return [a.cx + (a.lean || 0) + s * o[0], this.deskY - (a.hop || 0) + s * (-104 + o[1])];
    }
    mouthOf(a) {
      const rig = a.view.rig;
      if (!rig) return this.headOf(a);
      const m = rig.mouthPos();
      if (a.kind === 'typist') return [this.tx + m[0], m[1]];
      const s = a.view.scale;
      return [a.cx + (a.lean || 0) + s * m[0], this.deskY - (a.hop || 0) + s * m[1]];
    }
    scaleOf(a) {
      return a.kind === 'typist' ? 1 : a.view.scale;
    }

    // 给“脑子”用的上下文：时间、你在干嘛、别人在哪
    makeCtx(t, o = {}) {
      const self = this;
      const look = (from, to) => {
        const dx = to[0] - from[0];
        const dy = to[1] - from[1];
        const d = Math.max(60, Math.hypot(dx, dy));
        return [clamp(dx / d, -1, 1), clamp(dy / d, -1, 1)];
      };
      return {
        t,
        userIdle: o.userIdle ?? 999,
        typingRate: o.typingRate || 0,
        cursorRecent: !!o.cursorRecent,
        justReturned: !!o.justReturned,
        brains: this.brains,
        typist: this.typistBrain,
        cursorLook: (b) => (o.cursorLook ? o.cursorLook(self.headOf(b.actor)) : null),
        lookAtBrain: (b, other) => (other && other.actor ? look(self.headOf(b.actor), self.headOf(other.actor)) : null),
        dirTo: (b, other) => (other && other.actor && self.headOf(other.actor)[0] < self.headOf(b.actor)[0] ? -1 : 1),
        emote: (b, kind) => self.emote(b.actor, kind, t),
        crumb: (b) => self.crumb(b.actor, t)
      };
    }

    // ---------- 飘字和小表情 ----------
    text(t, s, x, y, kind) {
      const node = make('text', { x, y, 'text-anchor': 'middle' }, this.layer);
      node.textContent = s;
      const st = kind === 'label' ? '' : TEXT_STYLE[s] || TEXT_STYLE['!'];
      if (st) node.setAttribute('style', st);
      this.push({ node, x, y, t0: t, kind, ...MOTION[kind] });
    }
    drop(t, x, y, kind) {
      const node = make('path', {
        d: 'M 0 -5 Q 4 1 0 4 Q -4 1 0 -5 Z',
        fill: kind === 'drool' ? '#bfe3ff' : '#9fd0ff',
        stroke: '#5a9be0',
        'stroke-width': 1.1,
        transform: `translate(${x} ${y})`
      }, this.layer);
      this.push({ node, x, y, t0: t, kind, shape: true, ...MOTION[kind] });
    }
    crumb(a, t) {
      const m = this.mouthOf(a);
      const s = this.scaleOf(a);
      const x = m[0] + rand(-5, 5) * s;
      const y = m[1] + 8 * s;
      const node = make('circle', { cx: x, cy: y, r: rand(0.9, 1.6), fill: Math.random() < 0.5 ? '#c9935a' : '#e0b27a' }, this.layer);
      this.push({ node, x, y, t0: t, kind: 'crumb', life: 1.0, vx: rand(-14, 14), floor: this.deskY - rand(2, 5) });
    }
    emote(a, kind, t) {
      const h = this.headOf(a);
      const s = this.scaleOf(a);
      const top = h[1] - 80 * s;
      if (kind === 'z') this.text(t, 'z', h[0] + 26 * s, h[1] - 44 * s, 'z');
      else if (kind === 'heart') this.text(t, '❤', h[0] + rand(-10, 10), top, 'heart');
      else if (kind === 'sweat') this.drop(t, h[0] + 46 * s, h[1] - 30 * s, 'sweat');
      else if (kind === 'drool') {
        const m = this.mouthOf(a);
        this.drop(t, m[0] + 4 * s, m[1] + 9 * s, 'drool');
      } else if (kind === '♪') this.text(t, '♪', h[0] - 44 * s, h[1] - 40 * s, 'note');
      else this.text(t, kind, h[0] + 3, top, 'emote');
    }
    push(it) {
      this.items.push(it);
      if (this.items.length > 40) this.items.shift().node.remove();
    }

    update(t) {
      this.items = this.items.filter((f) => {
        const age = t - f.t0;
        const p = age / f.life;
        if (p >= 1) {
          f.node.remove();
          return false;
        }
        const fade = (p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3).toFixed(2);
        if (f.kind === 'crumb') {
          const y = Math.min(f.floor, f.y + 260 * age * age);
          f.node.setAttribute('cx', (f.x + f.vx * Math.min(age, 0.3)).toFixed(1));
          f.node.setAttribute('cy', y.toFixed(1));
          f.node.setAttribute('opacity', fade);
          return true;
        }
        const dx = (f.dx ?? (f.dxr ??= (Math.random() - 0.5) * 10)) * p;
        const y = f.y - f.rise * p;
        if (f.shape) f.node.setAttribute('transform', `translate(${(f.x + dx).toFixed(1)} ${y.toFixed(1)})`);
        else {
          f.node.setAttribute('x', (f.x + dx).toFixed(1));
          f.node.setAttribute('y', y.toFixed(1));
        }
        f.node.setAttribute('opacity', fade);
        return true;
      });
    }
  }

  DP.Stage = Stage;
})(typeof window !== 'undefined' ? window : globalThis);
