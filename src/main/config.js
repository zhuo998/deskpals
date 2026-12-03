// 设置存在用户目录的 config.json 里。自定义角色（含照片）也存在这里，只在本机。
const fs = require('fs');
const path = require('path');
const { app } = require('electron');

const DEFAULTS = {
  typist: 'cat-orange',
  companions: ['dog-shiba'],
  scale: 1,
  showKeyLabels: true,
  privacyMode: false,
  paused: false,
  position: null,
  launchAtLogin: false,
  customCharacters: []
};

let file = null;
let data = { ...DEFAULTS };
let timer = null;

function load() {
  file = path.join(app.getPath('userData'), 'config.json');
  try {
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
    data = { ...DEFAULTS, ...saved };
  } catch (_) {
    data = { ...DEFAULTS };
  }
  return data;
}

function get() {
  return data;
}

function set(patch) {
  data = { ...data, ...patch };
  clearTimeout(timer);
  timer = setTimeout(save, 300);
  return data;
}

function save() {
  clearTimeout(timer);
  if (!file) return;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, file);
}

module.exports = { load, get, set, save, DEFAULTS };
