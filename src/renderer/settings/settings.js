// 设置窗口：选角色、新建/编辑角色（含大头贴和图片角色包）、通用设置。
(function () {
  const api = window.deskpals;
  const NS = 'http://www.w3.org/2000/svg';
  const $ = (s) => document.querySelector(s);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const newId = () => 'my-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

  let cfg = null;
  let status = { platform: 'darwin', permission: 'granted' };
  let draft = null;
  let draftIsNew = true;

  // ---------- 小工具 ----------
  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    for (const k in attrs || {}) {
      if (k === 'onclick') e.addEventListener('click', attrs[k]);
      else if (k === 'class') e.className = attrs[k];
      else if (k in e && typeof attrs[k] !== 'string') e[k] = attrs[k];
      else e.setAttribute(k, attrs[k]);
    }
    for (const kid of kids) if (kid != null) e.append(kid);
    return e;
  }
  let toastTimer;
  function toast(msg) {
    let t = $('.toast');
    if (!t) { t = h('div', { class: 'toast' }); document.body.append(t); }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }
  async function save(patch) {
    cfg = await api.setConfig(patch);
    renderCharacters();
    renderGeneral();
  }
  function svgEl() {
    return document.createElementNS(NS, 'svg');
  }

  // ---------- 切换页面 ----------
  function showTab(name) {
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.id === 'tab-' + name));
    document.querySelectorAll('nav a').forEach((a) => a.classList.toggle('active', a.dataset.tab === name));
    $('main').scrollTop = 0;
  }
  document.querySelectorAll('nav a').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    if (a.dataset.tab === 'editor') startNew();
    showTab(a.dataset.tab);
  }));

  // ---------- 角色页 ----------
  const GROUPS = [
    ['猫', (d) => d.species === 'cat'],
    ['狗', (d) => d.species === 'dog'],
    ['小宠物', (d) => ['hamster', 'mouse', 'rabbit'].includes(d.species)],
    ['人物', (d) => d.species === 'human']
  ];

  function allChars() {
    return (cfg.customCharacters || []).concat(DP.PRESETS);
  }
  function nameOf(id) {
    const d = DP.findCharacter(id, cfg.customCharacters);
    return d ? d.name : '（已删除）';
  }

  function renderCharacters() {
    const lineup = $('#lineup');
    lineup.replaceChildren(
      h('span', {}, '键盘前：'), h('span', { class: 'chip main' }, nameOf(cfg.typist)),
      h('span', { style: 'margin-left:12px' }, '陪伴：'),
      ...(cfg.companions.length ? cfg.companions.map((id) => h('span', { class: 'chip' }, nameOf(id))) : [h('span', { class: 'hint', style: 'margin:0' }, '还没有，点下面的「+ 陪伴」')])
    );
    const groups = $('#groups');
    groups.replaceChildren();
    const mine = cfg.customCharacters || [];
    if (mine.length) {
      groups.append(h('h2', {}, '我的角色'), grid(mine, true));
    }
    for (const [title, test] of GROUPS) {
      groups.append(h('h2', {}, title), grid(DP.PRESETS.filter(test), false));
    }
  }

  function grid(list, custom) {
    const g = h('div', { class: 'grid' });
    for (const def of list) g.append(card(def, custom));
    return g;
  }

  function card(def, custom) {
    const isT = cfg.typist === def.id;
    const isC = cfg.companions.includes(def.id);
    const svg = svgEl();
    DP.renderPreview(svg, def, 'companion', { look: [0, 0.2] });
    const btns = h('div', { class: 'btns' });
    btns.append(isT
      ? h('button', { class: 'small on', disabled: true }, '⌨ 键盘前')
      : h('button', { class: 'small', onclick: () => setTypist(def.id) }, '坐键盘前'));
    if (isC) btns.append(h('button', { class: 'small on', onclick: () => toggleComp(def.id) }, '✓ 陪伴中'));
    else btns.append(h('button', { class: 'small', disabled: isT || cfg.companions.length >= DPLayout.MAX_COMPANIONS, onclick: () => toggleComp(def.id) }, '+ 陪伴'));
    if (custom) {
      btns.append(
        h('button', { class: 'small', onclick: () => editExisting(def) }, '编辑'),
        h('button', { class: 'small', onclick: () => exportChar(def) }, '导出'),
        h('button', { class: 'small', onclick: () => deleteChar(def) }, '删除'));
    } else {
      btns.append(h('button', { class: 'small', onclick: () => copyPreset(def) }, '复制修改'));
    }
    const c = h('div', { class: 'card' + (isT ? ' typist' : isC ? ' comp' : '') });
    if (def.photo) c.append(h('span', { class: 'tag' }, '大头贴'));
    else if (def.sprite && def.sprite.idle) c.append(h('span', { class: 'tag' }, '图片'));
    const traits = def.species === 'human' ? [] : DP.traitsOf(def);
    c.append(svg, h('div', { class: 'name' }, def.name), h('div', { class: 'traits' }, ...traits.map((k) => h('span', {}, DP.TRAIT_LABEL[k] || k))), btns);
    return c;
  }

  function setTypist(id) {
    save({ typist: id, companions: cfg.companions.filter((x) => x !== id) });
  }
  function toggleComp(id) {
    const list = cfg.companions.includes(id) ? cfg.companions.filter((x) => x !== id) : cfg.companions.concat(id);
    save({ companions: list.slice(0, DPLayout.MAX_COMPANIONS) });
  }
  async function exportChar(def) {
    if (await api.exportCharacter(def)) toast(`已导出「${def.name}」，可以发给朋友或传到 GitHub`);
  }
  function deleteChar(def) {
    if (!confirm(`删除「${def.name}」？`)) return;
    const custom = cfg.customCharacters.filter((c) => c.id !== def.id);
    const patch = { customCharacters: custom, companions: cfg.companions.filter((x) => x !== def.id) };
    if (cfg.typist === def.id) patch.typist = 'cat-orange';
    save(patch);
  }
  $('#btn-new').addEventListener('click', () => { startNew(); showTab('editor'); });
  $('#btn-import').addEventListener('click', async () => {
    const list = await api.importCharacters();
    if (!list.length) return;
    const custom = (cfg.customCharacters || []).concat(list.map((c) => ({ ...c, id: newId() })));
    await save({ customCharacters: custom });
    toast(`导入了 ${list.length} 个角色`);
  });

  // ---------- 编辑器 ----------
  const SWATCH = {
    fur: ['#f5a65b', '#e59a4c', '#2f2c35', '#fffdf8', '#8f9bab', '#b8a283', '#a86b43', '#eab86a', '#d9d4cc', '#6f7783'],
    skin: ['#ffe8d8', '#ffdcc4', '#f6cfae', '#e8b48f', '#c98e66', '#8d5a3b'],
    hair: ['#24201f', '#3b2a24', '#5a3a2b', '#8a5a3b', '#c79a5a', '#e8d29a', '#b0b0b8', '#c0504d'],
    shirt: ['#ff9fb0', '#9fc7ff', '#ffd36e', '#8fd18a', '#c7a4ff', '#f4f1ea', '#4a4f5a', '#ff8a65']
  };
  const FIELDS = {
    cat: [['pattern', '花纹', 'select'], ['fur', '毛色', 'color', null, 'fur'],
      ['patternColor', '花纹色', 'color', (d) => ['tabby', 'points', 'calico'].includes(d.pattern)],
      ['patternColor2', '第二花色', 'color', (d) => ['calico', 'cow'].includes(d.pattern)],
      ['belly', '肚皮', 'color'], ['eye', '眼睛', 'color'], ['nose', '鼻子', 'color']],
    dog: [['pattern', '花纹', 'select'], ['ears', '耳朵', 'select'], ['tail', '尾巴', 'select'],
      ['fur', '毛色', 'color', null, 'fur'], ['earColor', '耳朵色', 'color', (d) => d.ears === 'floppy'],
      ['belly', '脸颊肚皮', 'color'], ['eye', '眼睛', 'color']],
    hamster: [['fur', '毛色', 'color', null, 'fur'], ['belly', '肚皮', 'color'], ['eye', '眼睛', 'color']],
    mouse: [['fur', '毛色', 'color', null, 'fur'], ['belly', '肚皮', 'color'], ['tailColor', '尾巴', 'color'], ['eye', '眼睛', 'color']],
    rabbit: [['fur', '毛色', 'color', null, 'fur'], ['earInner', '耳朵内侧', 'color'], ['eye', '眼睛', 'color']],
    human: [['hairStyle', '发型', 'select', (d) => !d.photo], ['hair', '发色', 'color', (d) => !d.photo, 'hair'],
      ['skin', '肤色', 'color', null, 'skin'], ['shirt', '衣服', 'color', null, 'shirt'],
      ['accessory', '配饰', 'select', (d) => !d.photo],
      ['accent', '发饰颜色', 'color', (d) => !d.photo && (d.accessory === 'bow' || d.hairStyle === 'pigtails')],
      ['eye', '眼睛', 'color', (d) => !d.photo]]
  };
  const DEFAULT_COLOR = { eye: '#2a211d', nose: '#f08a9c', earInner: '#f7b8c0', belly: '#fff3e3', tailColor: '#f4b0bd', earColor: '#d89a45', patternColor: '#d9772f', patternColor2: '#3b3338', accent: '#ff6b8a' };

  function startNew() {
    draft = { id: newId(), name: '', species: 'cat', ...clone(DP.SPECIES.cat.base) };
    draftIsNew = true;
    resetPhoto();
    renderEditor();
  }
  function editExisting(def) {
    draft = clone(def);
    draftIsNew = false;
    resetPhoto();
    if (draft.photo) loadPhoto(draft.photo, true);
    renderEditor();
    showTab('editor');
  }
  function copyPreset(def) {
    draft = { ...clone(def), id: newId(), name: '' };
    draftIsNew = true;
    resetPhoto();
    renderEditor();
    showTab('editor');
    $('#f-name').focus();
  }

  function renderEditor() {
    $('#editor-title').textContent = draftIsNew ? '新建角色' : `编辑「${draft.name}」`;
    $('#f-name').value = draft.name || '';
    // 物种
    const seg = $('#f-species');
    seg.replaceChildren(...Object.entries(DP.SPECIES).map(([k, v]) =>
      h('button', { class: draft.species === k ? 'on' : '', onclick: () => setSpecies(k) }, v.label)));
    renderTraits();
    renderFields();
    renderSprites();
    $('#f-sscale').value = draft.spriteScale || 1;
    $('#f-soffset').value = draft.spriteOffsetY || 0;
    $('#photo-box').open = draft.species === 'human' || !!draft.photo;
    updatePreview();
  }

  function setSpecies(sp) {
    const keep = { id: draft.id, name: draft.name, photo: draft.photo, sprite: draft.sprite, spriteScale: draft.spriteScale, spriteOffsetY: draft.spriteOffsetY };
    // 性格不带过去，用新物种的默认
    draft = { ...keep, species: sp, ...clone(DP.SPECIES[sp].base) };
    renderEditor();
  }

  // 性格：最多选两个
  function renderTraits() {
    const row = $('#f-traits-row');
    row.style.display = draft.species === 'human' ? 'none' : '';
    const box = $('#f-traits');
    const cur = DP.traitsOf(draft);
    const desc = h('div', { class: 'hint' }, cur.map((k) => (DP.TRAITS.find((x) => x[0] === k) || [])[2]).filter(Boolean).join('；') || '不选就是个普通的乖宝宝');
    box.replaceChildren(...DP.TRAITS.map(([k, label, tip]) => {
      const on = cur.includes(k);
      return h('button', {
        class: on ? 'on' : '', title: tip, disabled: !on && cur.length >= DP.MAX_TRAITS,
        onclick: () => {
          draft.traits = on ? cur.filter((x) => x !== k) : cur.concat(k);
          renderTraits();
        }
      }, label);
    }), desc);
  }

  function renderFields() {
    const box = $('#f-fields');
    box.replaceChildren();
    for (const [key, label, type, cond, swatchKey] of FIELDS[draft.species] || []) {
      if (cond && !cond(draft)) continue;
      const row = h('div', { class: 'row' }, h('span', {}, label));
      if (type === 'select') {
        const opts = key === 'pattern' ? DP.OPTIONS.pattern[draft.species] : DP.OPTIONS[key];
        const sel = h('select', {});
        for (const [v, l] of opts) sel.append(h('option', { value: v, selected: draft[key] === v }, l));
        if (!draft[key]) draft[key] = opts[0][0];
        sel.addEventListener('change', () => { draft[key] = sel.value; renderFields(); updatePreview(); });
        row.append(sel);
      } else {
        const inp = h('input', { type: 'color', value: draft[key] || DEFAULT_COLOR[key] || '#999999' });
        inp.addEventListener('input', () => { draft[key] = inp.value; updatePreview(); });
        row.append(inp);
        if (swatchKey && SWATCH[swatchKey]) {
          const sw = h('div', { class: 'swatches' });
          for (const c of SWATCH[swatchKey]) {
            sw.append(h('span', { class: 'swatch', style: `background:${c}`, title: c, onclick: () => { draft[key] = c; inp.value = c; updatePreview(); } }));
          }
          row.append(sw);
        }
      }
      box.append(row);
    }
  }

  function updatePreview() {
    const T = DP.TYPIST;
    DP.renderPreview($('#pv-typist'), draft, 'typist', { paws: { l: T.restL.slice(), r: T.restR.slice(), state: 'idle', press: 0 }, look: [0, 0.3] });
    DP.renderPreview($('#pv-comp'), draft, 'companion', { look: [0, 0.2] });
  }

  $('#f-name').addEventListener('input', (e) => { draft.name = e.target.value; });

  $('#btn-cancel').addEventListener('click', () => showTab('characters'));
  $('#btn-save').addEventListener('click', async () => {
    draft.name = ($('#f-name').value || '').trim();
    if (!draft.name) { toast('先给角色起个名字'); $('#f-name').focus(); return; }
    if (draft.sprite) {
      const has = Object.values(draft.sprite).some(Boolean);
      if (!has) delete draft.sprite;
      else if (!draft.sprite.idle) { toast('图片角色包至少需要一张「待机」图'); return; }
    }
    const custom = clone(cfg.customCharacters || []);
    const i = custom.findIndex((c) => c.id === draft.id);
    if (i >= 0) custom[i] = draft; else custom.unshift(draft);
    const patch = { customCharacters: custom };
    let extra = '';
    if (draftIsNew && cfg.typist !== draft.id && !cfg.companions.includes(draft.id) && cfg.companions.length < DPLayout.MAX_COMPANIONS) {
      patch.companions = cfg.companions.concat(draft.id);
      extra = '，已经坐到桌上陪你了';
    }
    await save(patch);
    toast(`保存了「${draft.name}」${extra}`);
    showTab('characters');
  });

  // ---------- 大头贴：裁剪照片 ----------
  const crop = $('#crop');
  const cctx = crop.getContext('2d');
  const photo = { img: null, zoom: 1, x: 0, y: 0 };

  function resetPhoto() {
    photo.img = null; photo.zoom = 1; photo.x = 0; photo.y = 0;
    $('#f-zoom').value = 1;
    drawCrop();
  }
  function loadPhoto(src, keepCurrent) {
    const img = new Image();
    img.onload = () => {
      photo.img = img; photo.zoom = 1; photo.x = 0; photo.y = 0;
      $('#f-zoom').value = 1;
      drawCrop();
      if (!keepCurrent) applyPhoto();
    };
    img.src = src;
  }
  function drawImageTo(ctx, size) {
    const img = photo.img;
    const s = (size / Math.min(img.width, img.height)) * photo.zoom;
    const w = img.width * s;
    const hh = img.height * s;
    ctx.drawImage(img, (size - w) / 2 + photo.x * size, (size - hh) / 2 + photo.y * size, w, hh);
  }
  function drawCrop() {
    const S = crop.width;
    cctx.clearRect(0, 0, S, S);
    if (!photo.img) {
      cctx.fillStyle = '#b8a898';
      cctx.font = '14px sans-serif';
      cctx.textAlign = 'center';
      cctx.fillText('还没有照片', S / 2, S / 2 + 5);
      return;
    }
    drawImageTo(cctx, S);
    // 圆圈以外压暗
    cctx.save();
    cctx.fillStyle = 'rgba(40,30,25,.45)';
    cctx.beginPath();
    cctx.rect(0, 0, S, S);
    cctx.arc(S / 2, S / 2, S / 2 - 6, 0, Math.PI * 2, true);
    cctx.fill('evenodd');
    cctx.strokeStyle = '#fff';
    cctx.lineWidth = 2;
    cctx.beginPath();
    cctx.arc(S / 2, S / 2, S / 2 - 6, 0, Math.PI * 2);
    cctx.stroke();
    cctx.restore();
  }
  let applyTimer;
  function applyPhoto() {
    clearTimeout(applyTimer);
    applyTimer = setTimeout(() => {
      if (!photo.img) return;
      const c = document.createElement('canvas');
      c.width = c.height = 256;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, 256, 256);
      drawImageTo(ctx, 256);
      draft.photo = c.toDataURL('image/jpeg', 0.88);
      renderFields();
      updatePreview();
    }, 60);
  }
  $('#f-photo').addEventListener('change', (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => loadPhoto(r.result, false);
    r.readAsDataURL(f);
    e.target.value = '';
  });
  $('#f-zoom').addEventListener('input', (e) => { photo.zoom = +e.target.value; drawCrop(); applyPhoto(); });
  $('#btn-photo-clear').addEventListener('click', () => { delete draft.photo; resetPhoto(); renderFields(); updatePreview(); });
  let panStart = null;
  crop.addEventListener('pointerdown', (e) => {
    if (!photo.img) return;
    panStart = { x: e.clientX, y: e.clientY, px: photo.x, py: photo.y };
    crop.setPointerCapture(e.pointerId);
  });
  crop.addEventListener('pointermove', (e) => {
    if (!panStart) return;
    photo.x = panStart.px + (e.clientX - panStart.x) / crop.clientWidth;
    photo.y = panStart.py + (e.clientY - panStart.y) / crop.clientHeight;
    drawCrop();
    applyPhoto();
  });
  crop.addEventListener('pointerup', () => { panStart = null; });

  // ---------- 图片角色包 ----------
  const SPRITE_SLOTS = [['idle', '待机（必需）'], ['left', '左爪按键'], ['right', '右爪按键'], ['mouse', '握鼠标']];
  function renderSprites() {
    const box = $('#sprites');
    box.replaceChildren();
    const sp = draft.sprite || {};
    for (const [k, label] of SPRITE_SLOTS) {
      const input = h('input', { type: 'file', accept: 'image/png,image/webp,image/*' });
      input.addEventListener('change', (e) => {
        const f = e.target.files[0];
        if (f) loadSprite(k, f);
        e.target.value = '';
      });
      box.append(h('div', { class: 'sprite' },
        sp[k] ? h('img', { src: sp[k] }) : h('div', { class: 'empty' }),
        h('div', {}, label),
        h('label', { class: 'file-btn small' }, sp[k] ? '更换' : '选择', input),
        sp[k] ? h('button', { class: 'small', onclick: () => { delete draft.sprite[k]; renderSprites(); updatePreview(); } }, '移除') : null));
    }
  }
  function loadSprite(k, file) {
    const r = new FileReader();
    r.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 512;
        const s = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * s);
        c.height = Math.round(img.height * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        draft.sprite = draft.sprite || {};
        draft.sprite[k] = c.toDataURL('image/png');
        renderSprites();
        updatePreview();
      };
      img.src = r.result;
    };
    r.readAsDataURL(file);
  }
  $('#f-sscale').addEventListener('input', (e) => { draft.spriteScale = +e.target.value; updatePreview(); });
  $('#f-soffset').addEventListener('input', (e) => { draft.spriteOffsetY = +e.target.value; updatePreview(); });

  // ---------- 通用 ----------
  function renderGeneral() {
    const scales = [[0.7, '小'], [0.85, '中'], [1, '大'], [1.25, '特大']];
    $('#g-scale').replaceChildren(...scales.map(([v, l]) =>
      h('button', { class: Math.abs((cfg.scale || 1) - v) < 0.01 ? 'on' : '', onclick: () => save({ scale: v }) }, l)));
    $('#g-labels').checked = !!cfg.showKeyLabels;
    $('#g-labels').disabled = !!cfg.privacyMode;
    $('#g-privacy').checked = !!cfg.privacyMode;
    $('#g-paused').checked = !!cfg.paused;
    $('#g-login').checked = !!cfg.launchAtLogin;
    renderPermission();
  }
  $('#g-labels').addEventListener('change', (e) => save({ showKeyLabels: e.target.checked }));
  $('#g-privacy').addEventListener('change', (e) => save({ privacyMode: e.target.checked }));
  $('#g-paused').addEventListener('change', (e) => save({ paused: e.target.checked }));
  $('#g-login').addEventListener('change', (e) => save({ launchAtLogin: e.target.checked }));

  function renderPermission() {
    const p = $('#perm-panel');
    const foot = $('#perm-foot');
    const ok = status.permission === 'granted';
    if (ok) {
      p.className = 'panel good';
      p.replaceChildren(h('p', {}, '✓ 键鼠同步正常工作中'));
      foot.replaceChildren(h('span', {}, '✓ 键鼠同步中'));
      return;
    }
    p.className = 'panel warn';
    if (status.platform === 'darwin') {
      p.replaceChildren(
        h('p', {}, h('b', {}, '还差一步：'), '在「系统设置 → 隐私与安全性 → 辅助功能」里打开 DeskPals。打开后不用重启，猫咪会自己动起来。'),
        h('p', {}, h('button', { class: 'primary', onclick: () => api.openPermission() }, '打开系统设置')));
    } else {
      p.replaceChildren(h('p', {}, '键鼠监听没有启动。请尝试重新打开 DeskPals。'));
    }
    foot.replaceChildren(h('span', { class: 'warn', onclick: () => showTab('general') }, '⚠ 需要开启权限'));
  }

  $('#btn-repo').addEventListener('click', () => api.openRepo());

  // ---------- 启动 ----------
  (async function init() {
    const r = await api.getConfig();
    cfg = r.config;
    status = r.status;
    $('#version').textContent = 'v' + status.version;
    renderCharacters();
    renderGeneral();
    startNew();
    const tab = (location.hash || '#characters').slice(1);
    showTab(['characters', 'editor', 'general', 'about'].includes(tab) ? tab : 'characters');
    api.onConfig((c) => { cfg = c; renderCharacters(); renderGeneral(); });
    api.onStatus((s) => { status = s; renderGeneral(); });
    api.onSettingsTab((t) => showTab(t));
  })();
})();
