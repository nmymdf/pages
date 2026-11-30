// 紙研 電腦版 — 畫面邏輯 · 作者:ArchieKUO · v2.0
import { Editor } from '@tiptap/core';
import { EditorState } from '@tiptap/pm/state';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import TextStyle from '@tiptap/extension-text-style';
import Color from '@tiptap/extension-color';
import Highlight from '@tiptap/extension-highlight';
import FontFamily from '@tiptap/extension-font-family';
import TextAlign from '@tiptap/extension-text-align';
import Subscript from '@tiptap/extension-subscript';
import Superscript from '@tiptap/extension-superscript';
import Link from '@tiptap/extension-link';
import Table from '@tiptap/extension-table';
import TableRow from '@tiptap/extension-table-row';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import Placeholder from '@tiptap/extension-placeholder';
import { FontSize, ParagraphFormat, PageBreak, TrailingParagraph, ResizableImage, TableCellX, TableHeaderX, NumberCells, SearchReplace, searchKey, Pagination } from './extensions.js';
import { buildDocx, readDocx, textToHtml } from './docx-io.js';
import { openPdf, createViewer, pdfToHtml } from './pdf-io.js';
import { PAGE_SIZES, PAGE_LABELS, MARGIN_PRESETS, defaultSettings, pageGeometry, cmToPx, pxToCm, CM } from './geometry.js';

const VERSION = '2.1.0';
const zy = window.zy;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const sepOf = p => (p.includes('\\') ? '\\' : '/');
const dirOf = p => p.slice(0, Math.max(p.lastIndexOf('\\'), p.lastIndexOf('/')));
const baseOf = p => p.slice(Math.max(p.lastIndexOf('\\'), p.lastIndexOf('/')) + 1);
const extOf = p => { const b = baseOf(p); const i = b.lastIndexOf('.'); return i > 0 ? b.slice(i).toLowerCase() : ''; };
const stem = p => { const b = baseOf(p); const i = b.lastIndexOf('.'); return i > 0 ? b.slice(0, i) : b; };
const joinPath = (d, n) => d + sepOf(d) + n;
const pad2 = n => String(n).padStart(2, '0');

/* ============ 圖示 ============ */
const P = {
  paste: '<rect x="8" y="3" width="8" height="4" rx="1"/><path d="M8 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/>',
  cut: '<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8 16 18 4M16 16 6 4"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  plain: '<path d="M4 6h16M4 12h10M4 18h7"/><path d="m15 15 5 5M20 15l-5 5"/>',
  grow: '<path d="M3 19 8 6l5 13M5 14h6"/><path d="M17 9V3M14 6h6"/>',
  shrink: '<path d="M3 19 8 6l5 13M5 14h6"/><path d="M14 6h6"/>',
  clear: '<path d="M4 7V4h12v3M10 4l-3 16M14 14l6 6M20 14l-6 6"/>',
  sub: '<path d="M4 6l8 10M12 6 4 16"/><path d="M15 19h5l-4.5-4a2 2 0 1 1 4-1.5"/>',
  sup: '<path d="M4 8l8 10M12 8l-8 10"/><path d="M15 9h5l-4.5-4a2 2 0 1 1 4-1.5"/>',
  ul: '<circle cx="5" cy="7" r="1"/><circle cx="5" cy="12" r="1"/><circle cx="5" cy="17" r="1"/><path d="M9 7h11M9 12h11M9 17h11"/>',
  ol: '<path d="M4 5h1v4M4 9h2M4 14h2l-2 3h2M9 7h11M9 12h11M9 17h11"/>',
  task: '<rect x="3" y="4" width="6" height="6" rx="1"/><path d="m3.8 16 1.6 1.6L8.6 14M12 7h9M12 16h9"/>',
  outdent: '<path d="M21 5H9M21 12h-8M21 19H9M7 9l-3 3 3 3"/>',
  indent: '<path d="M21 5H9M21 12h-8M21 19H9M4 9l3 3-3 3"/>',
  al: '<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>', ac: '<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>',
  ar: '<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>', aj: '<path d="M4 6h16M4 10h16M4 14h16M4 18h16"/>',
  lh: '<path d="M10 6h10M10 12h10M10 18h10M5 4v16M3 7l2-3 2 3M3 17l2 3 2-3"/>',
  table: '<rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M3 10h18M3 15h18M9 4v16M15 4v16"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  pb: '<path d="M4 12h3M10 12h4M17 12h3M7 4v4h10V4M7 20v-4h10v4"/>',
  hr: '<path d="M3 12h18"/>',
  date: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  sym: '<path d="M6 19h4v-2a6 6 0 1 1 4 0v2h4"/>',
  sign: '<path d="M3 17c3-1 4-9 7-9s0 9 3 9 3-5 5-5 2 3 3 3"/><path d="M3 21h18"/>',
  margins: '<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M8 3v18M16 3v18M4 7h16M4 17h16" stroke-dasharray="2 2"/>',
  orient: '<rect x="3" y="7" width="12" height="14" rx="1"/><path d="M11 3h7a3 3 0 0 1 3 3v7"/><path d="m18 10 3 3 3-3" transform="translate(-3 0)"/>',
  size: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/>',
  header: '<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M7 7h10" stroke-width="2.4"/>',
  footer: '<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M7 17h10" stroke-width="2.4"/>',
  pnum: '<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M11 15h2M12 15v-4l-1 1"/>',
  rowA: '<rect x="3" y="11" width="18" height="9" rx="1"/><path d="M12 3v6M9 6h6"/>', rowB: '<rect x="3" y="4" width="18" height="9" rx="1"/><path d="M12 15v6M9 18h6"/>',
  colL: '<rect x="11" y="3" width="9" height="18" rx="1"/><path d="M3 12h6M6 9v6"/>', colR: '<rect x="4" y="3" width="9" height="18" rx="1"/><path d="M15 12h6M18 9v6"/>',
  delRow: '<rect x="3" y="8" width="18" height="8" rx="1"/><path d="m9 10 6 4M15 10l-6 4"/>', delCol: '<rect x="8" y="3" width="8" height="18" rx="1"/><path d="m10 9 4 6M14 9l-4 6"/>',
  delTable: '<rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="m9 9 6 6M15 9l-6 6"/>',
  merge: '<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M7 12h10M14 9l3 3-3 3M10 9l-3 3 3 3"/>',
  splitc: '<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M12 5v14M5 12h4M15 12h4"/>',
  hrow: '<rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M3 9h18" stroke-width="3"/>',
  fill: '<path d="m4 13 7-9 7 7-7 9z"/><path d="M19 16c0 1.5 1 2 1 3a1 1 0 0 1-2 0c0-1 1-1.5 1-3z"/>',
  zin: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5M8 11h6M11 8v6"/>', zout: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5M8 11h6"/>',
  fit: '<path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4"/>', page1: '<rect x="6" y="3" width="12" height="18" rx="1"/>',
  one: '<text x="12" y="16" text-anchor="middle" font-size="9" stroke="none" fill="currentColor" font-family="sans-serif">1:1</text>',
  outline: '<path d="M4 6h16M8 11h12M8 16h12M4 11h1M4 16h1"/>', ruler: '<rect x="2" y="8" width="20" height="8" rx="1"/><path d="M6 8v3M10 8v4M14 8v3M18 8v4"/>',
  side: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
  theme: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>', paper: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/><path d="M9 13h6M9 17h4"/>',
  stats: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', find: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  replace: '<path d="M4 7h11l-3-3M20 17H9l3 3"/>', selall: '<rect x="4" y="4" width="16" height="16" rx="1" stroke-dasharray="3 2"/>',
  prev: '<path d="m15 6-6 6 6 6"/>', next: '<path d="m9 6 6 6-6 6"/>', convert: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/><path d="m8 13 1.5 5 2.5-4 2.5 4 1.5-5"/>',
  quote: '<path d="M7 7h4v5H7l-1 5M14 7h4v5h-4l-1 5"/>', code: '<path d="m8 7-5 5 5 5M16 7l5 5-5 5"/>',
  car: '<path d="m6 9 6 6 6-6"/>',
  dots: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
};
const ic = (n, c = '') => `<svg class="i ${c}" viewBox="0 0 24 24">${P[n] || ''}</svg>`;
const car = '<svg class="i car" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>';

/* ============ 狀態 ============ */
const S = {
  info: null, ui: {}, folder: '', files: [], hits: null, q: '',
  doc: null, settings: defaultSettings(), dirty: false, editVersion: 0, saving: false, savePromise: null, saveAgain: false, saveTimer: 0,
  z: 1, fit: 'auto', pages: 1, stageH: 1123, tab: 'home', prevTab: 'home', pdf: null, viewer: null,
  fonts: [], lastColor: '#c0392b', lastHl: '#fff0a8', bannerKind: null,
};
const geo = () => pageGeometry(S.settings);

/* ============ 提示、忙碌 ============ */
let toastTimer = 0;
function toast(msg, kind = '', actions = []) {
  const t = $('#toast');
  t.className = kind === 'err' ? 'err' : '';
  t.innerHTML = `<span class="m">${esc(msg)}</span>` + actions.map((a, i) => `<button data-i="${i}">${esc(a.label)}</button>`).join('');
  t.title = msg;
  t.hidden = false;
  t.onclick = e => { const b = e.target.closest('button'); if (b) { actions[+b.dataset.i].fn(); t.hidden = true; } };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, kind === 'err' ? 6500 : actions.length ? 7000 : 3000);
}
function busy(msg) { $('#busyMsg').textContent = msg || '處理中…'; $('#busy').hidden = !msg; }

/* ============ 彈出選單 ============ */
let popClose = null;
function openPop(anchor, build, opts = {}) {
  closePop();
  const pop = $('#pop');
  pop.innerHTML = '';
  pop.className = opts.cls || '';
  build(pop);
  pop.hidden = false;
  const r = anchor.getBoundingClientRect();
  const pw = pop.offsetWidth, ph = pop.offsetHeight;
  let x = opts.alignRight ? r.right - pw : r.left;
  let y = opts.above ? r.top - ph - 4 : r.bottom + 4;
  x = clamp(x, 6, window.innerWidth - pw - 6);
  if (y + ph > window.innerHeight - 6) y = Math.max(6, r.top - ph - 4);
  pop.style.left = x + 'px';
  pop.style.top = y + 'px';
  anchor.classList.add('on-pop');
  popClose = () => { anchor.classList.remove('on-pop'); opts.onClose && opts.onClose(); };
  const first = pop.querySelector('input:not([type=checkbox]):not([type=color])');
  if (first && opts.focus !== false) setTimeout(() => { first.focus(); first.select && first.select(); }, 20);
}
function closePop() {
  const pop = $('#pop');
  if (pop.hidden) return;
  pop.hidden = true;
  pop.innerHTML = '';
  const f = popClose; popClose = null; f && f();
}
document.addEventListener('mousedown', e => { if (!$('#pop').hidden && !e.target.closest('#pop') && !e.target.closest('.on-pop')) closePop(); }, true);
function menu(pop, items) {
  const m = document.createElement('div');
  m.className = 'menu';
  for (const it of items) {
    if (it === '-') { m.appendChild(document.createElement('hr')); continue; }
    if (it.label && it.header) { const d = document.createElement('div'); d.className = 'lbl'; d.textContent = it.label; m.appendChild(d); continue; }
    const b = document.createElement('button');
    b.className = (it.on ? 'on ' : '') + (it.danger ? 'danger' : '');
    b.innerHTML = (it.icon ? ic(it.icon, 's') : '') + `<span>${esc(it.label)}</span>` + (it.key ? `<span class="key">${esc(it.key)}</span>` : '');
    if (it.style) b.querySelector('span').setAttribute('style', it.style);
    b.disabled = !!it.disabled;
    b.onmousedown = e => e.preventDefault();
    b.onclick = () => { if (!it.keep) closePop(); it.fn(); };
    m.appendChild(b);
  }
  pop.appendChild(m);
  return m;
}
function confirmPop(anchor, text, okLabel, fn) {
  openPop(anchor, pop => {
    pop.innerHTML = `<div class="confirm"><p>${esc(text)}</p><div class="btnrow"><button class="pri" style="background:var(--danger);color:#fff">${esc(okLabel)}</button><button>取消</button></div></div>`;
    const [ok, no] = pop.querySelectorAll('button');
    ok.onclick = () => { closePop(); fn(); };
    no.onclick = closePop;
  });
}

/* ============ 編輯器 ============ */
let editor;
function createEditor() {
  editor = new Editor({
    element: $('#editor'),
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3, 4, 5, 6] }, history: { depth: 300, newGroupDelay: 600 }, dropcursor: { color: '#2f4a7a', width: 2 } }),
      Underline, TextStyle, Color, FontFamily, FontSize, Highlight.configure({ multicolor: true }),
      TextAlign.configure({ types: ['heading', 'paragraph'], alignments: ['left', 'center', 'right', 'justify'] }),
      Subscript, Superscript,
      Link.extend({ inclusive: false }).configure({ openOnClick: false, autolink: true, linkOnPaste: true, HTMLAttributes: { rel: null, target: null } }),
      ResizableImage.configure({ getZoom: () => S.z, getMaxWidth: () => geo().contentW, onLoad: () => relayout() }),
      Table.configure({ resizable: true, cellMinWidth: 36, lastColumnResizable: true, allowTableNodeSelection: true }),
      TableRow, TableHeaderX, TableCellX, NumberCells,
      TaskList, TaskItem.configure({ nested: true }),
      Placeholder.configure({ placeholder: '開始輸入…（可以直接貼上文字、截圖，或把檔案拖進來）' }),
      ParagraphFormat, PageBreak, TrailingParagraph, SearchReplace,
      Pagination.configure({ getGeo: () => geo(), onLayout }),
    ],
    content: '<p></p>',
    editorProps: {
      handlePaste: (_view, event) => onPaste(event),
      handleDrop: (view, event, _slice, moved) => onEditorDrop(view, event, moved),
      handleClick: (_view, _pos, event) => {
        const a = event.target.closest && event.target.closest('a[href]');
        if (a && (event.ctrlKey || event.metaKey)) { zy.openExternal(a.getAttribute('href')); return true; }
        return false;
      },
    },
    onUpdate: ({ transaction }) => { if (transaction.docChanged) markDirty(); },
    onTransaction: () => scheduleUI(),
  });
  editor.storage.searchReplace.onChange = s => updateFindCount(s);
  editor.view.setProps({ attributes: docAttrs });
}
function docAttrs() {
  const g = geo();
  return { class: 'zy-doc', role: 'textbox', spellcheck: 'true', 'data-page': pageIsDark() ? 'dark' : 'light', style: `padding:${g.mt}px ${g.mr}px ${g.mb}px ${g.ml}px;min-height:${S.stageH}px;--page-bg:${S.settings.pageColor || '#ffffff'}` };
}
/* 顏色亮度（0 黑 ~ 1 白），看得懂 #hex 和 rgb() */
function luminance(c) {
  if (!c) return null;
  c = String(c).trim();
  let r, g, b;
  const m = c.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (m) { let h = m[1]; if (h.length === 3) h = h.split('').map(x => x + x).join(''); r = parseInt(h.slice(0, 2), 16); g = parseInt(h.slice(2, 4), 16); b = parseInt(h.slice(4, 6), 16); }
  else { const q = c.match(/rgba?\(([^)]+)\)/i); if (!q) return null; [r, g, b] = q[1].split(',').map(v => parseFloat(v)); }
  const lin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}
function pageIsDark() { const c = S.settings.pageColor; return !!c && luminance(c) < 0.18; }
function relayout() { editor && editor.storage.pagination.relayout(); }
function resetHistory() {
  const st = editor.state;
  editor.view.updateState(EditorState.create({ doc: st.doc, plugins: st.plugins, selection: st.selection }));
}

/* ============ 分頁版面 ============ */
function onLayout({ pages, P: step }) {
  const g = geo();
  S.pages = pages;
  const total = pages * step - g.gap;
  if (S.stageH !== total) {
    S.stageH = total;
    editor.view.dom.style.minHeight = total + 'px';
  }
  $('#stage').style.height = total + 'px';
  const s = S.settings;
  let h = '';
  for (let k = 0; k < pages; k++) {
    const ft = [s.footer, s.pageNumbers ? `第 ${k + 1} 頁／共 ${pages} 頁` : ''].filter(Boolean).join('　');
    h += `<div class="pg" style="top:${k * step}px;height:${g.H}px${s.pageColor ? ';background:' + s.pageColor : ''}">`
      + (s.header ? `<div class="hd" style="top:${Math.max(10, g.mt / 2 - 9)}px">${esc(s.header)}</div>` : '')
      + (ft ? `<div class="ft" style="bottom:${Math.max(10, g.mb / 2 - 9)}px">${esc(ft)}</div>` : '') + '</div>';
  }
  $('#pages').innerHTML = h;
  updateSizer();
  scheduleUI();
}
function applyGeometry() {
  const g = geo();
  $('#stage').style.width = g.W + 'px';
  editor.view.setProps({ attributes: docAttrs }); // 重新套用邊界
  if (S.fit) computeFit();
  updateSizer();
  relayout();
}

