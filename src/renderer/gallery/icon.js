// 生成应用图标和菜单栏图标（npm run icons）
(function () {
  const svg = document.getElementById('icon');
  const kind = new URLSearchParams(location.search).get('kind') || 'app';
  const cat = DP.PRESETS.find((c) => c.id === 'cat-tuxedo');

  if (kind === 'app') {
    // macOS 风格：圆角方块留边，暖色底，中间一只奶牛猫头，下面一排键帽
    svg.setAttribute('viewBox', '0 0 1024 1024');
    svg.innerHTML = `
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#ffe3bd"/><stop offset="1" stop-color="#f7b977"/>
        </linearGradient>
      </defs>
      <rect x="100" y="100" width="824" height="824" rx="185" fill="url(#bg)"/>
      <rect x="100" y="100" width="824" height="824" rx="185" fill="none" stroke="#e59a5a" stroke-width="6" opacity=".5"/>
      <g transform="translate(512 470) scale(4.6)">${DP.headSvg(cat)}</g>
      <g transform="translate(512 790)">
        <rect x="-300" y="-58" width="600" height="116" rx="34" fill="#fffaf1" stroke="#d9c7ad" stroke-width="8"/>
        ${[-210, -105, 0, 105, 210].map((x, i) => `<rect x="${x - 40}" y="-36" width="80" height="62" rx="16" fill="${i === 2 ? '#f39a7b' : '#efe6d8'}"/>`).join('')}
      </g>`;
  } else {
    // 菜单栏：猫头剪影，眼睛镂空。模板图只看透明度。
    const color = kind === 'tray-color' ? '#e9873f' : '#000';
    svg.setAttribute('viewBox', '0 0 32 32');
    svg.innerHTML = `
      <path fill="${color}" fill-rule="evenodd" d="
        M 4 13 L 4.5 3.5 Q 5 2 6.5 3 L 11.5 7.5 Q 16 6.2 20.5 7.5 L 25.5 3 Q 27 2 27.5 3.5 L 28 13
        Q 30 17 29 21 Q 27 29 16 29 Q 5 29 3 21 Q 2 17 4 13 Z
        M 10.5 15 a 2.2 2.6 0 1 0 0.01 0 Z
        M 21.5 15 a 2.2 2.6 0 1 0 0.01 0 Z"/>`;
  }
  window.__ready = true;
})();
