// 打包后给 Mac 应用做“临时签名”（ad-hoc）。
// 没有苹果开发者证书也能在 Apple 芯片上运行；第一次打开时需要在「隐私与安全性」里点「仍要打开」。
// 以后有了开发者证书，删掉这个钩子、在 package.json 里填 mac.identity 并开启公证即可。
const { execFileSync } = require('child_process');
const path = require('path');

exports.default = async function (context) {
  if (context.electronPlatformName !== 'darwin') return;
  const app = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`);
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', app], { stdio: 'inherit' });
};