/* ============ 縮放 ============ */
const PAD = 24;
const ZSTEPS = [0.25, 0.33, 0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4];
const desk = () => $('#desk');
function stageLeft() { return Math.max(PAD, (desk().clientWidth - geo().W * S.z) / 2); }
function updateSizer() {
  const g = geo(), d = desk();
  $('#sizer').style.width = Math.max(d.clientWidth, g.W * S.z + 2 * PAD) + 'px';
  $('#sizer').style.height = (S.stageH * S.z + 2 * PAD) + 'px';
  const st = $('#stage');
  st.style.left = stageLeft() + 'px';
  st.style.top = PAD + 'px';
  st.style.transform = `scale(${S.z})`;
  drawRuler();
  updateZoomUI();
}
function computeFit() { const w = clamp((desk().clientWidth - 2 * PAD) / geo().W, 0.25, 4); S.z = S.fit === 'width' ? w : Math.min(1, w); }
function setZoom(z, ax, ay) {
  const d = desk();
  z = clamp(Math.round(z * 100) / 100, 0.25, 4);
  if (ax == null) { ax = d.clientWidth / 2; ay = d.clientHeight / 3; }
  const sx = (d.scrollLeft + ax - stageLeft()) / S.z, sy = (d.scrollTop + ay - PAD) / S.z;
  S.z = z; S.fit = false;
  updateSizer();
  d.scrollLeft = sx * S.z + stageLeft() - ax;
  d.scrollTop = sy * S.z + PAD - ay;
  saveUi({ zoom: S.z, fit: false });
}
function zoomStep(dir) {
  const i = dir > 0 ? ZSTEPS.findIndex(v => v > S.z + 0.001) : ZSTEPS.length - 1 - [...ZSTEPS].reverse().findIndex(v => v < S.z - 0.001);
  const v = ZSTEPS[clamp(i < 0 ? (dir > 0 ? ZSTEPS.length - 1 : 0) : i, 0, ZSTEPS.length - 1)];
  if (S.pdf) { S.viewer.zoom(v); updateZoomUI(); return; }
  setZoom(v);
}
function fitWidth() {
  if (S.pdf) { S.viewer.zoom('page-width'); setTimeout(updateZoomUI, 50); return; }
  S.fit = 'width'; computeFit(); updateSizer(); desk().scrollLeft = 0; saveUi({ fit: 'width' });
}
function fitPage() {
  if (S.pdf) { S.viewer.zoom('page-fit'); setTimeout(updateZoomUI, 50); return; }
  const g = geo(), d = desk();
  setZoom(Math.min((d.clientWidth - 2 * PAD) / g.W, (d.clientHeight - 2 * PAD) / g.H));
}
function curZoom() { return S.pdf && S.viewer ? S.viewer.scale() : S.z; }
function updateZoomUI() {
  const z = curZoom();
  $('#zVal').textContent = Math.round(z * 100) + '%';
  // 拉桿：中間 = 100%，左半 25%~100%，右半 100%~400%
  const t = z <= 1 ? (z - 0.25) / 0.75 * 0.5 : 0.5 + (Math.log(z) / Math.log(4)) * 0.5;
  $('#zThumb').style.left = clamp(t, 0, 1) * 100 + '%';
}
function sliderToZoom(t) { return t <= 0.5 ? 0.25 + t / 0.5 * 0.75 : Math.pow(4, (t - 0.5) / 0.5); }

/* ============ 尺規（可拖曳左右邊界） ============ */
function cssVar(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }
const VR = () => (document.body.classList.contains('rulers-off') ? 0 : 22);
function pageLeftOnRuler() { return VR() + stageLeft() - desk().scrollLeft; }
function drawRuler() {
  const ruler = $('#ruler');
  if (ruler.hidden || S.pdf) return;
  const cv = $('#rulerCanvas'), dpr = window.devicePixelRatio || 1;
  const w = ruler.clientWidth, h = ruler.clientHeight;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px'; }
  const g = geo(), z = S.z, x0 = pageLeftOnRuler();
  const c = cv.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, h);
  c.fillStyle = cssVar('--chip'); c.fillRect(x0, 4, g.W * z, h - 8);
  c.fillStyle = cssVar('--panel'); c.fillRect(x0 + g.ml * z, 4, (g.W - g.ml - g.mr) * z, h - 8);
  c.strokeStyle = cssVar('--ink3'); c.fillStyle = cssVar('--ink2');
  c.font = `10px ${cssVar('--ui') || 'sans-serif'}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  const zero = x0 + g.ml * z, step = CM * z;
  const fromCm = Math.ceil(-g.ml / CM * 4) / 4, toCm = (g.W - g.ml) / CM;
  c.lineWidth = 1;
  for (let cm = fromCm; cm <= toCm + 1e-6; cm += 0.25) {
    const x = Math.round(zero + cm * step) + 0.5;
    const whole = Math.abs(cm - Math.round(cm)) < 1e-6, half = Math.abs(cm * 2 - Math.round(cm * 2)) < 1e-6;
    if (whole) { if (Math.round(cm) !== 0 && (step >= 18 || Math.round(cm) % 2 === 0)) c.fillText(String(Math.abs(Math.round(cm))), x, h / 2); }
    else if (half) { c.beginPath(); c.moveTo(x, h / 2 - 3); c.lineTo(x, h / 2 + 3); c.stroke(); }
    else if (step >= 30) { c.beginPath(); c.moveTo(x, h / 2 - 1); c.lineTo(x, h / 2 + 1); c.stroke(); }
  }
  $('#rhL').style.left = zero + 'px';
  $('#rhR').style.left = (x0 + (g.W - g.mr) * z) + 'px';
  drawVRuler();
}
/* 直的尺規：顯示畫面中間那一頁的上下邊界 */
function vPageTop() {
  const g = geo(), d = desk(), P = (g.H + g.gap) * S.z;
  const k = clamp(Math.floor((d.scrollTop + d.clientHeight / 2 - PAD) / P), 0, Math.max(0, S.pages - 1));
  return PAD + k * P - d.scrollTop;
}
function drawVRuler() {
  const vr = $('#vruler');
  if (S.pdf || document.body.classList.contains('rulers-off')) return;
  const cv = $('#vrulerCanvas'), dpr = window.devicePixelRatio || 1;
  const w = vr.clientWidth, h = vr.clientHeight;
  if (!w || !h) return;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px'; }
  const g = geo(), z = S.z, top = vPageTop();
  const c = cv.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, h);
  c.fillStyle = cssVar('--chip'); c.fillRect(4, top, w - 8, g.H * z);
  c.fillStyle = cssVar('--panel'); c.fillRect(4, top + g.mt * z, w - 8, (g.H - g.mt - g.mb) * z);
  c.strokeStyle = cssVar('--ink3'); c.fillStyle = cssVar('--ink2');
  c.font = `9.5px ${cssVar('--ui') || 'sans-serif'}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  const zero = top + g.mt * z, step = CM * z;
  const from = Math.ceil(-g.mt / CM * 4) / 4, to = (g.H - g.mt) / CM;
  c.lineWidth = 1;
  for (let cm = from; cm <= to + 1e-6; cm += 0.25) {
    const y = Math.round(zero + cm * step) + 0.5;
    if (y < -10 || y > h + 10) continue;
    const whole = Math.abs(cm - Math.round(cm)) < 1e-6, half = Math.abs(cm * 2 - Math.round(cm * 2)) < 1e-6;
    if (whole) { if (Math.round(cm) !== 0 && (step >= 18 || Math.round(cm) % 2 === 0)) c.fillText(String(Math.abs(Math.round(cm))), w / 2, y); }
    else if (half) { c.beginPath(); c.moveTo(w / 2 - 3, y); c.lineTo(w / 2 + 3, y); c.stroke(); }
    else if (step >= 30) { c.beginPath(); c.moveTo(w / 2 - 1, y); c.lineTo(w / 2 + 1, y); c.stroke(); }
  }
  $('#rhT').style.top = zero + 'px';
  $('#rhB').style.top = (top + (g.H - g.mb) * z) + 'px';
}
function initVRuler() {
  for (const side of ['T', 'B']) {
    const h = $('#rh' + side);
    h.addEventListener('pointerdown', e => {
      if (S.pdf) return;
      e.preventDefault();
      h.setPointerCapture(e.pointerId); h.classList.add('drag'); document.body.classList.add('dragging-v');
      const vr = $('#vruler'), rr = vr.getBoundingClientRect(), wrap = $('#deskWrap').getBoundingClientRect();
      const top0 = vPageTop();
      const tip = document.createElement('div'); tip.className = 'rtip'; tip.style.transform = 'translateY(-50%)'; $('#deskWrap').appendChild(tip);
      const guide = $('#hguide'); guide.hidden = false;
      let raf = 0;
      const move = ev => {
        const g = geo(), y = ev.clientY - rr.top, page = (y - top0) / S.z;
        const minContent = cmToPx(3);
        let v = side === 'T' ? page : g.H - page;
        v = Math.round(clamp(v, 0, g.H - minContent - (side === 'T' ? g.mb : g.mt)) / (CM / 20)) * (CM / 20);
        S.settings.margins[side === 'T' ? 'top' : 'bottom'] = Math.round(v);
        const sy = side === 'T' ? top0 + v * S.z : top0 + (g.H - v) * S.z;
        tip.textContent = `${side === 'T' ? '上' : '下'}邊界 ${pxToCm(v).toFixed(2)} 公分`;
        tip.style.left = '30px'; tip.style.top = (rr.top - wrap.top + sy) + 'px';
        guide.style.top = (rr.top - wrap.top + sy) + 'px';
        if (!raf) raf = requestAnimationFrame(() => { raf = 0; applyGeometry(); });
      };
      const up = () => {
        h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up);
        h.classList.remove('drag'); document.body.classList.remove('dragging-v'); tip.remove(); guide.hidden = true;
        applyGeometry(); markDirty();
      };
      h.addEventListener('pointermove', move); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
    });
  }
}
function initRuler() {
  for (const side of ['L', 'R']) {
    const h = $('#rh' + side);
    h.addEventListener('pointerdown', e => {
      if (S.pdf) return;
      e.preventDefault();
      h.setPointerCapture(e.pointerId);
      h.classList.add('drag');
      document.body.classList.add('dragging-row');
      const tip = document.createElement('div'); tip.className = 'rtip'; $('#ruler').parentElement.appendChild(tip);
      const guide = $('#guide'); guide.hidden = false;
      const rr = $('#ruler').getBoundingClientRect(), dr = $('#deskWrap').getBoundingClientRect();
      let raf = 0;
      const move = ev => {
        const g = geo(), x = ev.clientX - rr.left, page = (x - pageLeftOnRuler()) / S.z;
        const minContent = cmToPx(3);
        let v = side === 'L' ? page : g.W - page;
        v = Math.round(clamp(v, 0, g.W - minContent - (side === 'L' ? g.mr : g.ml)) / (CM / 20)) * (CM / 20);
        S.settings.margins[side === 'L' ? 'left' : 'right'] = Math.round(v);
        tip.textContent = `${side === 'L' ? '左' : '右'}邊界 ${pxToCm(v).toFixed(2)} 公分`;
        const sx = side === 'L' ? pageLeftOnRuler() + v * S.z : pageLeftOnRuler() + (g.W - v) * S.z;
        tip.style.left = (rr.left - $('#ruler').parentElement.getBoundingClientRect().left + sx) + 'px';
        tip.style.top = ($('#ruler').offsetTop + 26) + 'px';
        guide.style.left = (rr.left - dr.left + sx) + 'px';
        if (!raf) raf = requestAnimationFrame(() => { raf = 0; applyGeometry(); });
      };
      const up = () => {
        h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up);
        h.classList.remove('drag'); document.body.classList.remove('dragging-row'); tip.remove(); guide.hidden = true;
        applyGeometry(); markDirty();
      };
      h.addEventListener('pointermove', move); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
    });
  }
}

/* ============ 分隔線（調整左右面板寬度） ============ */
const MAIN_MIN = 560;
function applyPanels() {
  const sb = $('#sidebar'), rp = $('#rpanel');
  sb.hidden = !!S.ui.sbHidden; $('#splitL').hidden = sb.hidden;
  rp.hidden = !S.ui.rpOpen; $('#splitR').hidden = rp.hidden;
  let sbw = clamp(S.ui.sbw || 260, 200, 460), rpw = clamp(S.ui.rpw || 300, 240, 520);
  const avail = window.innerWidth;
  const need = () => (sb.hidden ? 0 : sbw) + (rp.hidden ? 0 : rpw) + MAIN_MIN;
  if (need() > avail && !rp.hidden) rpw = Math.max(240, rpw - (need() - avail));
  if (need() > avail && !sb.hidden) sbw = Math.max(200, sbw - (need() - avail));
  if (need() > avail && !rp.hidden) { rp.hidden = true; $('#splitR').hidden = true; }
  document.documentElement.style.setProperty('--sbw', sbw + 'px');
  document.documentElement.style.setProperty('--rpw', rpw + 'px');
  $('#tgSide').classList.toggle('on', !sb.hidden);
  if (S.fit && !S.pdf) computeFit();
  updateSizer();
}
function initSplit(id, side) {
  const el = $(id);
  el.addEventListener('pointerdown', e => {
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    el.classList.add('drag'); document.body.classList.add('dragging');
    const move = ev => {
      const other = side === 'L' ? (S.ui.rpOpen ? (S.ui.rpw || 300) : 0) : (S.ui.sbHidden ? 0 : (S.ui.sbw || 260));
      const max = window.innerWidth - other - MAIN_MIN;
      if (side === 'L') S.ui.sbw = clamp(ev.clientX, 200, Math.min(460, max));
      else S.ui.rpw = clamp(window.innerWidth - ev.clientX, 240, Math.min(520, max));
      applyPanels();
    };
    const up = () => {
      el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
      el.classList.remove('drag'); document.body.classList.remove('dragging');
      saveUi({ sbw: S.ui.sbw, rpw: S.ui.rpw });
    };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  });
  el.addEventListener('dblclick', () => { if (side === 'L') toggleSidebar(); else toggleRpanel(false); });
}
function toggleSidebar(force) { S.ui.sbHidden = force === undefined ? !S.ui.sbHidden : !force; saveUi({ sbHidden: S.ui.sbHidden }); applyPanels(); renderRibbon(); }
function toggleRpanel(open, tab) {
  S.ui.rpOpen = open === undefined ? !S.ui.rpOpen : open;
  if (tab) S.ui.rpTab = tab;
  saveUi({ rpOpen: S.ui.rpOpen, rpTab: S.ui.rpTab });
  applyPanels();
  showRpTab(S.ui.rpTab || 'outline');
  if (!S.ui.rpOpen) editor.commands.setSearch('', false);
  renderRibbon();
}
function showRpTab(t) {
  S.ui.rpTab = t;
  document.querySelectorAll('.rp-tabs .tab').forEach(b => b.classList.toggle('on', b.dataset.rp === t));
  $('#rpOutline').hidden = t !== 'outline';
  $('#rpFind').hidden = t !== 'find';
  if (t === 'outline') { editor.commands.setSearch('', false); renderOutline(); }
  else runFind(false);
}
let uiSaveTimer = 0, uiPatch = {};
function saveUi(patch) { Object.assign(S.ui, patch); Object.assign(uiPatch, patch); clearTimeout(uiSaveTimer); uiSaveTimer = setTimeout(flushUi, 300); }
async function flushUi() { clearTimeout(uiSaveTimer); const p = uiPatch; uiPatch = {}; if (Object.keys(p).length) await zy.setSettings(p); }

