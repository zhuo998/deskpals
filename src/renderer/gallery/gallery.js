// 图库：把所有内置角色画出来，开发时检查画得对不对（npm run gallery）。
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const T = DP.TYPIST;

  // 画一张假照片，用来检查“大头贴”效果
  function fakePhoto(hue) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    const gr = x.createLinearGradient(0, 0, 128, 128);
    gr.addColorStop(0, `hsl(${hue},70%,75%)`);
    gr.addColorStop(1, `hsl(${hue + 40},70%,55%)`);
    x.fillStyle = gr;
    x.fillRect(0, 0, 128, 128);
    x.fillStyle = '#fff';
    x.font = 'bold 44px sans-serif';
    x.textAlign = 'center';
    x.fillText('照片', 64, 80);
    return c.toDataURL('image/png');
  }

  const list = DP.PRESETS.concat([
    { id: 'p1', name: '大头贴·人', species: 'human', shirt: '#c7a4ff', skin: '#ffdcc4', photo: fakePhoto(200) },
    { id: 'p2', name: '大头贴·猫', species: 'cat', fur: '#f5a65b', belly: '#fff3e3', pattern: 'solid', photo: fakePhoto(20) }
  ]);

  const typists = document.getElementById('typists');
  const companions = document.getElementById('companions');
  list.forEach((def, i) => {
    const card = document.createElement('div');
    card.className = 'card';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 't');
    card.appendChild(svg);
    card.appendChild(document.createTextNode(def.name));
    typists.appendChild(card);
    // 轮流展示几种动作
    const kind = i % 3;
    const paws = { l: T.restL.slice(), r: T.restR.slice(), state: 'idle', press: 0 };
    if (kind === 1) { paws.r = [44, 192, 1]; paws.state = 'left'; }
    if (kind === 2) { paws.l = [-113, 196, 0]; paws.state = 'mouse'; paws.lean = 1; }
    DP.renderPreview(svg, def, 'typist', { paws, look: [kind === 2 ? -0.3 : 0.3, 0.2] });

    const card2 = document.createElement('div');
    card2.className = 'card';
    const svg2 = document.createElementNS(NS, 'svg');
    svg2.setAttribute('class', 'c');
    card2.appendChild(svg2);
    card2.appendChild(document.createTextNode(def.name));
    companions.appendChild(card2);
    DP.renderPreview(svg2, def, 'companion', { look: [-0.4, 0] });
  });

  window.__ready = true;
})();
