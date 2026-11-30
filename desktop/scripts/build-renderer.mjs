// 打包畫面程式到 dist/ · 作者:ArchieKUO
import * as esbuild from 'esbuild';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });
await esbuild.build({
  entryPoints: [path.join(root, 'src/renderer/app.js')],
  bundle: true, format: 'esm', target: 'chrome134', outfile: path.join(dist, 'app.js'),
  minify: process.env.NODE_ENV === 'production', sourcemap: false, legalComments: 'none',
  loader: { '.css': 'css' }, logLevel: 'warning',
});
const copy = (from, to) => fs.cpSync(path.join(root, from), path.join(dist, to), { recursive: true });
copy('src/renderer/index.html', 'index.html');
copy('src/renderer/styles.css', 'styles.css');
copy('src/renderer/print.css', 'print.css');
copy('src/renderer/doc.css', 'doc.css');
copy('src/renderer/fonts', 'fonts');
copy('node_modules/pdfjs-dist/web/images', 'images');
copy('node_modules/pdfjs-dist/build/pdf.worker.min.mjs', 'pdf.worker.min.mjs');
copy('node_modules/pdfjs-dist/cmaps', 'cmaps');
copy('node_modules/pdfjs-dist/standard_fonts', 'standard_fonts');
copy('node_modules/pdfjs-dist/web/pdf_viewer.css', 'pdf_viewer.css');
copy('build/icon.png', 'icon.png');
console.log('renderer built ->', dist);