/* ============ 文件清單 ============ */
async function refreshList() {
  const r = await zy.listFolder();
  S.folder = r.folder;
  S.files = r.files || [];
  $('#folderPath').textContent = r.folder;
  $('#folderPath').title = r.folder;
  $('#folderCloud').hidden = !(S.info && S.info.drivePath && r.folder.startsWith(S.info.drivePath));
  if (r.error) toast('讀不到資料夾：' + r.error, 'err');
  renderList();
}
function fmtTime(t) {
  const d = new Date(t), n = new Date();
  if (d.toDateString() === n.toDateString()) return `今天 ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  const y = new Date(n - 864e5);
  if (d.toDateString() === y.toDateString()) return `昨天 ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  return `${d.getFullYear() !== n.getFullYear() ? d.getFullYear() + '/' : ''}${d.getMonth() + 1}/${d.getDate()}`;
}
function fmtSize(n) { return n < 1024 ? n + ' B' : n < 1048576 ? Math.round(n / 1024) + ' KB' : (n / 1048576).toFixed(1) + ' MB'; }
function renderList() {
  const box = $('#fileList');
  let list = S.files.slice();
  const q = S.q.trim().toLowerCase();
  if (S.hits) list = list.filter(f => S.hits.has(f.path));
  else if (q) list = list.filter(f => f.name.toLowerCase().includes(q));
  if (S.ui.sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant', { numeric: true }));
  else list.sort((a, b) => b.mtime - a.mtime);
  $('#sbSort').textContent = (S.ui.sort === 'name' ? '名稱' : '最近修改') + ' ▾';
  $('#sbLabel').textContent = S.hits ? `內容含「${S.q}」的文件` : '資料夾中的文件';
  const cur = S.doc && S.doc.path;
  const outside = cur && !S.files.some(f => f.path === cur);
  const def = S.ui.defaultFile;
  const item = f => {
    const kind = f.ext === '.pdf' ? 'pdf' : f.ext === '.docx' ? 'docx' : 'txt';
    const lab = kind === 'pdf' ? 'PDF' : kind === 'docx' ? 'W' : 'TXT';
    const snip = S.hits && S.hits.get(f.path);
    return `<div class="fi${f.path === cur ? ' on' : ''}" data-p="${esc(f.path)}" title="${esc(f.path)}"><span class="ic ${kind}">${lab}</span><span class="nm"><b>${f.path === def ? '<span class="star">★</span>' : ''}${esc(f.name)}</b>${snip ? `<span class="snip">${esc(snip)}</span>` : `<small>${f.mtime ? fmtTime(f.mtime) + ' · ' : ''}${f.size != null ? fmtSize(f.size) : ''}</small>`}</span><button class="more" title="更多動作（重新命名、副本、刪除…）">${ic('dots', 's')}</button></div>`;
  };
  let h = '';
  if (outside && !S.hits && !q) h += `<div class="sb-bar"><span>目前開啟（不在資料夾內）</span></div>` + item({ path: cur, name: baseOf(cur), ext: extOf(cur) });
  if (outside && !S.hits && !q && list.length) h += `<div class="sb-bar"><span>資料夾中的文件</span></div>`;
  h += list.map(item).join('');
  if (!list.length && !(outside && !q)) h += `<div class="empty">${S.hits || q ? '找不到符合的文件。' : '這個資料夾還沒有文件。按「＋ 新文件」開始寫，或把 Word、PDF 檔拖進來。'}</div>`;
  box.innerHTML = h;
  $('#sbCount').textContent = `共 ${S.files.length} 份文件`;
}
function fileMenu(anchor, p) {
  const isDef = S.ui.defaultFile === p;
  const row = anchor.closest('.fi');
  row && row.classList.add('menu');
  openPop(anchor, pop => menu(pop, [
    { label: '開啟', fn: () => openPath(p) },
    { label: '重新命名', key: 'F2', fn: () => renameInList(p) },
    { label: '建立副本', fn: async () => { const r = await zy.copyFile(p); if (r.ok) { await refreshList(); toast('已建立副本：' + baseOf(r.path)); } else toast('建立副本失敗：' + r.error, 'err'); } },
    { label: isDef ? '取消預設開啟' : '★ 設為預設開啟', fn: () => { saveUi({ defaultFile: isDef ? '' : p }); renderList(); toast(isDef ? '已取消預設開啟' : '以後打開紙研會先開這份文件'); } },
    { label: '在檔案總管中顯示', fn: () => zy.revealFile(p) },
    '-',
    { label: '刪除（移到資源回收筒）…', danger: true, fn: () => confirmPop(anchor, `確定要刪除「${baseOf(p)}」嗎？檔案會移到資源回收筒，可以從那裡還原。`, '刪除', () => deleteFile(p)) },
  ]), { onClose: () => row && row.classList.remove('menu') });
}
async function deleteFile(p) {
  const isCur = S.doc && S.doc.path === p;
  if (isCur) { clearTimeout(S.saveTimer); if (S.saving) await S.savePromise; }
  const r = await zy.trashFile(p);
  if (!r.ok) { toast('刪除失敗：' + r.error, 'err'); return; }
  if (S.ui.defaultFile === p) saveUi({ defaultFile: '' });
  toast('已移到資源回收筒：' + baseOf(p));
  await refreshList();
  if (isCur) { S.dirty = false; await openStartDoc(true); }
}
function renameInList(p) {
  const row = [...document.querySelectorAll('#fileList .fi')].find(r => r.dataset.p === p);
  if (!row) return;
  const nm = row.querySelector('.nm');
  const old = stem(p);
  nm.innerHTML = `<input class="ren" value="${esc(old)}" spellcheck="false">`;
  const inp = nm.querySelector('input');
  inp.focus(); inp.select();
  let done = false;
  const finish = async ok => {
    if (done) return;
    const v = inp.value.trim();
    if (ok && !v) { inp.classList.add('err'); toast('檔名不能空白', 'err'); inp.focus(); return; }
    done = true;
    if (ok && v !== old) await doRename(p, v);
    renderList();
  };
  inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); finish(true); } else if (e.key === 'Escape') { e.preventDefault(); finish(false); } });
  inp.addEventListener('input', () => inp.classList.remove('err'));
  inp.addEventListener('blur', () => setTimeout(() => finish(true), 50));
  inp.addEventListener('mousedown', e => e.stopPropagation());
  inp.addEventListener('click', e => e.stopPropagation());
}
async function doRename(p, base) {
  const isCur = S.doc && S.doc.path === p;
  if (isCur && S.saving) await S.savePromise;
  const r = await zy.renameFile(p, base);
  if (!r.ok) { toast('重新命名失敗：' + r.error, 'err'); return false; }
  if (isCur) { S.doc.path = r.path; S.doc.name = stem(r.path); updateTitle(); }
  if (S.ui.defaultFile === p) saveUi({ defaultFile: r.path });
  if (S.ui.lastFile === p) saveUi({ lastFile: r.path });
  await refreshList();
  return true;
}

