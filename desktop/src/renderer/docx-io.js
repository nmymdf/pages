// 紙研 電腦版 — .docx 存檔與讀檔 · 作者:ArchieKUO
import * as D from 'docx';
import JSZip from 'jszip';
import mammoth from 'mammoth';
import { PAGE_SIZES, defaultSettings } from './geometry.js';

const ZY_NS = 'urn:archiekuo:zhiyan';
const PX_TWIP = 15; // 1px(96dpi) = 15 twips
const twip = px => Math.round(px * PX_TWIP);

/* ---------- 共用小工具 ---------- */
function hex(c) {
  if (!c) return null;
  c = String(c).trim();
  if (c[0] === '#') {
    const h = c.slice(1);
    if (h.length === 3) return h.split('').map(x => x + x).join('').toUpperCase();
    return h.slice(0, 6).toUpperCase();
  }
  const m = c.match(/rgba?\(([^)]+)\)/i);
  if (!m) return null;
  const p = m[1].split(',').map(s => parseFloat(s));
  if (p.length > 3 && p[3] === 0) return null;
  return p.slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
}
function dataUrlBytes(src) {
  const i = src.indexOf(',');
  const bin = atob(src.slice(i + 1));
  const u = new Uint8Array(bin.length);
  for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k);
  return u;
}
function sniffMime(u) {
  if (u[0] === 0x89 && u[1] === 0x50) return 'image/png';
  if (u[0] === 0xff && u[1] === 0xd8) return 'image/jpeg';
  if (u[0] === 0x47 && u[1] === 0x49) return 'image/gif';
  if (u[0] === 0x42 && u[1] === 0x4d) return 'image/bmp';
  if (u[0] === 0x52 && u[1] === 0x49 && u[8] === 0x57) return 'image/webp';
  return 'image/png';
}
function bytesToDataUrl(u) {
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return `data:${sniffMime(u)};base64,${btoa(s)}`;
}
function utf8ToB64(str) {
  const u = new TextEncoder().encode(str);
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
}
function b64ToUtf8(b64) {
  const bin = atob(b64);
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(u);
}
async function sha256(str) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
}
function loadImg(src) {
  return new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
}
// docx 只能放 png/jpg/gif/bmp，其他格式（例如 webp）先轉成 png
async function normalizeImage(src) {
  if (!/^data:image\//.test(src)) return null;
  let bytes = dataUrlBytes(src);
  const mime = sniffMime(bytes);
  const im = await loadImg(src);
  if (!im) return null;
  if (mime === 'image/webp' || !['image/png', 'image/jpeg', 'image/gif', 'image/bmp'].includes(mime)) {
    const c = document.createElement('canvas');
    c.width = im.naturalWidth; c.height = im.naturalHeight;
    c.getContext('2d').drawImage(im, 0, 0);
    bytes = dataUrlBytes(c.toDataURL('image/png'));
  }
  return { bytes, w: im.naturalWidth || 100, h: im.naturalHeight || 100 };
}

/* ============================================================
   存檔：TipTap JSON → .docx
   ============================================================ */
export async function buildDocx(json, settings, meta = {}) {
  const s = { ...defaultSettings(), ...(settings || {}) };
  const [pw, ph] = PAGE_SIZES[s.size] || PAGE_SIZES.A4;
  const land = s.orient === 'l';
  const W = land ? ph : pw;
  const m = s.margins;
  const contentW = W - m.left - m.right;
  const pc = hex(s.pageColor);
  const darkPage = !!pc && (() => { const r = parseInt(pc.slice(0, 2), 16), g = parseInt(pc.slice(2, 4), 16), b = parseInt(pc.slice(4, 6), 16); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 < 0.45; })();
  const C = darkPage
    ? { quote: 'C5CAD4', link: '9CC0FF', neg: 'FF7B6B', th: '2A3140', border: '5A6478', code: '2A3140', checked: '8A93A6', head: undefined }
    : { quote: '4A5060', link: '2F4A7A', neg: 'C0392B', th: 'F1F3F7', border: 'B9C0CC', code: 'F1F3F6', checked: '8A909C', head: '1C2333' };

  // 先把所有圖片準備好（依出現順序）
  const imgNodes = [];
  (function walk(n) { if (n.type === 'image') imgNodes.push(n); (n.content || []).forEach(walk); })(json);
  const imgData = await Promise.all(imgNodes.map(n => normalizeImage(n.attrs && n.attrs.src)));
  let imgIdx = 0;

  let numInstance = 0;
  const AL = { left: D.AlignmentType.LEFT, center: D.AlignmentType.CENTER, right: D.AlignmentType.RIGHT, justify: D.AlignmentType.JUSTIFIED };

  const runProps = (marks, extra = {}) => {
    const o = { ...extra };
    for (const mk of marks || []) {
      const a = mk.attrs || {};
      switch (mk.type) {
        case 'bold': o.bold = true; break;
        case 'italic': o.italics = true; break;
        case 'underline': o.underline = {}; break;
        case 'strike': o.strike = true; break;
        case 'subscript': o.subScript = true; break;
        case 'superscript': o.superScript = true; break;
        case 'code': o.font = { ascii: 'Consolas', hAnsi: 'Consolas', eastAsia: 'Microsoft JhengHei' }; o.shading = { type: D.ShadingType.CLEAR, fill: C.code, color: 'auto' }; break;
        case 'highlight': { const h = hex(a.color || '#fff0a8'); if (h) o.shading = { type: D.ShadingType.CLEAR, fill: h, color: 'auto' }; break; }
        case 'textStyle': {
          const c = hex(a.color); if (c) o.color = c;
          if (a.fontSize) { const n = parseFloat(a.fontSize); if (n) o.size = Math.round(n * 2); }
          if (a.fontFamily) { const f = String(a.fontFamily).split(',')[0].replace(/["']/g, '').trim(); if (f) o.font = { ascii: f, hAnsi: f, eastAsia: f, cs: f }; }
          break;
        }
        default: break;
      }
    }
    return o;
  };

  const inlineRuns = (nodes, extra) => {
    const out = [];
    for (const n of nodes || []) {
      if (n.type === 'text') {
        const link = (n.marks || []).find(mk => mk.type === 'link');
        const props = runProps(n.marks, extra);
        if (link && link.attrs && /^https?:|^mailto:/i.test(link.attrs.href || '')) {
          out.push(new D.ExternalHyperlink({ link: link.attrs.href, children: [new D.TextRun({ text: n.text, ...props, style: 'Hyperlink', color: props.color || C.link, underline: {} })] }));
        } else {
          out.push(new D.TextRun({ text: n.text, ...props }));
        }
      } else if (n.type === 'hardBreak') {
        out.push(new D.TextRun({ break: 1 }));
      }
    }
    return out;
  };

  const paraOpts = (n, extra = {}) => {
    const a = n.attrs || {};
    const o = { ...extra };
    if (a.textAlign && AL[a.textAlign]) o.alignment = AL[a.textAlign];
    const lh = parseFloat(a.lineHeight);
    o.spacing = { after: 120, line: Math.round(240 * (lh || 1.25)), lineRule: D.LineRuleType.AUTO, ...(extra.spacing || {}) };
    if (a.indent) o.indent = { left: Math.round(a.indent * 480) };
    return o;
  };

  const imageParagraph = (n) => {
    const d = imgData[imgIdx++];
    if (!d) return new D.Paragraph({ children: [] });
    const a = n.attrs || {};
    const w = Math.min(contentW, a.width || Math.min(d.w, contentW));
    const h = w * d.h / d.w;
    return new D.Paragraph({
      alignment: AL[a.align] || D.AlignmentType.CENTER,
      spacing: { after: 120 },
      children: [new D.ImageRun({ data: d.bytes, transformation: { width: Math.round(w), height: Math.round(h) } })],
    });
  };

  const blocks = [];
  const pushBlock = (n, ctx = {}) => {
    switch (n.type) {
      case 'paragraph':
        blocks.push(new D.Paragraph({ children: inlineRuns(n.content, ctx.run), ...paraOpts(n, ctx.para || {}) }));
        break;
      case 'heading': {
        const lv = Math.min(6, Math.max(1, (n.attrs && n.attrs.level) || 1));
        blocks.push(new D.Paragraph({ heading: D.HeadingLevel['HEADING_' + lv], children: inlineRuns(n.content, ctx.run), ...paraOpts(n, { spacing: { before: 240, after: 120 } }) }));
        break;
      }
      case 'blockquote':
        (n.content || []).forEach(c => pushBlock(c, {
          run: { color: C.quote },
          para: { indent: { left: 360 }, border: { left: { style: D.BorderStyle.SINGLE, size: 18, color: 'B8892B', space: 10 } } },
        }));
        break;
      case 'codeBlock': {
        const text = (n.content || []).map(t => t.text || '').join('');
        text.split('\n').forEach(line => blocks.push(new D.Paragraph({
          children: [new D.TextRun({ text: line, font: { ascii: 'Consolas', hAnsi: 'Consolas', eastAsia: 'Microsoft JhengHei' }, size: 20 })],
          shading: { type: D.ShadingType.CLEAR, fill: C.code, color: 'auto' }, spacing: { after: 0 },
        })));
        blocks.push(new D.Paragraph({ children: [], spacing: { after: 120 } }));
        break;
      }
      case 'bulletList': case 'orderedList': case 'taskList':
        list(n, 0);
        break;
      case 'table': table(n); break;
      case 'image': blocks.push(imageParagraph(n)); break;
      case 'horizontalRule':
        blocks.push(new D.Paragraph({ children: [], border: { bottom: { style: D.BorderStyle.SINGLE, size: 6, color: '999999', space: 1 } }, spacing: { after: 120 } }));
        break;
      case 'pageBreak':
        blocks.push(new D.Paragraph({ children: [new D.PageBreak()] }));
        break;
      default:
        if (n.content) n.content.forEach(c => pushBlock(c, ctx));
    }
  };

  const list = (n, lvl) => {
    const kind = n.type;
    const inst = kind === 'orderedList' ? ++numInstance : 0;
    for (const item of n.content || []) {
      let first = true;
      for (const c of item.content || []) {
        if (c.type === 'bulletList' || c.type === 'orderedList' || c.type === 'taskList') { list(c, lvl + 1); continue; }
        if (c.type !== 'paragraph' && c.type !== 'heading') { pushBlock(c); continue; }
        const runs = [];
        const checked = kind === 'taskList' && item.attrs && item.attrs.checked;
        if (kind === 'taskList' && first) runs.push(new D.TextRun({ text: checked ? '☑ ' : '☐ ' }));
        runs.push(...inlineRuns(c.content, checked ? { strike: true, color: C.checked } : {}));
        const o = { children: runs, spacing: { after: 60 } };
        const L = Math.min(lvl, 8);
        if (!first || kind === 'taskList') o.indent = { left: 420 * (L + 1) + (kind === 'taskList' ? 0 : 0) };
        if (first && kind === 'bulletList') o.bullet = { level: L };
        if (first && kind === 'orderedList') o.numbering = { reference: 'zy-num', level: L, instance: inst };
        if (c.attrs && c.attrs.textAlign && AL[c.attrs.textAlign]) o.alignment = AL[c.attrs.textAlign];
        blocks.push(new D.Paragraph(o));
        first = false;
      }
    }
  };

  const table = (n) => {
    const rows = n.content || [];
    // 欄寬：取第一列的 colwidth，沒有就平均分
    const firstRow = rows[0] && rows[0].content ? rows[0].content : [];
    const colW = [];
    firstRow.forEach(c => { const span = (c.attrs && c.attrs.colspan) || 1; const cw = (c.attrs && c.attrs.colwidth) || []; for (let i = 0; i < span; i++) colW.push(cw[i] || null); });
    const nCols = Math.max(1, colW.length);
    const known = colW.filter(Boolean).reduce((a, b) => a + b, 0);
    const unknown = colW.filter(v => !v).length;
    const rest = Math.max(40 * unknown, contentW - known);
    let widths = colW.map(v => v || rest / Math.max(1, unknown));
    const total = widths.reduce((a, b) => a + b, 0);
    if (total > contentW) widths = widths.map(v => v * contentW / total);
    const tRows = rows.map(r => new D.TableRow({
      children: (r.content || []).map((c, ci) => {
        const a = c.attrs || {};
        const paras = [];
        const extraRun = a.neg ? { color: C.neg } : (c.type === 'tableHeader' ? { bold: true } : {});
        (c.content || []).forEach(p => {
          if (p.type === 'paragraph' || p.type === 'heading') {
            paras.push(new D.Paragraph({ children: inlineRuns(p.content, extraRun), ...paraOpts(p, a.num ? { alignment: D.AlignmentType.RIGHT, spacing: { after: 0 } } : { spacing: { after: 0 } }) }));
          } else if (p.type === 'image') paras.push(imageParagraph(p));
          else {
            const before = blocks.length; pushBlock(p); paras.push(...blocks.splice(before));
          }
        });
        if (!paras.length) paras.push(new D.Paragraph({ children: [] }));
        const o = { children: paras, margins: { top: 60, bottom: 60, left: 100, right: 100 } };
        const bg = hex(a.background) || (c.type === 'tableHeader' ? C.th : null);
        if (bg) o.shading = { type: D.ShadingType.CLEAR, fill: bg, color: 'auto' };
        if (a.colspan > 1) o.columnSpan = a.colspan;
        if (a.rowspan > 1) o.rowSpan = a.rowspan;
        const cw = (a.colwidth || []).reduce((x, y) => x + (y || 0), 0);
        if (cw) o.width = { size: twip(cw), type: D.WidthType.DXA };
        return new D.TableCell(o);
      }),
    }));
    const bd = { style: D.BorderStyle.SINGLE, size: 4, color: C.border };
    blocks.push(new D.Table({ rows: tRows, columnWidths: widths.map(twip), width: { size: twip(widths.reduce((a, b) => a + b, 0)), type: D.WidthType.DXA }, borders: { top: bd, bottom: bd, left: bd, right: bd, insideHorizontal: bd, insideVertical: bd } }));
    blocks.push(new D.Paragraph({ children: [], spacing: { after: 60 } }));
    if (nCols < 1) return;
  };

  (json.content || []).forEach(n => pushBlock(n));
  if (!blocks.length) blocks.push(new D.Paragraph({ children: [] }));

  const small = { color: '888888', size: 18 };
  const header = s.header ? { default: new D.Header({ children: [new D.Paragraph({ alignment: D.AlignmentType.CENTER, children: [new D.TextRun({ text: s.header, ...small })] })] }) } : undefined;
  const fr = [];
  if (s.footer) fr.push(new D.TextRun({ text: s.footer + (s.pageNumbers ? '　' : ''), ...small }));
  if (s.pageNumbers) fr.push(new D.TextRun({ children: ['第 ', D.PageNumber.CURRENT, ' 頁／共 ', D.PageNumber.TOTAL_PAGES, ' 頁'], ...small }));
  const footer = fr.length ? { default: new D.Footer({ children: [new D.Paragraph({ alignment: D.AlignmentType.CENTER, children: fr })] }) } : undefined;

  const bulletChars = ['•', '◦', '▪', '•', '◦', '▪', '•', '◦', '▪'];
  const numFmt = [D.LevelFormat.DECIMAL, D.LevelFormat.LOWER_LETTER, D.LevelFormat.LOWER_ROMAN, D.LevelFormat.DECIMAL, D.LevelFormat.LOWER_LETTER, D.LevelFormat.LOWER_ROMAN, D.LevelFormat.DECIMAL, D.LevelFormat.LOWER_LETTER, D.LevelFormat.LOWER_ROMAN];
  const baseFont = { ascii: 'Calibri', hAnsi: 'Calibri', eastAsia: 'Microsoft JhengHei', cs: 'Calibri' };
  const hStyle = (id, name, size, before) => ({ id, name, basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { size, bold: true, ...(C.head ? { color: C.head } : {}), font: baseFont }, paragraph: { spacing: { before, after: 120 }, keepNext: true, keepLines: true } });

  const doc = new D.Document({
    creator: meta.author || 'ArchieKUO',
    lastModifiedBy: '紙研',
    title: meta.title || '',
    description: '紙研 v' + (meta.version || ''),
    styles: {
      default: { document: { run: { font: baseFont, size: 24 } } },
      paragraphStyles: [
        hStyle('Heading1', 'Heading 1', 40, 360), hStyle('Heading2', 'Heading 2', 32, 300), hStyle('Heading3', 'Heading 3', 28, 240),
        hStyle('Heading4', 'Heading 4', 26, 200), hStyle('Heading5', 'Heading 5', 24, 200), hStyle('Heading6', 'Heading 6', 24, 200),
      ],
    },
    numbering: {
      config: [{
        reference: 'zy-num',
        levels: numFmt.map((f, l) => ({ level: l, format: f, text: `%${l + 1}.`, alignment: D.AlignmentType.START, style: { paragraph: { indent: { left: 420 * (l + 1), hanging: 300 } } } })),
      }],
    },
    features: { updateFields: false },
    ...(pc ? { background: { color: pc } } : {}),
    sections: [{
      properties: {
        page: {
          size: { width: twip(pw), height: twip(ph), orientation: land ? D.PageOrientation.LANDSCAPE : D.PageOrientation.PORTRAIT },
          margin: { top: twip(m.top), right: twip(m.right), bottom: twip(m.bottom), left: twip(m.left), header: twip(Math.max(24, m.top / 2 - 8)), footer: twip(Math.max(24, m.bottom / 2 - 8)) },
        },
      },
      headers: header, footers: footer, children: blocks,
    }],
  });
  void bulletChars;

  const blob = await D.Packer.toBlob(doc);
  const zip = await JSZip.loadAsync(await blob.arrayBuffer());
  const docXml = await zip.file('word/document.xml').async('string');
  const hash = await sha256(docXml);

  // 紙研自己的完整格式（圖片不重複存，用出現順序對應 word/media）
  let k = 0;
  const strip = n => {
    const o = { ...n };
    if (n.type === 'image') o.attrs = { ...n.attrs, src: 'zyimg:' + (k++) };
    if (n.content) o.content = n.content.map(strip);
    return o;
  };
  const payload = utf8ToB64(JSON.stringify({ v: 1, app: '紙研', author: 'ArchieKUO', settings: s, doc: strip(json) }));
  zip.file('customXml/item1.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<zhiyan xmlns="${ZY_NS}" v="1" hash="${hash}">${payload}</zhiyan>`);
  zip.file('customXml/itemProps1.xml', '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<ds:datastoreItem ds:itemID="{6E9A4C1B-2F3D-4B7A-9C0E-5A1D7B2C3E40}" xmlns:ds="http://schemas.openxmlformats.org/officeDocument/2006/customXml"><ds:schemaRefs><ds:schemaRef ds:uri="' + ZY_NS + '"/></ds:schemaRefs></ds:datastoreItem>');
  zip.file('customXml/_rels/item1.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/customXmlProps" Target="itemProps1.xml"/></Relationships>');
  if (pc) {
    let st = await zip.file('word/settings.xml').async('string');
    if (!st.includes('displayBackgroundShape')) { st = st.replace(/(<w:settings\b[^>]*>)/, '$1<w:displayBackgroundShape/>'); zip.file('word/settings.xml', st); }
  }
  let rels = await zip.file('word/_rels/document.xml.rels').async('string');
  if (!rels.includes('../customXml/item1.xml')) {
    rels = rels.replace('</Relationships>', '<Relationship Id="rIdZhiyan1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/customXml" Target="../customXml/item1.xml"/></Relationships>');
    zip.file('word/_rels/document.xml.rels', rels);
  }
  let ct = await zip.file('[Content_Types].xml').async('string');
  if (!/Extension="xml"/i.test(ct)) ct = ct.replace('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">', '$&<Default Extension="xml" ContentType="application/xml"/>');
  if (!ct.includes('/customXml/itemProps1.xml')) ct = ct.replace('</Types>', '<Override PartName="/customXml/itemProps1.xml" ContentType="application/vnd.openxmlformats-officedocument.customXmlProperties+xml"/></Types>');
  zip.file('[Content_Types].xml', ct);
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE', compressionOptions: { level: 6 } });
}

/* ============================================================
   讀檔：.docx → 紙研
   ============================================================ */
function parseSettingsFromXml(docXml) {
  const s = defaultSettings();
  const sect = docXml.match(/<w:sectPr[\s\S]*?<\/w:sectPr>/g);
  const last = sect ? sect[sect.length - 1] : '';
  const attr = (tag, name) => { const m = last.match(new RegExp(`<w:${tag}\\b[^>]*\\bw:${name}="([^"]+)"`)); return m ? m[1] : null; };
  const w = parseInt(attr('pgSz', 'w') || '0', 10), h = parseInt(attr('pgSz', 'h') || '0', 10);
  if (w && h) {
    const pw = Math.min(w, h) / PX_TWIP, ph = Math.max(w, h) / PX_TWIP;
    let best = 'A4', bd = Infinity;
    for (const [k, [a, b]] of Object.entries(PAGE_SIZES)) { const d = Math.abs(a - pw) + Math.abs(b - ph); if (d < bd) { bd = d; best = k; } }
    s.size = best;
    s.orient = (attr('pgSz', 'orient') === 'landscape' || w > h) ? 'l' : 'p';
  }
  const bgm = docXml.match(/<w:background\b[^>]*\bw:color="([0-9A-Fa-f]{6})"/);
  if (bgm && bgm[1].toUpperCase() !== 'FFFFFF') s.pageColor = '#' + bgm[1].toLowerCase();
  for (const side of ['top', 'right', 'bottom', 'left']) {
    const v = parseInt(attr('pgMar', side) || '', 10);
    if (Number.isFinite(v) && v >= 0) s.margins[side] = Math.round(v / PX_TWIP);
  }
  return s;
}

async function hfText(zip, kind) {
  const files = Object.keys(zip.files).filter(f => new RegExp(`^word/${kind}\\d*\\.xml$`).test(f));
  let text = '', hasPage = false;
  for (const f of files) {
    const xml = await zip.file(f).async('string');
    if (/PAGE/.test(xml)) hasPage = true;
    const t = (xml.match(/<w:t[^>]*>([^<]*)<\/w:t>/g) || []).map(x => x.replace(/<[^>]+>/g, '')).join('').trim();
    if (t && !text) text = t;
  }
  return { text: text.replace(/第\s*頁／共\s*頁/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim(), hasPage };
}

export async function readDocx(bytes) {
  const zip = await JSZip.loadAsync(bytes);
  const docFile = zip.file('word/document.xml');
  if (!docFile) throw new Error('這不是有效的 Word 檔');
  const docXml = await docFile.async('string');

  // 1) 紙研建立、而且之後沒被 Word 改過 → 完整還原
  for (const f of Object.keys(zip.files).filter(n => /^customXml\/item\d+\.xml$/.test(n))) {
    const xml = await zip.file(f).async('string');
    if (!xml.includes(ZY_NS)) continue;
    const hm = xml.match(/hash="([0-9a-f]+)"/);
    const body = xml.replace(/^[\s\S]*?<zhiyan[^>]*>/, '').replace(/<\/zhiyan>[\s\S]*$/, '').trim();
    if (!hm || !body) break;
    if (hm[1] !== await sha256(docXml)) break; // 被 Word 改過，改用 Word 的內容
    const data = JSON.parse(b64ToUtf8(body));
    // 依出現順序把 word/media 的圖片放回去
    const relsXml = (await zip.file('word/_rels/document.xml.rels')?.async('string')) || '';
    const rels = {};
    for (const m of relsXml.matchAll(/<Relationship\b[^>]*\bId="([^"]+)"[^>]*\bTarget="([^"]+)"/g)) rels[m[1]] = m[2];
    for (const m of relsXml.matchAll(/<Relationship\b[^>]*\bTarget="([^"]+)"[^>]*\bId="([^"]+)"/g)) rels[m[2]] = m[1];
    const embeds = [...docXml.matchAll(/r:embed="([^"]+)"/g)].map(m => m[1]);
    const srcs = [];
    for (const id of embeds) {
      const t = rels[id];
      const file = t && zip.file('word/' + t.replace(/^\/?word\//, '').replace(/^\.\//, ''));
      srcs.push(file ? bytesToDataUrl(await file.async('uint8array')) : '');
    }
    const fix = n => {
      if (n.type === 'image' && n.attrs && /^zyimg:/.test(n.attrs.src)) { n.attrs.src = srcs[parseInt(n.attrs.src.slice(6), 10)] || ''; }
      (n.content || []).forEach(fix);
      return n;
    };
    const doc = fix(data.doc);
    const rm = n => { if (n.content) n.content = n.content.filter(c => !(c.type === 'image' && !c.attrs.src)).map(rm); return n; };
    return { kind: 'json', doc: rm(doc), settings: { ...defaultSettings(), ...(data.settings || {}) }, foreign: false };
  }

  // 2) 一般 Word 檔 → 用 mammoth 轉成 HTML
  const settings = parseSettingsFromXml(docXml);
  const hd = await hfText(zip, 'header');
  const ft = await hfText(zip, 'footer');
  settings.header = hd.text.slice(0, 120);
  settings.footer = ft.text.replace(/\d+/g, '').trim() ? ft.text.slice(0, 120) : '';
  settings.pageNumbers = hd.hasPage || ft.hasPage;

  const alignOf = el => (el.alignment === 'center' ? 'center' : el.alignment === 'right' ? 'right' : (el.alignment === 'both' || el.alignment === 'justify') ? 'justify' : '');
  const transformDocument = mammoth.transforms.paragraph(p => {
    const al = alignOf(p);
    if (!al) return p;
    const base = p.styleName || '';
    const hm = /heading\s*([1-6])/i.exec(base) || /^([1-6])$/.exec(p.styleId || '');
    if (hm) return { ...p, styleName: `ZyH${hm[1]}-${al}` };
    if (!base || /normal|body|內文/i.test(base)) return { ...p, styleName: `ZyP-${al}` };
    return p;
  });
  const styleMap = [];
  for (const al of ['center', 'right', 'justify']) {
    styleMap.push(`p[style-name='ZyP-${al}'] => p.zy-al-${al}:fresh`);
    for (let i = 1; i <= 6; i++) styleMap.push(`p[style-name='ZyH${i}-${al}'] => h${i}.zy-al-${al}:fresh`);
  }
  styleMap.push("p[style-name='Title'] => h1:fresh", "p[style-name='Subtitle'] => h2:fresh", "p[style-name='標題'] => h1:fresh",
    "p[style-name='Quote'] => blockquote > p:fresh", "p[style-name='Intense Quote'] => blockquote > p:fresh", "r[style-name='Strong'] => strong",
    'u => u', 'strike => s', 'highlight => mark');
  const r = await mammoth.convertToHtml({ arrayBuffer: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) }, { styleMap, transformDocument, includeDefaultStyleMap: true });
  let html = r.value || '<p></p>';
  html = html.replace(/<(p|h[1-6]) class="zy-al-(center|right|justify)">/g, '<$1 style="text-align:$2">');
  return { kind: 'html', html, settings, foreign: true, messages: r.messages || [] };
}

/* 純文字 → HTML */
export function textToHtml(t) {
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  return String(t).replace(/\r\n?/g, '\n').split('\n').map(l => `<p>${l.trim() ? esc(l) : ''}</p>`).join('');
}
