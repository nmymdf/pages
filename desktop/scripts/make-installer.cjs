// 用 Linux／Windows 的 makensis 產生安裝程式（不需要 Wine） · 作者:ArchieKUO
const { execFileSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const root = path.resolve(__dirname, '..');
const version = require(path.join(root, 'package.json')).version;
const src = path.join(root, 'release', 'win-unpacked');
const out = path.join(root, 'release', `Zhiyan-Setup-${version}.exe`);
if (!fs.existsSync(path.join(src, 'Zhiyan.exe'))) { console.error('找不到 release/win-unpacked/Zhiyan.exe，請先執行 electron-builder --win dir'); process.exit(1); }
execFileSync('makensis', ['-V2', '-INPUTCHARSET', 'UTF8', `-DVERSION=${version}`, `-DSRC=${src}`, `-DOUT=${out}`, path.join(root, 'build', 'installer.nsi')], { stdio: 'inherit', cwd: path.join(root, 'build') });
console.log('安裝程式：', out, (fs.statSync(out).size / 1048576).toFixed(1) + ' MB');