/* ============ 開啟、新增、存檔 ============ */
function setStatus(kind, msg) { S.status = kind; S.statusMsg = msg || ''; updateDocBar(); }
function updateTitle() {
  if (!S.doc) return;
  const ext = S.doc.kind === 'pdf' ? '.pdf' : S.doc.kind === 'txt' ? extOf(S.doc.path || '.txt') : '.docx';
  const t = `${S.doc.name}${ext}${S.dirty ? ' •' : ''} — 紙研`;
  document.title = t; zy.setTitle(t);
  updateDocBar();
}
function updateDocBar() {
  if (!S.doc) return;
  const d = S.doc;
  $('#docName').textContent = d.name;
  $('#docExt').textContent = d.kind === 'pdf' ? '.pdf' : d.kind === 'txt' ? extOf(d.path || '.txt') : '.docx';
  const s = S.settings;
  const st = {
    saved: ['', S.savedAt ? `已存檔 ${pad2(new Date(S.savedAt).getHours())}:${pad2(new Date(S.savedAt).getMinutes())}` : '已存檔'],
    saving: ['ing', '儲存中…'], dirty: ['ing', '編輯中'], new: ['ing', '尚未存檔'],
    wait: ['wait', '尚未存檔'], error: ['err', '存檔失敗'], pdf: ['', '唯讀'], open: ['', '已開啟'],
  }[S.status || 'open'] || ['', ''];
  const el = $('#docSt');
  el.className = 'st ' + st[0];
  el.textContent = st[1];
  const tip = { new: '開始輸入後，會自動存到紙研資料夾', dirty: '有變更，稍後自動存檔', wait: '請在上方提示列選擇存檔方式', pdf: 'PDF 閱讀（唯讀，可搜尋、選取文字）' }[S.status] || '';
  $('#docBox').title = (d.path || '尚未存檔') + '\n' + st[1] + (tip ? '：' + tip : '') + (S.statusMsg ? '\n' + S.statusMsg : '');
  $('#stLayout').textContent = d.kind === 'pdf' ? '' : `${s.size} · ${s.orient === 'l' ? '橫式' : '直式'}${s.pageColor ? ' · 頁面色彩' : ''}`;
}
async function leaveCurrent() {
  closePop();
  if (!S.doc) return true;
  if (S.doc.kind === 'pdf') { closePdfView(); return true; }
  clearTimeout(S.saveTimer);
  if (S.dirty) {
    if (S.doc.foreign && !S.doc.decided) {
      const ok = await saveForeignAsCopy(true);
      if (!ok) return false;
    } else {
      const ok = await saveNow();
      if (!ok) { toast('目前的文件存檔失敗，所以先不切換，以免內容遺失。', 'err'); return false; }
    }
  } else if (S.saving) await S.savePromise;
  return true;
}
function setDoc(d, settings) {
  S.doc = d;
  S.settings = { ...defaultSettings(), ...(settings || {}), margins: { ...defaultSettings().margins, ...((settings && settings.margins) || {}) } };
  S.dirty = false; S.editVersion = 0; S.savedAt = 0;
  hideBanner();
  if (d.path) saveUi({ lastFile: d.path });
}
function loadContent(content) {
  showEditorView();
  editor.commands.setContent(content, false, { preserveWhitespace: false });
  resetHistory();
  editor.commands.setSearch(editor.storage && S.ui.rpOpen && S.ui.rpTab === 'find' ? $('#fQ').value : '', $('#fCase').checked);
  applyGeometry();
  desk().scrollTop = 0;
  editor.commands.focus('start');
  convertRemoteImages();
  updateTitle(); renderList(); renderOutlineSoon(); scheduleUI();
}
async function openPath(p, opts = {}) {
  if (!p) return;
  if (S.doc && S.doc.path === p && !opts.force) return;
  if (!(await leaveCurrent())) return;
  const ext = extOf(p);
  if (!['.docx', '.pdf', '.txt', '.md'].includes(ext)) { toast('紙研只能開啟 Word（.docx）、PDF 和文字檔', 'err'); return; }
  busy('開啟中…');
  try {
    const r = await zy.readFile(p);
    if (!r.ok) throw new Error(r.error);
    if (ext === '.pdf') { await showPdf(p, r.data, r.mtime); return; }
    if (ext === '.docx') {
      const d = await readDocx(r.data);
      setDoc({ kind: 'docx', path: p, name: stem(p), mtime: r.mtime, foreign: d.foreign, decided: !d.foreign }, d.settings);
      setStatus('open');
      loadContent(d.kind === 'json' ? d.doc : d.html);
      if (d.foreign) toast('從 Word 開啟：一般文字、標題、清單、表格、圖片都會保留；特殊版面可能和 Word 不同。');
    } else {
      const text = new TextDecoder('utf-8').decode(r.data);
      setDoc({ kind: 'txt', path: p, name: stem(p), mtime: r.mtime, foreign: false, decided: true }, defaultSettings());
      setStatus('open');
      loadContent(textToHtml(text));
      toast('純文字檔：可以編輯，但存檔時不會保留粗體、顏色等格式。要保留格式請「另存新檔」成 Word。');
    }
  } catch (e) {
    toast('無法開啟「' + baseOf(p) + '」：' + (e.message || e), 'err');
    if (!S.doc) await newDoc(true);
  } finally { busy(); }
}
async function newDoc(skipLeave) {
  if (!skipLeave && !(await leaveCurrent())) return;
  const d = new Date();
  const base = `未命名文件 ${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  setDoc({ kind: 'new', path: null, name: base, mtime: 0, foreign: false, decided: true }, defaultSettings());
  setStatus('new');
  loadContent('<p></p>');
}
function markDirty() {
  if (!S.doc || S.doc.kind === 'pdf') return;
  S.editVersion++;
  if (!S.dirty) { S.dirty = true; updateTitle(); }
  if (S.doc.foreign && !S.doc.decided) { setStatus('wait'); showForeignBanner(); return; }
  setStatus('dirty');
  scheduleSave(1200);
}
function scheduleSave(ms) { clearTimeout(S.saveTimer); S.saveTimer = setTimeout(() => saveNow(), ms); }
async function saveNow() {
  const d = S.doc;
  if (!d || d.kind === 'pdf') return true;
  if (d.foreign && !d.decided) return false;
  clearTimeout(S.saveTimer);
  if (S.saving) { S.saveAgain = true; return S.savePromise; }
  if (!S.dirty && d.path) return true;
  S.saving = true;
  setStatus('saving');
  S.savePromise = (async () => {
    const ver = S.editVersion;
    try {
      if (!d.path) {
        d.path = await zy.uniquePath(S.folder, d.name, '.docx');
        d.name = stem(d.path); d.kind = 'docx';
      }
      let bytes;
      if (d.kind === 'txt') bytes = new TextEncoder().encode(editor.getText({ blockSeparator: '\n' }));
      else bytes = await buildDocx(editor.getJSON(), S.settings, { title: d.name, version: VERSION, author: 'ArchieKUO' });
      const r = await zy.writeFile(d.path, bytes);
      if (!r.ok) throw new Error(r.error);
      d.mtime = r.mtime;
      if (S.editVersion === ver) S.dirty = false;
      S.savedAt = Date.now();
      setStatus(S.dirty ? 'dirty' : 'saved');
      updateTitle();
      saveUi({ lastFile: d.path });
      refreshListSoon();
      return true;
    } catch (e) {
      setStatus('error', e.message || String(e));
      toast('存檔失敗：' + (e.message || e), 'err', [{ label: '重試', fn: () => saveNow() }, { label: '另存新檔', fn: () => saveAs() }]);
      return false;
    } finally {
      S.saving = false;
      if (S.saveAgain) { S.saveAgain = false; if (S.dirty) scheduleSave(150); }
    }
  })();
  return S.savePromise;
}
let listTimer = 0;
function refreshListSoon() { clearTimeout(listTimer); listTimer = setTimeout(refreshList, 500); }
async function saveAs() {
  if (!S.doc || S.doc.kind === 'pdf') return;
  const dir = S.doc.path ? dirOf(S.doc.path) : S.folder;
  const out = await zy.saveDialog(joinPath(dir, S.doc.name + (S.doc.kind === 'txt' ? '.txt' : '.docx')), S.doc.kind === 'txt' ? 'txt' : 'docx');
  if (!out) return;
  const kind = /\.(txt|md)$/i.test(out) ? 'txt' : 'docx';
  const path = kind === 'docx' && !/\.docx$/i.test(out) ? out + '.docx' : out;
  S.doc = { ...S.doc, path, name: stem(path), kind, foreign: false, decided: true };
  hideBanner();
  S.dirty = true;
  const ok = await saveNow();
  if (ok) toast('已另存為「' + baseOf(path) + '」', '', [{ label: '在檔案總管中顯示', fn: () => zy.revealFile(path) }]);
}
async function saveForeignAsCopy(silent) {
  const d = S.doc;
  const p = await zy.uniquePath(dirOf(d.path), d.name + '（紙研）', '.docx');
  d.path = p; d.name = stem(p); d.foreign = false; d.decided = true;
  hideBanner();
  S.dirty = true;
  const ok = await saveNow();
  if (ok) toast((silent ? '已自動' : '已') + '另存成「' + baseOf(p) + '」，原本的 Word 檔沒有被改動。');
  return ok;
}
function showForeignBanner() {
  if (S.bannerKind === 'foreign') return;
  showBanner('foreign', '這份 Word 檔不是紙研建立的（或之後在 Word 裡改過）。直接存回原檔，特殊版面可能會和原本不同。', [
    { label: '另存成新檔（建議）', pri: true, fn: () => saveForeignAsCopy(false) },
    { label: '覆蓋原檔', fn: () => { S.doc.decided = true; hideBanner(); setStatus('dirty'); saveNow(); } },
  ]);
}
function showBanner(kind, msg, buttons) {
  const b = $('#banner');
  S.bannerKind = kind;
  b.innerHTML = `<span class="msg" title="${esc(msg)}">${esc(msg)}</span>` + buttons.map((x, i) => `<button data-i="${i}" class="${x.pri ? 'pri' : ''}">${esc(x.label)}</button>`).join('');
  b.onclick = e => { const t = e.target.closest('button'); if (t) buttons[+t.dataset.i].fn(); };
  b.hidden = false;
  requestAnimationFrame(updateSizer);
}
function hideBanner() { S.bannerKind = null; $('#banner').hidden = true; requestAnimationFrame(updateSizer); }

// 檔案在別處被改過（手機、Word、雲端同步）
let extChecking = false;
async function checkExternal() {
  const d = S.doc;
  if (extChecking || !d || !d.path || S.saving || document.hidden) return;
  extChecking = true;
  try {
    const st = await zy.statFile(d.path);
    if (!st) {
      if (S.bannerKind !== 'gone') showBanner('gone', '這份檔案在別處被移動、改名或刪除了。', [{ label: '另存新檔', pri: true, fn: () => saveAs() }, { label: '關閉提示', fn: hideBanner }]);
      return;
    }
    if (d.kind === 'pdf' || !d.mtime || st.mtime <= d.mtime + 1) return;
    if (!S.dirty) {
      const keep = desk().scrollTop;
      d.mtime = st.mtime;
      await openPath(d.path, { force: true });
      desk().scrollTop = keep;
      toast('已載入在其他地方的修改（例如手機、Word 或雲端同步）。');
    } else if (S.bannerKind !== 'conflict') {
      showBanner('conflict', '這份檔案在別處被修改了，和你目前的修改衝突。', [
        { label: '另存我的版本', pri: true, fn: async () => { hideBanner(); await saveAs(); } },
        { label: '用我的版本覆蓋', fn: () => { d.mtime = st.mtime; hideBanner(); saveNow(); } },
        { label: '放棄我的修改，載入新版', fn: () => { S.dirty = false; hideBanner(); openPath(d.path, { force: true }); } },
      ]);
    }
  } finally { extChecking = false; }
}

async function openStartDoc(skipLeave) {
  const exists = p => p && S.files.some(f => f.path === p);
  const p = exists(S.ui.defaultFile) ? S.ui.defaultFile : (S.ui.lastFile && (await zy.statFile(S.ui.lastFile)) ? S.ui.lastFile : null);
  if (p) { if (skipLeave) S.doc = null; await openPath(p); }
  else await newDoc(true);
}

/* ============ PDF 模式 ============ */
function showEditorView() {
  if (!$('#pdfWrap').hidden) { $('#pdfWrap').hidden = true; }
  $('#desk').hidden = false;
  applyRulers();
  $('#tabs').hidden = false;
  if (S.tab === 'pdf') S.tab = 'home';
  renderTabs(); renderRibbon();
}
async function showPdf(p, bytes, mtime) {
  const pdf = await openPdf(bytes);
  setDoc({ kind: 'pdf', path: p, name: stem(p), mtime, foreign: false, decided: true }, defaultSettings());
  setStatus('pdf');
  $('#desk').hidden = true; $('#pdfWrap').hidden = false;
  S.pdf = pdf;
  applyRulers();
  S.tab = 'pdf';
  renderTabs(); renderRibbon();
  const container = $('#pdfView');
  container.querySelector('.pdfViewer').innerHTML = '';
  S.viewer = await createViewer(container, pdf, (n, total) => { $('#stPage').textContent = `第 ${n} 頁／共 ${total} 頁`; const pi = $('#pdfPage'); if (pi && document.activeElement !== pi) pi.value = n; });
  S.viewer.onFindCount(c => { if (!c) return; $('#fCount').textContent = c.total ? `${c.current}／${c.total}` : '找不到'; const pc = $('#pdfFindCount'); if (pc) pc.textContent = c.total ? `${c.current}／${c.total}` : '找不到'; });
  S.viewer.eventBus.on('scalechanging', () => updateZoomUI());
  S.pages = pdf.numPages;
  if ($('#pdfPage')) $('#pdfPage').value = 1;
  $('#stPage').textContent = `第 1 頁／共 ${pdf.numPages} 頁`;
  $('#stWords').textContent = '';
  $('#stKind').textContent = 'PDF（唯讀，可搜尋、選取文字）';
  updateTitle(); renderList();
  if (S.ui.rpOpen && S.ui.rpTab === 'find' && $('#fQ').value) S.viewer.find($('#fQ').value);
}
function closePdfView() {
  if (S.viewer) { S.viewer.destroy(); S.viewer = null; }
  S.pdf = null;
  $('#pdfWrap').hidden = true;
  $('#pdfView .pdfViewer').innerHTML = '';
}
async function convertPdf() {
  if (!S.pdf) return;
  busy('正在把 PDF 轉成文字…');
  try {
    const html = await pdfToHtml(S.pdf, (i, n) => busy(`正在轉換… 第 ${i}／${n} 頁`));
    if (!html) { busy(); toast('這份 PDF 是掃描的圖片，裡面沒有文字可以轉換。', 'err'); return; }
    const src = S.doc.path;
    const out = await zy.uniquePath(dirOf(src), stem(src), '.docx');
    closePdfView();
    setDoc({ kind: 'docx', path: out, name: stem(out), mtime: 0, foreign: false, decided: true }, defaultSettings());
    loadContent(html);
    S.dirty = true;
    await saveNow();
    toast(`已轉成可編輯的「${baseOf(out)}」，原本的 PDF 沒有改動。`);
  } catch (e) {
    toast('轉換失敗：' + (e.message || e), 'err');
  } finally { busy(); }
}

/* ============ 匯出 PDF ============ */
function buildPrintHtml() {
  const pc = S.settings.pageColor;
  const bg = pc ? ` style="background:${pc}"` : '';
  const pageBg = pc ? `<style>@page{background:${pc}}</style>` : '';
  return `<!doctype html><html lang="zh-Hant"${bg}><head><meta charset="utf-8"><title>${esc(S.doc.name)}</title><link rel="stylesheet" href="app://zhiyan/doc.css"><link rel="stylesheet" href="app://zhiyan/print.css">${pageBg}</head><body${bg}><div class="zy-doc" data-page="${pageIsDark() ? 'dark' : 'light'}">${editor.getHTML()}</div></body></html>`;
}
async function exportPdf() {
  if (!S.doc) return;
  if (S.doc.kind === 'pdf') { toast('這份已經是 PDF 了。要編輯請按「轉成可編輯的 Word 文件」。'); return; }
  const dir = S.doc.path ? dirOf(S.doc.path) : S.folder;
  const out = await zy.saveDialog(joinPath(dir, S.doc.name + '.pdf'), 'pdf');
  if (!out) return;
  busy('正在匯出 PDF…');
  try {
    const g = geo(), s = S.settings;
    const font = "font-family:'Microsoft JhengHei','PingFang TC','Noto Sans CJK TC','WenQuanYi Zen Hei',sans-serif;color:" + (pageIsDark() ? '#9aa1ad' : '#888');
    const hdr = s.header ? `<div style="width:100%;font-size:9pt;text-align:center;${font};padding:0 12mm;-webkit-print-color-adjust:exact">${esc(s.header)}</div>` : '<span></span>';
    const ftText = [s.footer ? esc(s.footer) : '', s.pageNumbers ? '第 <span class="pageNumber"></span> 頁／共 <span class="totalPages"></span> 頁' : ''].filter(Boolean).join('　');
    const ftr = ftText ? `<div style="width:100%;font-size:9pt;text-align:center;${font};padding:0 12mm">${ftText}</div>` : '<span></span>';
    const r = await zy.exportPdf({
      html: buildPrintHtml(), outPath: /\.pdf$/i.test(out) ? out : out + '.pdf',
      pageSize: { width: g.W / 96, height: g.H / 96 }, landscape: false,
      margins: { top: g.mt / 96, bottom: g.mb / 96, left: g.ml / 96, right: g.mr / 96 },
      displayHeaderFooter: !!(s.header || s.footer || s.pageNumbers), headerTemplate: hdr, footerTemplate: ftr,
    });
    busy();
    if (!r.ok) throw new Error(r.error);
    toast(`已匯出「${baseOf(r.path)}」（文字 PDF，可搜尋、複製）`, '', [{ label: '開啟', fn: () => openPath(r.path) }, { label: '在檔案總管中顯示', fn: () => zy.revealFile(r.path) }]);
    refreshListSoon();
  } catch (e) {
    busy();
    toast('匯出 PDF 失敗：' + (e.message || e), 'err');
  }
}

/* ============ 圖片 ============ */
function readAsDataUrl(blob) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(blob); }); }
function loadImg(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('圖片讀不出來')); i.src = src; }); }
async function prepImage(blob) {
  let src = await readAsDataUrl(blob);
  const im = await loadImg(src);
  let w = im.naturalWidth, h = im.naturalHeight;
  const MAX = 2400;
  if (w > MAX || blob.size > 4 * 1024 * 1024 || !/^data:image\/(png|jpe?g|gif|bmp)/.test(src)) {
    const k = Math.min(1, MAX / w);
    const c = document.createElement('canvas');
    c.width = Math.round(w * k); c.height = Math.round(h * k);
    const g = c.getContext('2d');
    const photo = /jpe?g/.test(blob.type) || blob.size > 4 * 1024 * 1024;
    if (photo) { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); }
    g.drawImage(im, 0, 0, c.width, c.height);
    src = photo ? c.toDataURL('image/jpeg', 0.9) : c.toDataURL('image/png');
    w = c.width; h = c.height;
  }
  const gg = geo();
  let dw = Math.min(gg.contentW, w / (window.devicePixelRatio || 1));
  if (dw * h / w > gg.contentH * 0.8) dw = gg.contentH * 0.8 * w / h;
  return { src, width: Math.max(24, Math.round(dw)) };
}
async function insertImages(files, pos) {
  const imgs = [...files].filter(f => f.type && f.type.startsWith('image/'));
  if (!imgs.length) return;
  busy('放入圖片…');
  try {
    const nodes = [];
    for (const f of imgs) { const r = await prepImage(f); nodes.push({ type: 'image', attrs: { src: r.src, width: r.width, align: 'center' } }); }
    const c = editor.chain().focus();
    if (pos != null) c.insertContentAt(pos, nodes); else c.insertContent(nodes);
    c.caretAfterNode().run();
  } catch (e) { toast('圖片放不進去：' + (e.message || e), 'err'); }
  finally { busy(); }
}
function onPaste(event) {
  if (!S.doc || S.doc.kind === 'pdf') return true;
  const cd = event.clipboardData;
  if (!cd) return false;
  const files = [...(cd.files || [])].filter(f => f.type.startsWith('image/'));
  const text = cd.getData('text/plain');
  const html = cd.getData('text/html');
  const htmlHasText = html && html.replace(/<img[^>]*>/gi, '').replace(/<[^>]+>/g, '').trim();
  if (files.length && (!text.trim() || !htmlHasText)) { event.preventDefault(); insertImages(files); return true; }
  setTimeout(convertRemoteImages, 60);
  return false;
}
function onEditorDrop(view, event, moved) {
  if (moved) return false;
  const files = [...(event.dataTransfer && event.dataTransfer.files || [])];
  if (!files.length) return false;
  event.preventDefault();
  hideDropHint();
  const docs = files.filter(f => /\.(docx|pdf|txt|md)$/i.test(f.name));
  if (docs.length) { openPath(zy.pathForFile(docs[0])); return true; }
  const at = view.posAtCoords({ left: event.clientX, top: event.clientY });
  insertImages(files, at ? at.pos : null);
  return true;
}
const remoteDone = new Map();
async function convertRemoteImages() {
  const jobs = [];
  editor.state.doc.descendants((n, pos) => { if (n.type.name === 'image' && /^https?:/i.test(n.attrs.src)) jobs.push({ pos, src: n.attrs.src }); });
  for (const j of jobs) {
    let data = remoteDone.get(j.src);
    if (!data) {
      const r = await zy.fetchImage(j.src);
      if (!r) continue;
      data = await readAsDataUrl(new Blob([r.data], { type: r.type }));
      remoteDone.set(j.src, data);
    }
    let at = null;
    editor.state.doc.descendants((n, pos) => { if (at == null && n.type.name === 'image' && n.attrs.src === j.src) at = pos; });
    if (at != null) editor.view.dispatch(editor.state.tr.setNodeMarkup(at, undefined, { ...editor.state.doc.nodeAt(at).attrs, src: data }));
  }
}

/* ============ 字型清單 ============ */
const FONT_ALIAS = { 'Microsoft JhengHei': '微軟正黑體', 'Microsoft JhengHei UI': '微軟正黑體 UI', PMingLiU: '新細明體', MingLiU: '細明體', 'PMingLiU-ExtB': '新細明體-ExtB', 'MingLiU_HKSCS': '細明體_HKSCS', 'DFKai-SB': '標楷體', 'Microsoft YaHei': '微軟雅黑', SimSun: '宋體', SimHei: '黑體', KaiTi: '楷體', FangSong: '仿宋', 'Noto Sans TC': '思源黑體', 'Noto Serif TC': '思源宋體', 'Noto Sans CJK TC': '思源黑體 CJK', 'Noto Serif CJK TC': '思源宋體 CJK' };
const FONT_DEFAULTS = ['Microsoft JhengHei', 'PMingLiU', 'MingLiU', 'DFKai-SB', 'Calibri', 'Arial', 'Times New Roman', 'Cambria', 'Georgia', 'Segoe UI', 'Consolas'];
const fontLabel = f => FONT_ALIAS[f] || f;
async function loadFonts() {
  let fams = [];
  try { if (window.queryLocalFonts) fams = [...new Set((await window.queryLocalFonts()).map(f => f.family))]; } catch { /* 沒有權限 */ }
  const all = [...new Set([...FONT_DEFAULTS.filter(f => !fams.length || fams.includes(f)), ...fams])].filter(f => !f.startsWith('@'));
  const isCjk = f => /[㐀-鿿]/.test(fontLabel(f)) || /JhengHei|MingLiU|Kai|YaHei|SimSun|SimHei|CJK|TC$|SC$|Hei|Song|Ming/i.test(f);
  S.fonts = all.sort((a, b) => (isCjk(b) - isCjk(a)) || fontLabel(a).localeCompare(fontLabel(b), 'zh-Hant'));
}

/* ============ 功能區 ============ */
const TABS = [['home', '常用'], ['insert', '插入'], ['layout', '版面配置'], ['table', '表格'], ['view', '檢視']];
function renderTabs() {
  const tb = $('#tabs');
  if (S.doc && S.doc.kind === 'pdf') { tb.dataset.keys = 'pdf'; tb.innerHTML = `<button class="tab on">PDF 閱讀</button>`; return; }
  const inTable = editor && editor.isActive('table');
  const keys = TABS.filter(([k]) => k !== 'table' || inTable).map(([k]) => k).join(',');
  if (tb.dataset.keys === keys) { tb.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === S.tab)); return; }
  tb.dataset.keys = keys;
  tb.innerHTML = TABS.filter(([k]) => k !== 'table' || inTable).map(([k, n]) => `<button class="tab${k === S.tab ? ' on' : ''}${k === 'table' ? ' ctx' : ''}" data-tab="${k}" role="tab">${n}</button>`).join('');
}
const rb = (a, icon, label, title, extra = '') => `<button class="rb nf" data-a="${a}" title="${esc(title || label || '')}"${extra}>${icon ? ic(icon) : ''}${label ? `<span class="t">${esc(label)}</span>` : ''}</button>`;
let RC = false; // 精簡模式：一排
const rbtFull = (a, icon, label, title) => `<button class="rb tall nf" data-a="${a}" title="${esc(title || label)}">${ic(icon)}<span>${esc(label)}</span></button>`;
const rbm = (m, icon, label, title) => `<button class="rb nf" data-m="${m}" title="${esc(title || label)}">${icon ? ic(icon) : ''}${label ? `<span class="t">${esc(label)}</span>` : ''}${car}</button>`;
const rbmtFull = (m, icon, label, title) => `<button class="rb tall nf" data-m="${m}" title="${esc(title || label)}">${ic(icon)}<span>${esc(label)} ▾</span></button>`;
const grpFull = (cap, rows, big) => `<div class="grp${big ? ' big' : ''}"><div class="rows">${rows.map(r => `<div class="row">${r}</div>`).join('')}</div><div class="cap">${esc(cap)}</div></div>`;
const grpBigFull = (cap, items) => `<div class="grp big"><div class="rows">${items}</div><div class="cap">${esc(cap)}</div></div>`;
const rbt = (a, icon, label, title) => (RC ? rb(a, icon, label, title) : rbtFull(a, icon, label, title));
const rbmt = (m, icon, label, title) => (RC ? rbm(m, icon, label, title) : rbmtFull(m, icon, label, title));
const grp = (cap, rows, big) => (RC ? `<div class="grp" title="${esc(cap)}"><div class="rows"><div class="row">${rows.join('')}</div></div></div>` : grpFull(cap, rows, big).replace('<div class="grp', `<div title="${esc(cap)}" class="grp`));
const grpBig = (cap, items) => (RC ? `<div class="grp" title="${esc(cap)}"><div class="rows"><div class="row">${items}</div></div></div>` : grpBigFull(cap, items).replace('<div class="grp', `<div title="${esc(cap)}" class="grp`));
const STYLE_NAMES = { p: '內文', h1: '標題 1', h2: '標題 2', h3: '標題 3', h4: '標題 4', h5: '標題 5', h6: '標題 6', quote: '引用', code: '程式碼' };
function colorBtn(kind) {
  const isHl = kind === 'hl';
  const col = isHl ? S.lastHl : S.lastColor;
  return `<span class="split-btn"><button class="rb nf" data-a="${isHl ? 'hlApply' : 'colorApply'}" title="${isHl ? '螢光筆' : '文字色彩'}"><span style="display:flex;flex-direction:column;align-items:center;line-height:1">${isHl ? `<span style="font-size:13px;font-weight:700;background:${col};padding:0 3px;border-radius:2px;color:#1c2333">ab</span>` : `<b style="font-size:14px">A</b><span class="swatch-bar" style="background:${col}"></span>`}</span></button><button class="rb nf" data-m="${isHl ? 'hl' : 'color'}" title="選擇${isHl ? '螢光筆' : '文字'}色彩">${car}</button></span>`;
}
function renderRibbon() {
  const r = $('#ribbon');
  if (!editor) return;
  if (S.doc && S.doc.kind === 'pdf') {
    r.innerHTML = grp('頁面', [`${rb('pdfPrev', 'prev', '', '上一頁')}<span class="combo" style="width:110px"><input id="pdfPage" style="width:48px;text-align:right" title="輸入頁碼後按 Enter"><span style="padding:0 6px;color:var(--ink3);white-space:nowrap">/ ${S.pdf ? S.pdf.numPages : ''}</span></span>${rb('pdfNext', 'next', '', '下一頁')}`])
      + grp('縮放', [`${rb('zoomOut', 'zout', '', '縮小')}${rb('zoomIn', 'zin', '', '放大')}${rb('fitWidth', 'fit', '符合寬度')}${rb('fitPage', 'page1', '整頁')}`])
      + grp('搜尋', [`<span class="combo" style="width:200px"><input id="pdfFind" placeholder="搜尋 PDF 內的文字" style="width:100%"></span>${rb('pdfFindPrev', 'prev', '', '上一個')}${rb('pdfFindNext', 'next', '', '下一個')}<span id="pdfFindCount" style="min-width:50px;color:var(--ink2);white-space:nowrap"></span>`])
      + grpBig('編輯', rbt('convertPdf', 'convert', '轉成可編輯的 Word 文件', '把 PDF 的文字取出來，存成新的 .docx（原本的 PDF 不會改動）'));
    return;
  }
  let h = '';
  const fontCombos = `<span class="combo font" data-combo="font"><input data-ci="font" spellcheck="false" title="字型（輸入名稱後按 Enter）"><button class="nf" data-cb="font" title="選擇字型">${car}</button></span><span class="combo size" data-combo="size"><input data-ci="size" spellcheck="false" title="字級（pt，輸入後按 Enter）" style="width:40px;text-align:right"><button class="nf" data-cb="size" title="選擇字級">${car}</button></span>`;
  const biusBtns = `${rb('bold', '', '', '粗體（Ctrl+B）', ' style="font-weight:800;font-size:15px"').replace('</button>', 'B</button>')}${rb('italic', '', '', '斜體（Ctrl+I）', ' style="font-style:italic;font-family:Georgia,serif;font-size:15px"').replace('</button>', 'I</button>')}${rb('underline', '', '', '底線（Ctrl+U）', ' style="text-decoration:underline;font-size:15px"').replace('</button>', 'U</button>')}${rb('strike', '', '', '刪除線（Ctrl+Shift+S）', ' style="text-decoration:line-through;font-size:15px"').replace('</button>', 'S</button>')}`;
  if (S.tab === 'home' && RC) {
    h += grp('字型', [fontCombos + biusBtns + colorBtn('color') + colorBtn('hl') + rb('clearFmt', 'clear', '', '清除格式')]);
    h += grp('段落', [`${rb('ul', 'ul', '', '項目符號')}${rb('ol', 'ol', '', '編號')}${rb('task', 'task', '', '待辦清單')}${rb('outdent', 'outdent', '', '減少縮排')}${rb('indent', 'indent', '', '增加縮排')}${rb('alignLeft', 'al', '', '靠左對齊（Ctrl+L）')}${rb('alignCenter', 'ac', '', '置中（Ctrl+E）')}${rb('alignRight', 'ar', '', '靠右對齊（Ctrl+R）')}${rb('alignJustify', 'aj', '', '左右對齊（Ctrl+J）')}${rbm('lineHeight', 'lh', '', '行距')}`]);
    h += grp('樣式', [`<button class="rb nf" data-m="styles" id="stylePick" title="段落樣式" style="min-width:76px;justify-content:space-between"><span class="t">${esc(STYLE_NAMES[currentStyle()] || '內文')}</span>${car}</button>`]);
    h += grp('編輯', [rb('find', 'find', '', '尋找（Ctrl+F）') + rb('paste', 'paste', '', '貼上（Ctrl+V）')]);
  } else if (S.tab === 'home') {
    h += grpBig('剪貼簿', `<span class="split-btn tallsplit">${rbt('paste', 'paste', '貼上', '貼上（Ctrl+V）')}<button class="rb nf" data-m="pasteMenu" title="貼上選項">${car}</button></span><div style="display:flex;flex-direction:column;gap:3px;justify-content:center">${rb('cut', 'cut', '剪下', '剪下（Ctrl+X）')}${rb('copy', 'copy', '複製', '複製（Ctrl+C）')}</div>`);
    h += grp('字型', [
      `${fontCombos}${rb('grow', 'grow', '', '放大字型（Ctrl+Shift+>）')}${rb('shrink', 'shrink', '', '縮小字型（Ctrl+Shift+<）')}${rb('clearFmt', 'clear', '', '清除格式')}`,
      `${rb('bold', '', '', '粗體（Ctrl+B）', ' style="font-weight:800;font-size:15px"').replace('</button>', 'B</button>')}${rb('italic', '', '', '斜體（Ctrl+I）', ' style="font-style:italic;font-family:Georgia,serif;font-size:15px"').replace('</button>', 'I</button>')}${rb('underline', '', '', '底線（Ctrl+U）', ' style="text-decoration:underline;font-size:15px"').replace('</button>', 'U</button>')}${rb('strike', '', '', '刪除線（Ctrl+Shift+S）', ' style="text-decoration:line-through;font-size:15px"').replace('</button>', 'S</button>')}${rb('sub', 'sub', '', '下標')}${rb('sup', 'sup', '', '上標')}${colorBtn('color')}${colorBtn('hl')}`,
    ]);
    h += grp('段落', [
      `${rb('ul', 'ul', '', '項目符號')}${rb('ol', 'ol', '', '編號')}${rb('task', 'task', '', '待辦清單')}${rb('outdent', 'outdent', '', '減少縮排（Shift+Tab）')}${rb('indent', 'indent', '', '增加縮排（Tab）')}`,
      `${rb('alignLeft', 'al', '', '靠左對齊（Ctrl+L）')}${rb('alignCenter', 'ac', '', '置中（Ctrl+E）')}${rb('alignRight', 'ar', '', '靠右對齊（Ctrl+R）')}${rb('alignJustify', 'aj', '', '左右對齊（Ctrl+J）')}${rbm('lineHeight', 'lh', '', '行距')}`,
    ]);
    const styles = [['p', '內文', '本文', 'font-size:13px'], ['h1', '標題 1', '標題一', 'font-size:16px;font-weight:700'], ['h2', '標題 2', '標題二', 'font-size:14.5px;font-weight:700'], ['h3', '標題 3', '標題三', 'font-size:13.5px;font-weight:700'], ['quote', '引用', '引用', 'font-size:13px;color:var(--ink2);border-left:3px solid var(--gold);padding-left:5px'], ['code', '程式碼', '等寬', 'font-size:12px;font-family:Consolas,monospace']];
    h += grpBig('樣式', `<div class="gal">${styles.slice(0, 4).map(([k, n, s2, st]) => `<button class="nf" data-st="${k}" title="套用「${n}」"><span style="${st}">${n}</span><small>${s2}</small></button>`).join('')}<button class="nf more-st" data-m="styles" title="更多樣式">▾</button></div>`);
    h += grpBig('編輯', `<div style="display:flex;flex-direction:column;gap:3px;justify-content:center">${rb('find', 'find', '尋找', '尋找（Ctrl+F）')}${rb('replace', 'replace', '取代', '取代（Ctrl+H）')}</div>`);
  } else if (S.tab === 'insert') {
    h += grpBig('表格', rbmt('table', 'table', '表格', '插入表格'));
    h += grpBig('圖例', rbt('image', 'image', '圖片', '從電腦插入圖片（也可以直接貼上或拖進來）'));
    h += grpBig('連結', rbt('link', 'link', '連結', '插入連結（Ctrl+K）'));
    h += grp('頁面', [rb('pageBreak', 'pb', '分頁符號', '分頁符號（Ctrl+Enter）'), rb('hr', 'hr', '分隔線', '分隔線')]);
    h += grp('文字', [rbm('date', 'date', '日期時間', '插入日期時間'), rbm('symbol', 'sym', '符號', '插入符號'), rb('signature', 'sign', '手寫簽名', '手寫簽名')]);
  } else if (S.tab === 'layout') {
    h += grpBig('版面設定', rbmt('margins', 'margins', '邊界', '邊界') + rbmt('orient', 'orient', '方向', '紙張方向') + rbmt('size', 'size', '大小', '紙張大小'));
    h += grpBig('頁面背景', rbmt('pageColor', 'fill', '頁面色彩', '頁面色彩（會存進 Word 和 PDF，例如黑底白字）'));
    h += grpBig('頁首頁尾', rbt('header', 'header', '頁首', '編輯頁首') + rbt('footer', 'footer', '頁尾', '編輯頁尾') + rbt('pageNumbers', 'pnum', '頁碼', '顯示／隱藏頁碼'));
    h += grp('段落', [rbm('lineHeight', 'lh', '行距', '行距'), `${rb('outdent', 'outdent', '減少縮排', '減少縮排')}${rb('indent', 'indent', '增加縮排', '增加縮排')}`]);
  } else if (S.tab === 'table') {
    h += grp('列與欄', [`${rb('rowAbove', 'rowA', '上方插入列')}${rb('rowBelow', 'rowB', '下方插入列')}`, `${rb('colLeft', 'colL', '左方插入欄')}${rb('colRight', 'colR', '右方插入欄')}`]);
    h += grp('刪除', [`${rb('delRow', 'delRow', '刪除列')}${rb('delCol', 'delCol', '刪除欄')}`, rb('delTable', 'delTable', '刪除表格…')]);
    h += grp('合併', [rb('merge', 'merge', '合併儲存格'), rb('splitCell', 'splitc', '分割儲存格')]);
    h += grp('樣式', [rb('headerRow', 'hrow', '標題列', '第一列設為標題列'), rbm('cellBg', 'fill', '儲存格底色', '儲存格底色')]);
  } else if (S.tab === 'view') {
    h += grp('縮放', [`${rb('zoomOut', 'zout', '', '縮小（Ctrl+-）')}<span id="vzv" style="min-width:44px;text-align:center;white-space:nowrap">${Math.round(S.z * 100)}%</span>${rb('zoomIn', 'zin', '', '放大（Ctrl+=）')}`, `${rb('zoom100', '', '100%', '實際大小（Ctrl+0）')}${rb('fitWidth', 'fit', '符合寬度')}${rb('fitPage', 'page1', '整頁')}`]);
    h += grp('顯示', [`${rb('tgSide', 'side', '文件清單', '顯示／隱藏左側文件清單（Ctrl+\\）')}${rb('tgOutline', 'outline', '大綱', '顯示／隱藏大綱')}`, `${rb('tgRuler', 'ruler', '尺規', '顯示／隱藏尺規')}${rb('tgFind', 'find', '尋找面板')}`]);
    h += grp('外觀', [rbm('theme', 'theme', '外觀：' + ({ system: '跟隨系統', light: '淺色', dark: '深色' }[S.ui.theme || 'system']), '介面外觀'), rbm('paperView', 'paper', '紙張顯示：' + PAPER_VIEWS[S.ui.paperView || 'auto'], '畫面上紙張的顯示方式（只改顯示，存檔和匯出不變）')]);
    h += grp('功能區', [rbm('ribbonMode', 'side', { full: '完整', compact: '精簡', collapsed: '收起' }[ribbonMode()], '功能區顯示方式（Ctrl+F1 收起／展開）')]);
    h += grpBig('資訊', rbt('stats', 'stats', '字數統計', '字數統計'));
  }
  if (!r.classList.contains('peek')) h += `<button class="rmode nf" data-m="ribbonMode" title="功能區顯示方式：完整／精簡／收起（Ctrl+F1）">${ic('car', 's')}</button>`;
  r.innerHTML = h;
  updateRibbonState();
}

/* ---- 動作 ---- */
const chain = () => editor.chain().focus();
const A = {
  paste: () => { editor.commands.focus(); zy.paste(); },
  pastePlain: () => { editor.commands.focus(); zy.pastePlain(); },
  cut: () => { editor.commands.focus(); document.execCommand('cut'); },
  copy: () => { editor.commands.focus(); document.execCommand('copy'); },
  bold: () => chain().toggleBold().run(), italic: () => chain().toggleItalic().run(), underline: () => chain().toggleUnderline().run(), strike: () => chain().toggleStrike().run(),
  sub: () => chain().toggleSubscript().run(), sup: () => chain().toggleSuperscript().run(),
  clearFmt: () => chain().unsetAllMarks().clearNodes().run(),
  grow: () => stepFont(1), shrink: () => stepFont(-1),
  colorApply: () => chain().setColor(S.lastColor).run(), hlApply: () => chain().toggleHighlight({ color: S.lastHl }).run(),
  ul: () => chain().toggleBulletList().run(), ol: () => chain().toggleOrderedList().run(), task: () => chain().toggleTaskList().run(),
  indent: () => chain().indentMore().run(), outdent: () => chain().indentLess().run(),
  alignLeft: () => imageOr('left', () => chain().setTextAlign('left').run()), alignCenter: () => imageOr('center', () => chain().setTextAlign('center').run()),
  alignRight: () => imageOr('right', () => chain().setTextAlign('right').run()), alignJustify: () => chain().setTextAlign('justify').run(),
  find: () => openFind(false), replace: () => openFind(true), selectAll: () => chain().selectAll().run(),
  image: async () => { const ps = await zy.openDialog('image'); if (!ps.length) return; const files = []; for (const p of ps) { const r = await zy.readFile(p); if (r.ok) files.push(new File([r.data], baseOf(p), { type: 'image/' + (extOf(p).slice(1).replace('jpg', 'jpeg') || 'png') })); } insertImages(files); },
  link: btn => linkPop(btn || $('[data-a="link"]')),
  pageBreak: () => chain().setPageBreak().run(), hr: () => chain().setHorizontalRule().caretAfterNode().run(),
  signature: btn => signaturePop(btn),
  header: btn => hfPop(btn, 'header'), footer: btn => hfPop(btn, 'footer'),
  pageNumbers: () => { S.settings.pageNumbers = !S.settings.pageNumbers; relayout(); markDirty(); updateRibbonState(); },
  rowAbove: () => chain().addRowBefore().run(), rowBelow: () => chain().addRowAfter().run(), colLeft: () => chain().addColumnBefore().run(), colRight: () => chain().addColumnAfter().run(),
  delRow: () => chain().deleteRow().run(), delCol: () => chain().deleteColumn().run(),
  delTable: btn => confirmPop(btn, '確定要刪除整個表格嗎？（可以用 Ctrl+Z 復原）', '刪除表格', () => chain().deleteTable().run()),
  merge: () => { if (!chain().mergeCells().run()) toast('請先用滑鼠拖曳選取兩格以上，再按合併。'); },
  splitCell: () => { if (!chain().splitCell().run()) toast('只能分割合併過的儲存格。'); },
  headerRow: () => chain().toggleHeaderRow().run(),
  zoomIn: () => zoomStep(1), zoomOut: () => zoomStep(-1), zoom100: () => { if (S.pdf) { S.viewer.zoom(1); updateZoomUI(); } else setZoom(1); }, fitWidth: () => fitWidth(), fitPage: () => fitPage(),
  tgSide: () => toggleSidebar(), tgOutline: () => toggleRpanel(!(S.ui.rpOpen && S.ui.rpTab === 'outline'), 'outline'), tgFind: () => toggleRpanel(!(S.ui.rpOpen && S.ui.rpTab === 'find'), 'find'),
  tgRuler: () => { saveUi({ rulerHidden: !S.ui.rulerHidden }); applyRulers(); updateRibbonState(); },

  stats: btn => statsPop(btn),
  pdfPrev: () => { const v = S.viewer.viewer; if (v.currentPageNumber > 1) v.currentPageNumber--; }, pdfNext: () => { const v = S.viewer.viewer; if (v.currentPageNumber < S.pdf.numPages) v.currentPageNumber++; },
  pdfFindNext: () => { const q = $('#pdfFind').value; if (q) S.viewer.find(q, false); }, pdfFindPrev: () => { const q = $('#pdfFind').value; if (q) S.viewer.find(q, true); },
  convertPdf: () => convertPdf(),
};
function imageOr(align, fn) { if (editor.isActive('image')) chain().setImageAlign(align).run(); else fn(); }
const ACTIVE = {
  bold: () => editor.isActive('bold'), italic: () => editor.isActive('italic'), underline: () => editor.isActive('underline'), strike: () => editor.isActive('strike'),
  sub: () => editor.isActive('subscript'), sup: () => editor.isActive('superscript'),
  ul: () => editor.isActive('bulletList'), ol: () => editor.isActive('orderedList'), task: () => editor.isActive('taskList'),
  alignLeft: () => editor.isActive({ textAlign: 'left' }) || (editor.isActive('image') && editor.getAttributes('image').align === 'left'),
  alignCenter: () => editor.isActive({ textAlign: 'center' }) || (editor.isActive('image') && editor.getAttributes('image').align === 'center'),
  alignRight: () => editor.isActive({ textAlign: 'right' }) || (editor.isActive('image') && editor.getAttributes('image').align === 'right'),
  alignJustify: () => editor.isActive({ textAlign: 'justify' }), link: () => editor.isActive('link'), headerRow: () => editor.isActive('tableHeader'),
  pageNumbers: () => S.settings.pageNumbers, tgSide: () => !S.ui.sbHidden, tgOutline: () => S.ui.rpOpen && S.ui.rpTab === 'outline', tgFind: () => S.ui.rpOpen && S.ui.rpTab === 'find',
  tgRuler: () => !S.ui.rulerHidden, header: () => !!S.settings.header, footer: () => !!S.settings.footer,
};
function currentStyle() {
  if (editor.isActive('codeBlock')) return 'code';
  if (editor.isActive('blockquote')) return 'quote';
  for (let i = 1; i <= 6; i++) if (editor.isActive('heading', { level: i })) return 'h' + i;
  return editor.isActive('paragraph') ? 'p' : '';
}
function applyStyle(k) {
  const c = chain();
  if (k === 'p') c.setParagraph().run();
  else if (k === 'quote') { if (editor.isActive('blockquote')) c.lift('blockquote').run(); else c.setParagraph().setBlockquote().run(); }
  else if (k === 'code') c.toggleCodeBlock().run();
  else c.setHeading({ level: +k.slice(1) }).run();
}
function selectionFontPt() {
  const v = editor.getAttributes('textStyle').fontSize;
  if (v) return parseFloat(v);
  try {
    const { node } = editor.view.domAtPos(editor.state.selection.from);
    const el = node.nodeType === 1 ? node : node.parentElement;
    if (el) return Math.round(parseFloat(getComputedStyle(el).fontSize) * 0.75 * 2) / 2;
  } catch { /* ignore */ }
  return 12;
}
function selectionFont() {
  const f = editor.getAttributes('textStyle').fontFamily;
  if (!f) return '預設字型';
  return fontLabel(f.split(',')[0].replace(/["']/g, '').trim());
}
const SIZES = [8, 9, 10, 10.5, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 36, 48, 72];
function stepFont(dir) {
  const cur = selectionFontPt();
  const next = dir > 0 ? SIZES.find(s => s > cur + 0.01) : [...SIZES].reverse().find(s => s < cur - 0.01);
  if (next) chain().setFontSize(next + 'pt').run();
}
let uiRaf = 0;
function scheduleUI() { if (!uiRaf) uiRaf = requestAnimationFrame(() => { uiRaf = 0; updateRibbonState(); updateStatus(); renderOutlineSoon(); }); }
function updateRibbonState() {
  if (!editor || !S.doc || S.doc.kind === 'pdf') return;
  const inTable = editor.isActive('table');
  const hasTableTab = !!document.querySelector('#tabs [data-tab="table"]');
  if (inTable !== hasTableTab) {
    if (!inTable && S.tab === 'table') { S.tab = S.prevTab === 'table' ? 'home' : S.prevTab; renderTabs(); renderRibbon(); return; }
    renderTabs();
  }
  document.querySelectorAll('#ribbon [data-a]').forEach(b => { const f = ACTIVE[b.dataset.a]; if (f) b.classList.toggle('on', !!f()); });
  const st = currentStyle();
  document.querySelectorAll('#ribbon [data-st]').forEach(b => b.classList.toggle('on', b.dataset.st === st));
  const fi = document.querySelector('[data-ci="font"]'), si = document.querySelector('[data-ci="size"]');
  if (fi && document.activeElement !== fi) { fi.value = selectionFont(); fi.classList.remove('err'); }
  if (si && document.activeElement !== si) { si.value = String(selectionFontPt()); si.classList.remove('err'); }
  const tt = document.querySelector('#ribbon .tall[data-m="table"]');
  const tableBtns = ['rowAbove', 'rowBelow', 'colLeft', 'colRight', 'delRow', 'delCol', 'delTable', 'merge', 'splitCell', 'headerRow'];
  tableBtns.forEach(a => { const b = document.querySelector(`#ribbon [data-a="${a}"]`); if (b) b.disabled = !inTable; });
  void tt;
  const vz = $('#vzv'); if (vz) vz.textContent = Math.round(S.z * 100) + '%';
  const sp = $('#stylePick .t'); if (sp) sp.textContent = STYLE_NAMES[st] || '內文';
  $('#btnUndo').disabled = !editor.can().undo();
  $('#btnRedo').disabled = !editor.can().redo();
}
function countWords() {
  const t = editor.state.doc.textBetween(0, editor.state.doc.content.size, '\n', ' ');
  const cjk = (t.match(/[㐀-鿿豈-﫿぀-ヿ가-힯]/g) || []).length;
  const en = (t.replace(/[㐀-鿿豈-﫿぀-ヿ가-힯]/g, ' ').match(/[A-Za-z0-9]+(?:['’.\-][A-Za-z0-9]+)*/g) || []).length;
  let paras = 0; editor.state.doc.descendants(n => { if (n.isTextblock && n.textContent.trim()) paras++; return true; });
  return { total: cjk + en, cjk, en, chars: t.replace(/\s/g, '').length, charsAll: t.length, paras };
}
function currentPage() {
  try {
    const c = editor.view.coordsAtPos(editor.state.selection.head);
    const top = (c.top - $('#stage').getBoundingClientRect().top) / S.z;
    return clamp(Math.floor(top / (geo().H + geo().gap)) + 1, 1, S.pages);
  } catch { return 1; }
}
let statusWordsAt = 0;
function updateStatus() {
  if (!S.doc || S.doc.kind === 'pdf') { updateZoomUI(); return; }
  $('#stPage').textContent = `第 ${currentPage()} 頁／共 ${S.pages} 頁`;
  const now = Date.now();
  if (now - statusWordsAt > 400) { statusWordsAt = now; $('#stWords').textContent = `字數 ${countWords().total.toLocaleString()}`; }
  $('#stKind').textContent = S.doc.kind === 'txt' ? '純文字檔' : 'Word 文件（.docx）';
  updateDocBar();
  updateZoomUI();
}

/* ---- 下拉選單內容 ---- */
const TEXT_COLORS = ['#000000', '#404040', '#7f7f7f', '#bfbfbf', '#ffffff', '#c0392b', '#e67e22', '#f1c40f',
  '#1c2333', '#2f4a7a', '#2c7a4b', '#16808f', '#6c3fa0', '#b8892b', '#8b4513', '#d35400',
  '#e74c3c', '#ff6b81', '#27ae60', '#2980b9', '#8e44ad', '#f39c12', '#7f8c8d', '#34495e'];
const HL_COLORS = ['#fff0a8', '#ffe066', '#c7f0d0', '#b5f5ec', '#cfe6ff', '#f6cfe6', '#ffd6a5', '#e2e2e2'];
const CELL_COLORS = ['#f1f3f7', '#fdf2d0', '#e3f2e8', '#dbeafe', '#fde2e1', '#ede4f7', '#fff7e6', '#e8f4f8', '#ffffff', '#d9dde5', '#ffe58a', '#b5e3c3'];
function palette(pop, colors, onPick, extra) {
  const wrap = document.createElement('div');
  wrap.style.padding = '4px';
  if (extra) menu(wrap, extra);
  const g = document.createElement('div');
  g.className = 'pal';
  colors.forEach(c => { const b = document.createElement('button'); b.style.background = c; b.title = c; b.onmousedown = e => e.preventDefault(); b.onclick = () => { closePop(); onPick(c); }; g.appendChild(b); });
  wrap.appendChild(g);
  pop.appendChild(wrap);
}
const MENUS = {
  color: btn => openPop(btn, pop => palette(pop, TEXT_COLORS, c => { S.lastColor = c; chain().setColor(c).run(); renderRibbon(); }, [
    { label: '自動（黑色）', fn: () => chain().unsetColor().run() },
    { label: '其他色彩…', keep: true, fn: () => customColor(c => { S.lastColor = c; chain().setColor(c).run(); renderRibbon(); }) }, '-'])),
  hl: btn => openPop(btn, pop => palette(pop, HL_COLORS, c => { S.lastHl = c; chain().setHighlight({ color: c }).run(); renderRibbon(); }, [{ label: '無螢光筆', fn: () => chain().unsetHighlight().run() }, '-'])),
  cellBg: btn => openPop(btn, pop => palette(pop, CELL_COLORS, c => chain().setCellAttribute('background', c).run(), [{ label: '無底色', fn: () => chain().setCellAttribute('background', null).run() }, '-'])),
  lineHeight: btn => {
    const cur = (editor.getAttributes('paragraph').lineHeight || editor.getAttributes('heading').lineHeight || '');
    openPop(btn, pop => menu(pop, [['1.0', '1.0'], ['1.15', '1.15'], ['1.5', '1.5'], ['', '1.6（預設）'], ['2.0', '2.0'], ['2.5', '2.5'], ['3.0', '3.0']].map(([v, l]) => ({ label: l, on: String(cur) === v, fn: () => chain().setLineHeight(v || null).run() }))));
  },
  table: btn => tablePicker(btn),
  date: btn => {
    const d = new Date(), wk = '日一二三四五六'[d.getDay()];
    const h12 = d.getHours() % 12 || 12, ap = d.getHours() < 12 ? '上午' : '下午';
    const opts = [`${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`, `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 星期${wk}`, `${d.getFullYear()}/${pad2(d.getMonth() + 1)}/${pad2(d.getDate())}`, `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`, `民國 ${d.getFullYear() - 1911} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`, `${ap} ${h12}:${pad2(d.getMinutes())}`, `${d.getFullYear()}/${pad2(d.getMonth() + 1)}/${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`];
    openPop(btn, pop => menu(pop, opts.map(o => ({ label: o, fn: () => chain().insertContent(o).run() }))));
  },
  symbol: btn => {
    const syms = '※○●◎◇◆□■△▲▽▼☆★☐☑☒✓✗→←↑↓⇒⇔∞±×÷≠≦≧≒√∑°℃%‰€£¥©®™§¶…—「」『』【】〈〉《》（）、。，；：？！'.split('');
    openPop(btn, pop => { const g = document.createElement('div'); g.className = 'sym'; syms.forEach(s => { const b = document.createElement('button'); b.textContent = s; b.onmousedown = e => e.preventDefault(); b.onclick = () => chain().insertContent(s).run(); g.appendChild(b); }); pop.appendChild(g); });
  },
  margins: btn => {
    const m = S.settings.margins;
    const items = Object.entries(MARGIN_PRESETS).map(([k, p]) => {
      const on = [['top', p.top], ['bottom', p.bottom], ['left', p.left], ['right', p.right]].every(([s2, v]) => Math.abs(m[s2] - cmToPx(v)) <= 1);
      return { label: `${p.label}　上下 ${p.top}、左右 ${p.left} 公分`, on, fn: () => { S.settings.margins = { top: cmToPx(p.top), bottom: cmToPx(p.bottom), left: cmToPx(p.left), right: cmToPx(p.right) }; applyGeometry(); markDirty(); } };
    });
    openPop(btn, pop => menu(pop, [...items, '-', { label: '自訂邊界…', keep: true, fn: () => marginForm(btn) }]));
  },
  orient: btn => openPop(btn, pop => menu(pop, [['p', '直向'], ['l', '橫向']].map(([v, l]) => ({ label: l, on: S.settings.orient === v, fn: () => { S.settings.orient = v; applyGeometry(); markDirty(); } })))),
  size: btn => openPop(btn, pop => menu(pop, Object.keys(PAGE_SIZES).map(k => ({ label: PAGE_LABELS[k], on: S.settings.size === k, fn: () => { S.settings.size = k; applyGeometry(); markDirty(); } })))),
  styles: btn => { const cur = currentStyle(); openPop(btn, pop => menu(pop, [['p', '內文'], ['h1', '標題 1'], ['h2', '標題 2'], ['h3', '標題 3'], ['h4', '標題 4'], ['h5', '標題 5'], ['h6', '標題 6'], ['quote', '引用'], ['code', '程式碼']].map(([k, n]) => ({ label: n, on: cur === k, fn: () => applyStyle(k) })))); },
  pageColor: btn => {
    const cur = S.settings.pageColor || null;
    const opts = [[null, '白色（預設）', '#ffffff'], ['#000000', '黑色（黑底白字）', '#000000'], ['#1f2228', '深灰', '#1f2228'], ['#12213a', '深藍', '#12213a'], ['#f5efdf', '米色（護眼）', '#f5efdf'], ['#e9f4ea', '淺綠', '#e9f4ea'], ['#e8f1fb', '淺藍', '#e8f1fb']];
    openPop(btn, pop => {
      const m = menu(pop, [...opts.map(([v, l]) => ({ label: l, on: (cur || null) === v, fn: () => setPageColor(v) })), '-', { label: '其他色彩…', keep: true, fn: () => customColor(c => setPageColor(c), cur || '#ffffff') }]);
      m.querySelectorAll('button').forEach((b, i) => { if (opts[i]) b.insertAdjacentHTML('afterbegin', `<span style="width:16px;height:16px;border-radius:4px;border:1px solid var(--line);background:${opts[i][2]};flex:none"></span>`); });
    });
  },
  paperView: btn => openPop(btn, pop => menu(pop, Object.entries(PAPER_VIEWS).map(([k, l]) => ({ label: l, on: (S.ui.paperView || 'auto') === k, fn: () => { saveUi({ paperView: k }); applyPaperView(); renderRibbon(); } })))),
  ribbonMode: btn => openPop(btn, pop => menu(pop, [['full', '完整（兩排）'], ['compact', '精簡（一排）'], ['collapsed', '收起（只留頁籤）']].map(([k, l]) => ({ label: l, on: ribbonMode() === k, key: k === 'collapsed' ? 'Ctrl+F1' : '', fn: () => setRibbonMode(k) }))), { alignRight: true }),
  pasteMenu: btn => openPop(btn, pop => menu(pop, [{ label: '貼上', key: 'Ctrl+V', fn: A.paste }, { label: '貼上純文字', key: 'Ctrl+Shift+V', fn: A.pastePlain }, '-', { label: '全選', key: 'Ctrl+A', fn: A.selectAll }])),
  theme: btn => openPop(btn, pop => menu(pop, [['system', '跟隨系統'], ['light', '淺色'], ['dark', '深色']].map(([v, l]) => ({ label: l, on: (S.ui.theme || 'system') === v, fn: async () => { saveUi({ theme: v }); setDark(await zy.setTheme(v)); renderRibbon(); } })))),
  font: btn => {
    const cur = selectionFont();
    openPop(btn, pop => {
      menu(pop, [{ label: '預設字型（Calibri／微軟正黑體）', on: cur === '預設字型', fn: () => chain().unsetFontFamily().run() }, '-',
        ...S.fonts.map(f => ({ label: fontLabel(f), style: `font-family:"${f.replace(/"/g, '')}"`, on: fontLabel(f) === cur, fn: () => chain().setFontFamily(`"${f.replace(/"/g, '')}"`).run() }))]);
      const on = pop.querySelector('button.on'); if (on) on.scrollIntoView({ block: 'center' });
    }, { focus: false });
  },
  size_: btn => {
    const cur = selectionFontPt();
    openPop(btn, pop => menu(pop, SIZES.map(s => ({ label: String(s), on: Math.abs(s - cur) < 0.01, fn: () => chain().setFontSize(s + 'pt').run() }))), { focus: false });
  },
  zoomMenu: btn => openPop(btn, pop => menu(pop, [...[0.5, 0.75, 1, 1.25, 1.5, 2].map(z => ({ label: Math.round(z * 100) + '%', on: Math.abs(curZoom() - z) < 0.01, fn: () => (S.pdf ? (S.viewer.zoom(z), updateZoomUI()) : setZoom(z)) })), '-', { label: '符合寬度', fn: fitWidth }, { label: '整頁', fn: fitPage }]), { above: true, alignRight: true }),
};
function customColor(fn, initial) {
  closePop();
  const inp = document.createElement('input');
  inp.type = 'color'; inp.value = initial || S.lastColor;
  inp.style.position = 'fixed'; inp.style.left = '-100px';
  document.body.appendChild(inp);
  inp.addEventListener('change', () => { fn(inp.value); inp.remove(); });
  inp.addEventListener('blur', () => setTimeout(() => inp.remove(), 300));
  inp.click();
}
function tablePicker(btn) {
  openPop(btn, pop => {
    const R = 8, C = 10;
    pop.innerHTML = `<div class="grid-pick" style="grid-template-columns:repeat(${C},18px)">${Array.from({ length: R * C }, (_, i) => `<span data-r="${Math.floor(i / C) + 1}" data-c="${i % C + 1}"></span>`).join('')}</div><div class="gp-label">移動滑鼠選擇大小</div>`;
    const cells = [...pop.querySelectorAll('span[data-r]')], lab = pop.querySelector('.gp-label');
    pop.onmousemove = e => { const s = e.target.closest('span[data-r]'); if (!s) return; const r = +s.dataset.r, c = +s.dataset.c; cells.forEach(x => x.classList.toggle('on', +x.dataset.r <= r && +x.dataset.c <= c)); lab.textContent = `${c} 欄 × ${r} 列表格`; };
    pop.onmousedown = e => e.preventDefault();
    pop.onclick = e => { const s = e.target.closest('span[data-r]'); if (!s) return; closePop(); chain().insertTable({ rows: +s.dataset.r, cols: +s.dataset.c, withHeaderRow: true }).run(); };
  });
}
function formPop(anchor, html, onOk) {
  openPop(anchor, pop => {
    pop.innerHTML = `<div class="form">${html}<div class="err-msg"></div><div class="btnrow" style="justify-content:flex-end;margin:4px 0 0"><button data-x="no">取消</button><button data-x="ok" class="pri">確定</button></div></div>`;
    const err = pop.querySelector('.err-msg');
    const ok = () => { const msg = onOk(pop); if (msg) { err.textContent = msg; } else closePop(); };
    pop.querySelectorAll('input').forEach(i => {
      i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ok(); } else if (e.key === 'Escape') { e.preventDefault(); closePop(); editor.commands.focus(); } });
      i.addEventListener('input', () => { i.classList.remove('err'); err.textContent = ''; });
      i.addEventListener('wheel', e => e.preventDefault(), { passive: false });
    });
    pop.querySelector('[data-x="ok"]').onclick = ok;
    pop.querySelector('[data-x="no"]').onclick = () => { closePop(); editor.commands.focus(); };
  });
}
function marginForm(btn) {
  const m = S.settings.margins;
  const f = (id, l, v) => `<div class="field num"><label for="${id}">${l}（公分）</label><input id="${id}" value="${pxToCm(v)}"></div>`;
  formPop(btn, `<div class="two">${f('mT', '上', m.top)}${f('mB', '下', m.bottom)}${f('mL', '左', m.left)}${f('mR', '右', m.right)}</div>`, pop => {
    const vals = {};
    for (const [id, k] of [['mT', 'top'], ['mB', 'bottom'], ['mL', 'left'], ['mR', 'right']]) {
      const i = pop.querySelector('#' + id); const v = parseFloat(i.value);
      if (!Number.isFinite(v) || v < 0 || v > 10) { i.classList.add('err'); return '邊界要在 0 到 10 公分之間'; }
      vals[k] = cmToPx(v);
    }
    const g = geo();
    if (g.W - vals.left - vals.right < cmToPx(3)) return '左右邊界太大，文字區至少要 3 公分寬';
    if (g.H - vals.top - vals.bottom < cmToPx(3)) return '上下邊界太大，文字區至少要 3 公分高';
    S.settings.margins = vals; applyGeometry(); markDirty(); return null;
  });
}
function hfPop(btn, kind) {
  const n = kind === 'header' ? '頁首' : '頁尾';
  formPop(btn, `<div class="field"><label for="hfI">${n}文字（每一頁都會顯示，留空就不顯示）</label><input id="hfI" maxlength="120" value="${esc(S.settings[kind] || '')}"></div>`, pop => {
    S.settings[kind] = pop.querySelector('#hfI').value.trim(); relayout(); markDirty(); updateRibbonState(); return null;
  });
}
function linkPop(btn) {
  const cur = editor.getAttributes('link').href || '';
  const empty = editor.state.selection.empty && !cur;
  openPop(btn, pop => {
    pop.innerHTML = `<div class="form">${empty ? '<div class="field"><label for="lT">顯示文字</label><input id="lT"></div>' : ''}<div class="field"><label for="lU">網址</label><input id="lU" placeholder="https://" value="${esc(cur)}"></div><div class="err-msg"></div><div class="btnrow" style="justify-content:flex-end;margin:4px 0 0">${cur ? '<button data-x="rm">移除連結</button>' : ''}<button data-x="no">取消</button><button data-x="ok" class="pri">確定</button></div></div>`;
    const u = pop.querySelector('#lU'), t = pop.querySelector('#lT'), err = pop.querySelector('.err-msg');
    const ok = () => {
      let v = u.value.trim();
      if (v && !/^[a-z][a-z0-9+.-]*:/i.test(v)) v = (v.includes('@') && !v.includes('/') ? 'mailto:' : 'https://') + v;
      if (!/^(https?:\/\/[^\s]+|mailto:[^\s]+)$/i.test(v)) { u.classList.add('err'); err.textContent = '請輸入完整網址，例如 https://example.com'; return; }
      closePop();
      if (empty) { const text = (t && t.value.trim()) || v; chain().insertContent([{ type: 'text', text, marks: [{ type: 'link', attrs: { href: v } }] }, { type: 'text', text: ' ' }]).unsetMark('link').run(); }
      else chain().extendMarkRange('link').setLink({ href: v }).run();
    };
    pop.querySelectorAll('input').forEach(i => { i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (i === t) u.focus(); else ok(); } else if (e.key === 'Escape') { closePop(); editor.commands.focus(); } }); i.addEventListener('input', () => { i.classList.remove('err'); err.textContent = ''; }); });
    pop.querySelector('[data-x="ok"]').onclick = ok;
    pop.querySelector('[data-x="no"]').onclick = () => { closePop(); editor.commands.focus(); };
    const rm = pop.querySelector('[data-x="rm"]'); if (rm) rm.onclick = () => { closePop(); chain().extendMarkRange('link').unsetLink().run(); };
  });
}
function signaturePop(btn) {
  openPop(btn, pop => {
    pop.innerHTML = '<div class="form"><div class="field"><label>在下面用滑鼠或觸控筆簽名</label></div><canvas class="sigpad" width="840" height="340"></canvas><div class="btnrow" style="justify-content:flex-end;margin:0"><button data-x="clr">清除</button><button data-x="no">取消</button><button data-x="ok" class="pri">插入</button></div></div>';
    const cv = pop.querySelector('canvas'), g = cv.getContext('2d');
    g.lineWidth = 5; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#14181f';
    let drawing = false, inked = false, lx = 0, ly = 0;
    const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
    cv.onpointerdown = e => { drawing = true; cv.setPointerCapture(e.pointerId); [lx, ly] = pos(e); g.beginPath(); g.arc(lx, ly, 2.4, 0, 7); g.fillStyle = '#14181f'; g.fill(); inked = true; };
    cv.onpointermove = e => { if (!drawing) return; const [x, y] = pos(e); g.beginPath(); g.moveTo(lx, ly); g.lineTo(x, y); g.stroke(); lx = x; ly = y; };
    cv.onpointerup = cv.onpointercancel = () => { drawing = false; };
    pop.querySelector('[data-x="clr"]').onclick = () => { g.clearRect(0, 0, cv.width, cv.height); inked = false; };
    pop.querySelector('[data-x="no"]').onclick = closePop;
    pop.querySelector('[data-x="ok"]').onclick = () => {
      if (!inked) { toast('還沒有簽名'); return; }
      const d = g.getImageData(0, 0, cv.width, cv.height).data;
      let x0 = cv.width, y0 = cv.height, x1 = 0, y1 = 0;
      for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      const p = 10; x0 = Math.max(0, x0 - p); y0 = Math.max(0, y0 - p); x1 = Math.min(cv.width, x1 + p); y1 = Math.min(cv.height, y1 + p);
      const o = document.createElement('canvas'); o.width = x1 - x0; o.height = y1 - y0;
      o.getContext('2d').drawImage(cv, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
      closePop();
      chain().insertContent({ type: 'image', attrs: { src: o.toDataURL('image/png'), width: Math.min(220, Math.round(o.width / 2)), align: 'left' } }).caretAfterNode().run();
    };
  });
}
function statsPop(btn) {
  const w = countWords();
  openPop(btn, pop => { pop.innerHTML = `<div class="stats"><div><span>字數</span><span>${w.total.toLocaleString()}</span></div><div><span>　中文字</span><span>${w.cjk.toLocaleString()}</span></div><div><span>　英文單字</span><span>${w.en.toLocaleString()}</span></div><div><span>字元（不含空白）</span><span>${w.chars.toLocaleString()}</span></div><div><span>字元（含空白）</span><span>${w.charsAll.toLocaleString()}</span></div><div><span>段落</span><span>${w.paras.toLocaleString()}</span></div><div><span>頁數</span><span>${S.pages}</span></div></div>`; });
}

/* ---- 字型、字級輸入框（像 Excel：點一下開始輸入，Enter 套用，↓ 或箭頭才打開清單） ---- */
function bindCombos() {
  const ribbon = $('#ribbon');
  // 像 Excel：點一下就選取整格內容，直接打字就取代
  ribbon.addEventListener('mousedown', e => { const i = e.target.closest('[data-ci],#pdfPage'); if (i && document.activeElement !== i) { e.preventDefault(); i.focus(); i.select(); } });
  ribbon.addEventListener('focusin', e => { const i = e.target.closest('[data-ci]'); if (i) i.select(); });
  ribbon.addEventListener('keydown', e => {
    const i = e.target.closest('[data-ci]');
    if (i) {
      if (e.key === 'Enter') { e.preventDefault(); applyCombo(i); }
      else if (e.key === 'Escape') { e.preventDefault(); updateRibbonState(); editor.commands.focus(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); (i.dataset.ci === 'font' ? MENUS.font : MENUS.size_)(i.parentElement); }
      else if (e.key === 'ArrowUp') e.preventDefault();
      return;
    }
    const p = e.target.closest('#pdfPage');
    if (p && e.key === 'Enter') { e.preventDefault(); const n = parseInt(p.value, 10); if (S.pdf && n >= 1 && n <= S.pdf.numPages) S.viewer.goto(n); else p.classList.add('err'); }
    const f = e.target.closest('#pdfFind');
    if (f && e.key === 'Enter') { e.preventDefault(); if (f.value) S.viewer.find(f.value, e.shiftKey); }
  });
  ribbon.addEventListener('input', e => { if (e.target.matches('[data-ci],#pdfPage')) e.target.classList.remove('err'); });
  ribbon.addEventListener('wheel', e => {
    if (e.target.closest('input')) { e.preventDefault(); return; }
    if (ribbon.scrollWidth > ribbon.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); ribbon.scrollLeft += e.deltaY; }
  }, { passive: false });
}
function applyCombo(i) {
  const v = i.value.trim();
  if (i.dataset.ci === 'size') {
    const n = parseFloat(v);
    if (!Number.isFinite(n) || n < 1 || n > 400) { i.classList.add('err'); toast('字級要在 1 到 400 之間', 'err'); return; }
    chain().setFontSize((Math.round(n * 2) / 2) + 'pt').run();
  } else {
    if (!v || v === '預設字型') { chain().unsetFontFamily().run(); return; }
    const hit = S.fonts.find(f => fontLabel(f) === v || f.toLowerCase() === v.toLowerCase()) || v;
    chain().setFontFamily(`"${hit.replace(/"/g, '')}"`).run();
  }
}

/* ============ 尋找與取代 ============ */
function openFind(replace) {
  if (!S.ui.rpOpen || S.ui.rpTab !== 'find') toggleRpanel(true, 'find');
  const sel = editor && !S.pdf ? editor.state.doc.textBetween(editor.state.selection.from, editor.state.selection.to, ' ') : '';
  if (sel && sel.length < 80 && !sel.includes('\n')) $('#fQ').value = sel;
  setTimeout(() => { const i = replace ? $('#fR') : $('#fQ'); i.focus(); i.select(); runFind(false); }, 30);
}
function runFind(jump) {
  const q = $('#fQ').value;
  if (S.pdf) { if (q) S.viewer.find(q, false); else $('#fCount').textContent = '輸入文字開始尋找'; return; }
  editor.commands.setSearch(q, $('#fCase').checked);
  if (jump && q) editor.commands.findFirst();
}
function updateFindCount(s) {
  if (S.pdf) return;
  const el = $('#fCount');
  if (!s.term) el.textContent = '輸入文字開始尋找';
  else el.textContent = s.results.length ? `第 ${s.index + 1} 個，共 ${s.results.length} 個` : '找不到';
  $('#fQ').classList.toggle('err', !!s.term && !s.results.length);
}
function bindFind() {
  let t = 0;
  $('#fQ').addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => runFind(true), 150); });
  $('#fCase').addEventListener('change', () => runFind(true));
  const next = prev => { if (S.pdf) { const q = $('#fQ').value; if (q) S.viewer.find(q, prev); return; } (prev ? editor.commands.findPrev() : editor.commands.findNext()); };
  $('#fQ').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); next(e.shiftKey); } else if (e.key === 'Escape') { e.preventDefault(); toggleRpanel(false); editor.commands.focus(); } });
  $('#fR').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#fRep').click(); } else if (e.key === 'Escape') { e.preventDefault(); toggleRpanel(false); editor.commands.focus(); } });
  $('#fNext').onclick = () => next(false);
  $('#fPrev').onclick = () => next(true);
  $('#fRep').onclick = () => { if (S.pdf) { toast('PDF 是唯讀的，請先轉成可編輯的 Word 文件。'); return; } if (editor.commands.replaceCurrent($('#fR').value)) editor.commands.findNext(); };
  $('#fAll').onclick = () => {
    if (S.pdf) { toast('PDF 是唯讀的，請先轉成可編輯的 Word 文件。'); return; }
    const n = searchKey.getState(editor.state).results.length;
    if (!n) return;
    editor.commands.replaceAll($('#fR').value);
    toast(`已取代 ${n} 處（可以用 Ctrl+Z 復原）`);
  };
  document.querySelectorAll('.rp-tabs [data-rp]').forEach(b => b.onclick = () => { saveUi({ rpTab: b.dataset.rp }); showRpTab(b.dataset.rp); renderRibbon(); });
  $('#rpClose').onclick = () => toggleRpanel(false);
}

