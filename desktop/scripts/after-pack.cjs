// 打包完成後：把 .exe 的圖示與版本資訊換成紙研的（不需要 Wine） · 作者:ArchieKUO
'use strict';
const fs = require('fs');
const path = require('path');
const ResEdit = require('resedit');

module.exports = async function afterPack(context) {
  if (context.electronPlatformName !== 'win32') return;
  const exeName = context.packager.platformSpecificBuildOptions.executableName || context.packager.appInfo.productFilename;
  const exePath = path.join(context.appOutDir, exeName + '.exe');
  const version = context.packager.appInfo.version;
  const data = fs.readFileSync(exePath);
  const exe = ResEdit.NtExecutable.from(data);
  const res = ResEdit.NtExecutableResource.from(exe);
  const ico = ResEdit.Data.IconFile.from(fs.readFileSync(path.join(__dirname, '..', 'build', 'icon.ico')));
  const groups = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries);
  const targets = groups.length ? groups.map(g => [g.id, g.lang]) : [[1, 1033]];
  for (const [id, lang] of targets) {
    ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, id, lang, ico.icons.map(i => i.data));
  }
  const vers = ResEdit.Resource.VersionInfo.fromEntries(res.entries);
  const vi = vers[0] || ResEdit.Resource.VersionInfo.createEmpty();
  const [a, b, c] = version.split('.').map(n => parseInt(n, 10) || 0);
  vi.setFileVersion(a, b, c, 0, 1033);
  vi.setProductVersion(a, b, c, 0, 1033);
  const langs = vi.getAllLanguagesForStringValues();
  const lang = langs.length ? langs[0] : { lang: 1033, codepage: 1200 };
  vi.setStringValues(lang, {
    FileDescription: '紙研 文書編輯器',
    ProductName: '紙研',
    CompanyName: 'ArchieKUO',
    LegalCopyright: `Copyright © ${new Date().getFullYear()} ArchieKUO`,
    FileVersion: version,
    ProductVersion: version,
    OriginalFilename: exeName + '.exe',
    InternalName: exeName,
  });
  vi.outputToResourceEntries(res.entries);
  res.outputResource(exe);
  fs.writeFileSync(exePath, Buffer.from(exe.generate()));
  console.log('  • 已設定 exe 圖示與版本資訊：', exePath);
};
