// 开发工具：不显示窗口，用 Electron 把页面渲染成 PNG（只在开发时用，不随应用发布）。
//   npm run gallery            → docs/images/gallery.png（所有内置角色）
//   npm run icons              → build/icon.png 和菜单栏图标
//   npm run acts               → docs/images/acts.png（性格和动作：偷吃、围观、睡觉、舔爪……）
//   设了 SNAPSHOT_LOG=文件 时，把页面里的报错写进这个文件
//   electron tools/snapshot.js --snapshot=gallery --out=/某处/图.png
const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');

const ROOT = path.join(__dirname, '..');
const RENDERER = path.join(ROOT, 'src', 'renderer');
const delay = (ms) => new Promise((r) => setTimeout(r, ms));

async function capture(file, width, height, outPath, query, resizeTo, reuse) {
  const win = reuse || new BrowserWindow({
    width, height: height === 'auto' ? 800 : height, show: false, frame: false, transparent: true,
    webPreferences: { offscreen: true }
  });
  win.webContents.setFrameRate(10);
  if (process.env.SNAPSHOT_LOG && !win.__logging) {
    win.__logging = true;
    win.webContents.on('console-message', (...args) => {
      const e = args[0] && typeof args[0] === 'object' && 'message' in args[0] ? args[0] : { message: args[2], lineNumber: args[3], sourceId: args[4] };
      fs.appendFileSync(process.env.SNAPSHOT_LOG, `${e.message} (${path.basename(String(e.sourceId || ''))}:${e.lineNumber})\n`);
    });
  }
  if (reuse) win.setContentSize(width, height);
  await win.loadFile(file, query ? { query } : undefined);
  for (let i = 0; i < 50; i++) {
    if (await win.webContents.executeJavaScript('!!window.__ready')) break;
    await delay(100);
  }
  if (height === 'auto') {
    const h = await win.webContents.executeJavaScript('document.documentElement.scrollHeight');
    win.setContentSize(width, h);
  }
  await delay(400);
  let img = await win.webContents.capturePage();
  if (resizeTo) img = img.resize({ width: resizeTo, height: resizeTo, quality: 'best' });
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, img.toPNG());
  console.log('已保存', outPath, img.getSize());
  if (!reuse) win.destroy();
}

async function run(kind, argv) {
  await app.whenReady();
  if (app.dock) app.dock.hide();
  const outArg = argv.find((a) => a.startsWith('--out='));
  const out = outArg ? outArg.slice(6) : null;
  try {
    if (kind === 'gallery') {
      const file = path.join(RENDERER, 'gallery', 'index.html');
      await capture(file, 1320, 'auto', out || path.join(ROOT, 'docs', 'images', 'gallery.png'));
    } else if (kind === 'acts') {
      const file = path.join(RENDERER, 'gallery', 'acts.html');
      await capture(file, 1320, 'auto', out || path.join(ROOT, 'docs', 'images', 'acts.png'));
    } else if (kind === 'scene') {
      // 没有 Tauri，场景会进入演示模式（4 个陪伴角色 + 模拟打字）
      const file = path.join(RENDERER, 'scene', 'index.html');
      await capture(file, 674, 270, out || path.join(ROOT, 'docs', 'images', 'scene.png'));
    } else if (kind === 'icons') {
      const file = path.join(RENDERER, 'gallery', 'icon.html');
      const win = new BrowserWindow({ width: 1024, height: 1024, show: false, frame: false, transparent: true, webPreferences: { offscreen: true } });
      await capture(file, 1024, 1024, path.join(ROOT, 'build', 'icon.png'), { kind: 'app' }, 1024, win);
      await capture(file, 256, 256, path.join(ROOT, 'src', 'assets', 'trayTemplate.png'), { kind: 'tray' }, 16, win);
      await capture(file, 256, 256, path.join(ROOT, 'src', 'assets', 'trayTemplate@2x.png'), { kind: 'tray' }, 32, win);
      await capture(file, 256, 256, path.join(ROOT, 'src', 'assets', 'tray.png'), { kind: 'tray-color' }, 32, win);
      win.destroy();
    } else {
      console.error('未知的 snapshot 类型：', kind);
    }
  } catch (err) {
    console.error(err);
    process.exitCode = 1;
  }
  app.quit();
}

const kindArg = process.argv.find((a) => a.startsWith('--snapshot='));
run(kindArg ? kindArg.split('=')[1] : 'gallery', process.argv);