/* ============ 大綱 ============ */
let outlineTimer = 0;
function renderOutlineSoon() { clearTimeout(outlineTimer); outlineTimer = setTimeout(renderOutline, 300); }
function renderOutline() {
  if (!S.ui.rpOpen || S.ui.rpTab !== 'outline') return;
  const box = $('#outline');
  if (S.pdf) { box.innerHTML = '<p class="muted">PDF 閱讀模式沒有大綱。轉成可編輯的 Word 文件後，標題會出現在這裡。</p>'; return; }
  const hs = [];
  editor.state.doc.descendants((n, pos) => { if (n.type.name === 'heading') { hs.push({ level: n.attrs.level, text: n.textContent.trim() || '（空白標題）', pos }); return false; } return true; });
  box.innerHTML = hs.length ? hs.map(x => `<a class="l${x.level}" data-pos="${x.pos}" title="${esc(x.text)}">${esc(x.text)}</a>`).join('') : '<p class="muted">文件裡還沒有標題。把段落套用「標題 1／2／3」樣式，就會出現在這裡，點一下可以跳過去。</p>';
}

/* ============ 外觀 ============ */
function setDark(dark) {
  S.dark = !!dark;
  document.documentElement.dataset.theme = S.dark ? 'dark' : 'light';
  applyPaperView();
  requestAnimationFrame(() => zy.setOverlay && zy.setOverlay({ color: cssVar('--panel'), symbolColor: cssVar('--ink') }));
}
const PAPER_VIEWS = { auto: '跟隨外觀', dark: '黑底白字', light: '白底黑字' };
// 畫面上要不要把紙張反相（只改顯示）
function invertPaper() {
  const pv = S.ui.paperView || (S.ui.darkPaper === false ? 'light' : 'auto');
  const pd = pageIsDark();
  if (pv === 'dark') return !pd;
  if (pv === 'light') return pd;
  return !!S.dark && !pd;
}
function screenShowsDark() { return pageIsDark() !== invertPaper(); }
function applyPaperView() {
  document.body.classList.toggle('invert-paper', invertPaper());
  const b = $('#btnPaper');
  if (b) { const d = screenShowsDark(); b.classList.toggle('on', d); b.title = d ? '目前畫面是黑底白字，點一下改成白底黑字（只改顯示）' : '點一下把畫面改成黑底白字（只改顯示，存檔和匯出不變）'; }
  drawRuler();
}
function applyDarkPaper() { applyPaperView(); }
function togglePaper() {
  const d = screenShowsDark();
  saveUi({ paperView: d ? 'light' : 'dark' });
  applyPaperView();
  if (S.tab === 'view') renderRibbon();
  toast(d ? '畫面改成白底黑字' : '畫面改成黑底白字（只改顯示，存檔和匯出還是原本的顏色）');
}
function setPageColor(c) {
  const before = S.settings.pageColor || null;
  S.settings.pageColor = c || null;
  if (before === S.settings.pageColor) return;
  if (S.ui.paperView && S.ui.paperView !== 'auto') saveUi({ paperView: 'auto' });
  applyGeometry(); applyPaperView(); markDirty(); updateDocBar();
  // 檢查有沒有字的顏色在新底色上看不清楚
  const dark = pageIsDark();
  const bad = [];
  editor.state.doc.descendants((n, pos) => {
    if (!n.isText) return;
    const m = n.marks.find(x => x.type.name === 'textStyle' && x.attrs.color);
    if (!m) return;
    const L = luminance(m.attrs.color);
    if (L == null) return;
    if (dark ? L < 0.12 : L > 0.75) bad.push({ pos, size: n.nodeSize, mark: m });
  });
  if (bad.length) {
    toast(`有 ${bad.length} 段文字的顏色在新底色上看不清楚，要改成自動顏色嗎？`, '', [{ label: '改成自動顏色', fn: () => {
      const tr = editor.state.tr;
      for (const b of bad) {
        const attrs = { ...b.mark.attrs, color: null };
        tr.removeMark(b.pos, b.pos + b.size, b.mark);
        if (Object.values(attrs).some(v => v != null)) tr.addMark(b.pos, b.pos + b.size, editor.schema.marks.textStyle.create(attrs));
      }
      editor.view.dispatch(tr);
      toast('已改成自動顏色');
    } }, { label: '保持原樣', fn: () => {} }]);
  } else toast(c ? '已設定頁面色彩（會存進 Word 和 PDF）' : '頁面色彩改回白色');
}
/* 功能區：完整／精簡／收起 */
function ribbonMode() { return ['full', 'compact', 'collapsed'].includes(S.ui.ribbon) ? S.ui.ribbon : 'full'; }
function applyRibbonMode() {
  const r = $('#ribbon');
  r.dataset.mode = ribbonMode();
  RC = ribbonMode() === 'compact' && !r.classList.contains('peek');
  renderRibbon();
  requestAnimationFrame(() => { if (S.fit && !S.pdf) computeFit(); updateSizer(); });
}
function setRibbonMode(m, save = true) {
  if (m !== 'collapsed') S.ui.ribbonPrev = m;
  S.ui.ribbon = m;
  if (save) saveUi({ ribbon: m, ribbonPrev: S.ui.ribbonPrev });
  closePeek(true);
  applyRibbonMode();
}
function toggleCollapsed() { setRibbonMode(ribbonMode() === 'collapsed' ? (S.ui.ribbonPrev || 'full') : 'collapsed'); }
function openPeek() { const r = $('#ribbon'); r.classList.add('peek'); RC = false; renderRibbon(); }
function closePeek(silent) { const r = $('#ribbon'); if (!r.classList.contains('peek')) return; r.classList.remove('peek'); if (!silent) { RC = ribbonMode() === 'compact'; renderRibbon(); } }
function initRibbonGrip() {
  const g = $('#ribbonGrip');
  g.addEventListener('pointerdown', e => {
    e.preventDefault();
    g.setPointerCapture(e.pointerId); g.classList.add('drag'); document.body.classList.add('dragging-v');
    const y0 = e.clientY, base = { full: 70, compact: 40, collapsed: 0 }[ribbonMode()];
    const move = ev => {
      const h = base + (ev.clientY - y0);
      const m = h > 56 ? 'full' : h > 18 ? 'compact' : 'collapsed';
      if (m !== ribbonMode()) setRibbonMode(m, false);
    };
    const up = () => { g.removeEventListener('pointermove', move); g.removeEventListener('pointerup', up); g.removeEventListener('pointercancel', up); g.classList.remove('drag'); document.body.classList.remove('dragging-v'); saveUi({ ribbon: ribbonMode(), ribbonPrev: S.ui.ribbonPrev }); };
    g.addEventListener('pointermove', move); g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
  });
  g.addEventListener('dblclick', toggleCollapsed);
}
function applyRulers() {
  const off = !!S.ui.rulerHidden || !!S.pdf;
  document.body.classList.toggle('rulers-off', off);
  $('#ruler').hidden = off;
  requestAnimationFrame(() => { if (S.fit && !S.pdf) computeFit(); updateSizer(); });
}

/* ============ 事件綁定 ============ */
function bindUI() {
  $('#tabs').addEventListener('click', e => {
    const t = e.target.closest('[data-tab]'); if (!t) return;
    const same = S.tab === t.dataset.tab;
    if (S.tab !== 'table') S.prevTab = S.tab;
    S.tab = t.dataset.tab;
    renderTabs();
    if (ribbonMode() === 'collapsed') { if (same && $('#ribbon').classList.contains('peek')) closePeek(); else openPeek(); }
    else renderRibbon();
  });
  $('#tabs').addEventListener('dblclick', e => { if (e.target.closest('[data-tab]')) toggleCollapsed(); });
  document.addEventListener('mousedown', e => { if ($('#ribbon').classList.contains('peek') && !e.target.closest('#ribbon,#tabs,#pop')) closePeek(); }, true);
  const ribbon = $('#ribbon');
  ribbon.addEventListener('mousedown', e => { if (e.target.closest('.nf')) e.preventDefault(); });
  ribbon.addEventListener('click', e => {
    const a = e.target.closest('[data-a]'), m = e.target.closest('[data-m]'), st = e.target.closest('[data-st]'), cb = e.target.closest('[data-cb]');
    if (a && !a.disabled) { const f = A[a.dataset.a]; if (f) { closePop(); f(a); scheduleUI(); if (ribbon.classList.contains('peek') && !['link', 'signature', 'header', 'footer', 'delTable', 'stats'].includes(a.dataset.a)) closePeek(); } }
    else if (m) { const f = MENUS[m.dataset.m]; if (f) f(m); }
    else if (st) applyStyle(st.dataset.st);
    else if (cb) { if (!$('#pop').hidden && cb.classList.contains('on-pop')) { closePop(); return; } (cb.dataset.cb === 'font' ? MENUS.font : MENUS.size_)(cb.parentElement); }
  });
  bindCombos();
  $('#btnUndo').onmousedown = $('#btnRedo').onmousedown = e => e.preventDefault();
  $('#btnUndo').onclick = () => editor.chain().focus().undo().run();
  $('#btnRedo').onclick = () => editor.chain().focus().redo().run();
  $('#btnFind').onclick = () => openFind(false);
  $('#btnPdf').onclick = exportPdf;
  $('#tgSide').onclick = () => toggleSidebar();
  $('#btnPaper').onclick = togglePaper;
  $('#btnFile').onclick = e => openPop(e.currentTarget, pop => menu(pop, [
    { label: '新文件', key: 'Ctrl+N', fn: () => newDoc() },
    { label: '開啟檔案…', key: 'Ctrl+O', fn: openDialog },
    { label: '立即存檔', key: 'Ctrl+S', fn: () => saveNow().then(ok => ok && toast('已存檔')), disabled: !S.doc || S.doc.kind === 'pdf' },
    { label: '另存新檔…', key: 'Ctrl+Shift+S', fn: saveAs, disabled: !S.doc || S.doc.kind === 'pdf' },
    { label: '匯出 PDF…', key: 'Ctrl+P', fn: exportPdf, disabled: !S.doc || S.doc.kind === 'pdf' },
    '-',
    { label: '在檔案總管中顯示', fn: () => S.doc.path && zy.revealFile(S.doc.path), disabled: !S.doc || !S.doc.path },
    { label: '開啟紙研資料夾', fn: () => zy.openFolder() },
    { label: '變更紙研資料夾…', fn: changeFolder },
    '-',
    { label: `關於紙研　v${VERSION}　作者:ArchieKUO`, fn: () => toast(`紙研 v${VERSION} · 作者:ArchieKUO · 資料夾：${S.folder}`) },
  ]));
  $('#docName').onclick = startRename;
  $('#btnNew').onclick = () => newDoc();
  $('#btnOpen').onclick = openDialog;
  $('#folderChange').onclick = changeFolder;
  $('#sbSort').onclick = e => openPop(e.currentTarget, pop => menu(pop, [{ label: '最近修改', on: S.ui.sort !== 'name', fn: () => { saveUi({ sort: 'time' }); renderList(); } }, { label: '名稱', on: S.ui.sort === 'name', fn: () => { saveUi({ sort: 'name' }); renderList(); } }]), { alignRight: true });
  const sb = $('#sbSearch');
  sb.addEventListener('input', () => { S.q = sb.value; S.hits = null; $('#sbClear').hidden = !sb.value; renderList(); });
  sb.addEventListener('keydown', async e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const q = sb.value.trim(); if (!q) return;
      busy('搜尋文件內容…');
      try { const hits = await zy.searchFolder(q); S.hits = new Map(hits.map(h => [h.path, h.snippet])); S.q = q; renderList(); } finally { busy(); }
    } else if (e.key === 'Escape') { sb.value = ''; S.q = ''; S.hits = null; $('#sbClear').hidden = true; renderList(); }
  });
  $('#sbClear').onclick = () => { sb.value = ''; S.q = ''; S.hits = null; $('#sbClear').hidden = true; renderList(); sb.focus(); };
  const fl = $('#fileList');
  fl.addEventListener('click', e => {
    const row = e.target.closest('.fi'); if (!row || e.target.closest('input')) return;
    if (e.target.closest('.more')) { fileMenu(e.target.closest('.more'), row.dataset.p); return; }
    openPath(row.dataset.p);
  });
  fl.addEventListener('contextmenu', e => { const row = e.target.closest('.fi'); if (!row) return; e.preventDefault(); fileMenu(row.querySelector('.more'), row.dataset.p); });
  fl.addEventListener('keydown', e => { if (e.key === 'F2') { const row = e.target.closest('.fi'); if (row) renameInList(row.dataset.p); } });

  // 縮放控制
  $('#zIn').onclick = () => zoomStep(1);
  $('#zOut').onclick = () => zoomStep(-1);
  $('#zVal').onclick = e => MENUS.zoomMenu(e.currentTarget);
  const sl = $('#zSlider');
  sl.addEventListener('pointerdown', e => {
    sl.setPointerCapture(e.pointerId);
    const r = sl.getBoundingClientRect();
    const mv = ev => { const t = clamp((ev.clientX - r.left) / r.width, 0, 1); let z = sliderToZoom(t); if (Math.abs(t - 0.5) < 0.03) z = 1; if (S.pdf) { S.viewer.zoom(z); updateZoomUI(); } else setZoom(z); };
    mv(e);
    const up = () => { sl.removeEventListener('pointermove', mv); sl.removeEventListener('pointerup', up); };
    sl.addEventListener('pointermove', mv); sl.addEventListener('pointerup', up);
  });
  sl.addEventListener('wheel', e => e.preventDefault(), { passive: false });
  desk().addEventListener('wheel', e => { if (e.ctrlKey) { e.preventDefault(); const r = desk().getBoundingClientRect(); setZoom(S.z * Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top); } }, { passive: false });
  $('#pdfView').addEventListener('wheel', e => { if (e.ctrlKey && S.viewer) { e.preventDefault(); S.viewer.zoom(clamp(S.viewer.scale() * Math.exp(-e.deltaY * 0.0015), 0.25, 4)); updateZoomUI(); } }, { passive: false });
  desk().addEventListener('scroll', () => { drawRuler(); scheduleUI(); }, { passive: true });
  new ResizeObserver(() => { if (S.fit && !S.pdf) computeFit(); updateSizer(); }).observe(desk());
  window.addEventListener('resize', applyPanels);

  // 點紙張外的空白處：游標跳到文件最後
  desk().addEventListener('mousedown', e => { if (e.target === desk() || e.target.id === 'sizer') { e.preventDefault(); editor.commands.focus('end'); } });

  $('#outline').addEventListener('click', e => {
    const a = e.target.closest('a[data-pos]'); if (!a) return;
    const pos = +a.dataset.pos;
    editor.chain().focus().setTextSelection(pos + 1).run();
    requestAnimationFrame(() => { try { const el = editor.view.nodeDOM(pos); el && el.scrollIntoView({ block: 'start' }); desk().scrollTop -= 24; } catch { /* ignore */ } });
  });

  // 拖放檔案到視窗
  let dragDepth = 0;
  window.addEventListener('dragenter', e => { if ([...(e.dataTransfer.types || [])].includes('Files')) { dragDepth++; $('#dropHint').hidden = false; } });
  window.addEventListener('dragleave', () => { dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) hideDropHint(); });
  window.addEventListener('dragover', e => { if ([...(e.dataTransfer.types || [])].includes('Files')) e.preventDefault(); });
  window.addEventListener('drop', e => {
    dragDepth = 0; hideDropHint();
    if (e.defaultPrevented) return;
    const files = [...(e.dataTransfer && e.dataTransfer.files || [])];
    if (!files.length) return;
    e.preventDefault();
    const docs = files.filter(f => /\.(docx|pdf|txt|md)$/i.test(f.name));
    if (docs.length) openPath(zy.pathForFile(docs[0]));
    else if (S.doc && S.doc.kind !== 'pdf') insertImages(files);
  });

  // 快捷鍵
  document.addEventListener('keydown', onKey, true);
  window.addEventListener('focus', () => checkExternal());
  setInterval(checkExternal, 5000);
}
function hideDropHint() { $('#dropHint').hidden = true; }
function onKey(e) {
  const mod = e.ctrlKey || e.metaKey;
  const k = e.key.toLowerCase();
  const inField = e.target.closest && e.target.closest('input,textarea') && !e.target.closest('.ProseMirror');
  if (e.key === 'Escape' && !$('#pop').hidden) { e.preventDefault(); closePop(); return; }
  if (e.key === 'F2' && !inField) { e.preventDefault(); startRename(); return; }
  if (e.key === 'F1' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); toggleCollapsed(); return; }
  if (e.key === 'Escape' && $('#ribbon').classList.contains('peek')) { closePeek(); return; }
  if (!mod) return;
  const handled = () => { e.preventDefault(); e.stopPropagation(); };
  if (k === 'n' && !e.shiftKey) { handled(); newDoc(); }
  else if (k === 'o') { handled(); openDialog(); }
  else if (k === 's' && e.shiftKey) { handled(); saveAs(); }
  else if (k === 's') { handled(); saveNow().then(ok => ok && S.doc && S.doc.kind !== 'pdf' && toast('已存檔')); }
  else if (k === 'p') { handled(); exportPdf(); }
  else if (k === 'f') { handled(); openFind(false); }
  else if (k === 'h') { handled(); openFind(true); }
  else if (k === 'k' && !inField && S.doc && S.doc.kind !== 'pdf') { handled(); linkPop(document.querySelector('[data-a="link"]') || $('#docName')); }
  else if ((k === '=' || k === '+') && !inField) { handled(); zoomStep(1); }
  else if (k === '-' && !inField) { handled(); zoomStep(-1); }
  else if (k === '0' && !inField) { handled(); A.zoom100(); }
  else if (k === '\\') { handled(); toggleSidebar(); }
  else if (e.shiftKey && (e.key === '>' || e.key === '.') && !inField) { handled(); stepFont(1); }
  else if (e.shiftKey && (e.key === '<' || e.key === ',') && !inField) { handled(); stepFont(-1); }
  else if (!inField && !e.shiftKey && ['l', 'e', 'r', 'j'].includes(k) && S.doc && S.doc.kind !== 'pdf') {
    handled(); ({ l: A.alignLeft, e: A.alignCenter, r: A.alignRight, j: A.alignJustify })[k]();
  }
}
async function openDialog() { const ps = await zy.openDialog('doc'); if (ps && ps.length) openPath(ps[0]); }
async function changeFolder() {
  const f = await zy.chooseFolder();
  if (!f) return;
  await refreshList();
  toast('紙研資料夾改成：' + f);
}
function startRename() {
  if (!S.doc) return;
  if (!S.doc.path) { toast('還沒存檔的文件，打字後會自動存檔，之後就可以改名。也可以用「另存新檔」直接取名。'); }
  const b = $('#docName');
  const old = S.doc.name;
  const box = b.parentElement;
  const inp = document.createElement('input');
  inp.value = old; inp.spellcheck = false;
  b.hidden = true; box.insertBefore(inp, b);
  inp.focus(); inp.select();
  let done = false;
  const finish = async ok => {
    if (done) return;
    const v = inp.value.trim().replace(/\.docx$/i, '');
    if (ok && !v) { inp.classList.add('err'); toast('檔名不能空白', 'err'); inp.focus(); return; }
    if (ok && /[\\/:*?"<>|]/.test(v)) { inp.classList.add('err'); toast('檔名不能有 \\ / : * ? " < > | 這些字元', 'err'); inp.focus(); return; }
    done = true;
    inp.remove(); b.hidden = false;
    if (!ok || v === old) return;
    if (S.doc.path) await doRename(S.doc.path, v);
    else { S.doc.name = v; updateTitle(); }
  };
  inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); finish(true); } else if (e.key === 'Escape') { e.preventDefault(); finish(false); } });
  inp.addEventListener('input', () => inp.classList.remove('err'));
  inp.addEventListener('blur', () => setTimeout(() => finish(true), 60));
}

/* ============ 關閉視窗前存檔 ============ */
async function onBeforeClose() {
  try {
    if (S.doc && S.doc.kind !== 'pdf' && S.dirty) {
      if (S.doc.foreign && !S.doc.decided) await saveForeignAsCopy(true);
      else await saveNow();
    } else if (S.saving) await S.savePromise;
  } finally { try { await flushUi(); } catch { /* ignore */ } zy.closeNow(); }
}

/* ============ 啟動 ============ */
async function init() {
  S.info = await zy.info();
  S.ui = (await zy.getSettings()) || {};
  S.folder = S.info.folder;
  if (S.ui.zoom && S.ui.fit === false) { S.z = S.ui.zoom; S.fit = false; } else if (S.ui.fit === 'width') S.fit = 'width';
  setDark(S.info.dark);
  createEditor();
  applyDarkPaper();
  applyRulers();
  applyPanels();
  showRpTab(S.ui.rpTab || 'outline');
  initSplit('#splitL', 'L');
  initSplit('#splitR', 'R');
  initRuler();
  initVRuler();
  initRibbonGrip();
  bindUI();
  bindFind();
  renderTabs();
  applyRibbonMode();
  zy.onOpenFile(p => openPath(p));
  zy.onBeforeClose(onBeforeClose);
  zy.onFolderChanged(() => refreshList());
  zy.onThemeChanged(d => setDark(d));
  loadFonts();
  await refreshList();
  const pending = await zy.pendingOpen();
  if (pending && pending.length) await openPath(pending[0]);
  else await openStartDoc(true);
  if (S.info.folderOnDrive === false && !S.ui.driveHintShown) {
    saveUi({ driveHintShown: true });
    toast('沒有找到 Google 雲端硬碟，文件先存在「文件／紙研」。安裝雲端硬碟電腦版後，可以在左上角「變更」資料夾。', '', [{ label: '變更資料夾', fn: changeFolder }]);
  }
}
window.__zyState = () => ({ dirty: S.dirty, saving: S.saving, mtime: S.doc && S.doc.mtime, path: S.doc && S.doc.path, banner: S.bannerKind, status: S.status, kind: S.doc && S.doc.kind });
init().catch(e => { console.error(e); toast('啟動失敗：' + (e.message || e), 'err'); });
void sleep;
