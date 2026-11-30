// 紙研 電腦版 — 編輯器擴充功能 · 作者:ArchieKUO
import { Extension, Node, mergeAttributes } from '@tiptap/core';
import { Plugin, PluginKey, TextSelection, NodeSelection } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import Image from '@tiptap/extension-image';
import TableCell from '@tiptap/extension-table-cell';
import TableHeader from '@tiptap/extension-table-header';

/* ---------------- 字級（pt） ---------------- */
export const FontSize = Extension.create({
  name: 'fontSize',
  addGlobalAttributes() {
    return [{
      types: ['textStyle'],
      attributes: {
        fontSize: {
          default: null,
          parseHTML: el => {
            const v = el.style.fontSize;
            if (!v) return null;
            const n = parseFloat(v);
            if (!n) return null;
            if (v.endsWith('px')) return `${Math.round(n * 0.75 * 2) / 2}pt`;
            if (v.endsWith('pt')) return `${n}pt`;
            return null;
          },
          renderHTML: a => (a.fontSize ? { style: `font-size:${a.fontSize}` } : {}),
        },
      },
    }];
  },
  addCommands() {
    return {
      setFontSize: size => ({ chain }) => chain().setMark('textStyle', { fontSize: size }).run(),
      unsetFontSize: () => ({ chain }) => chain().setMark('textStyle', { fontSize: null }).removeEmptyTextStyle().run(),
    };
  },
});

/* ---------------- 行距與縮排（段落、標題） ---------------- */
export const ParagraphFormat = Extension.create({
  name: 'paragraphFormat',
  addGlobalAttributes() {
    return [{
      types: ['paragraph', 'heading'],
      attributes: {
        lineHeight: {
          default: null,
          parseHTML: el => {
            const v = el.style.lineHeight;
            const n = parseFloat(v);
            return n && !/px|pt|em|%/.test(v) ? String(n) : null;
          },
          renderHTML: a => (a.lineHeight ? { style: `line-height:${a.lineHeight}` } : {}),
        },
        indent: {
          default: 0,
          parseHTML: el => {
            const d = parseInt(el.getAttribute('data-indent') || '0', 10);
            return Number.isFinite(d) ? Math.max(0, Math.min(8, d)) : 0;
          },
          renderHTML: a => (a.indent ? { 'data-indent': a.indent, style: `margin-left:${a.indent * 2}em` } : {}),
        },
      },
    }];
  },
  addCommands() {
    const listItemType = editor => (editor.isActive('taskItem') ? 'taskItem' : 'listItem');
    return {
      setLineHeight: v => ({ chain }) => chain().updateAttributes('paragraph', { lineHeight: v }).updateAttributes('heading', { lineHeight: v }).run(),
      indentMore: () => ({ editor, chain, state }) => {
        if (editor.isActive('listItem') || editor.isActive('taskItem')) return chain().sinkListItem(listItemType(editor)).run();
        return adjustIndent(state, chain, +1);
      },
      indentLess: () => ({ editor, chain, state }) => {
        if (editor.isActive('listItem') || editor.isActive('taskItem')) return chain().liftListItem(listItemType(editor)).run();
        return adjustIndent(state, chain, -1);
      },
    };
  },
  addKeyboardShortcuts() {
    return {
      Tab: () => {
        if (this.editor.isActive('table')) return false;
        if (this.editor.isActive('listItem') || this.editor.isActive('taskItem')) return this.editor.commands.indentMore();
        return false;
      },
    };
  },
});

function adjustIndent(state, chain, d) {
  const { from, to } = state.selection;
  let changed = false;
  return chain().command(({ tr }) => {
    state.doc.nodesBetween(from, to, (node, pos) => {
      if (node.type.name === 'paragraph' || node.type.name === 'heading') {
        const v = Math.max(0, Math.min(8, (node.attrs.indent || 0) + d));
        if (v !== node.attrs.indent) { tr.setNodeMarkup(pos, undefined, { ...node.attrs, indent: v }); changed = true; }
        return false;
      }
      return true;
    });
    return changed;
  }).run();
}

/* ---------------- 分頁符號 ---------------- */
export const PageBreak = Node.create({
  name: 'pageBreak',
  group: 'block',
  atom: true,
  selectable: true,
  draggable: false,
  parseHTML() { return [{ tag: 'div[data-type="page-break"]' }, { tag: 'hr.pb' }]; },
  renderHTML() { return ['div', { 'data-type': 'page-break', class: 'zy-pb' }]; },
  addCommands() {
    return { setPageBreak: () => ({ chain }) => chain().insertContent({ type: this.name }).caretAfterNode().run() };
  },
  addKeyboardShortcuts() { return { 'Mod-Enter': () => this.editor.commands.setPageBreak() }; },
});

/* ---------------- 文件最後一定留一個段落（方便在表格、圖片後面繼續打字） ---------------- */
export const TrailingParagraph = Extension.create({
  name: 'trailingParagraph',
  addCommands() {
    return {
      // 選取的是整個區塊（圖片、分頁符號）時，把游標移到它後面的段落；沒有段落就新增一個
      caretAfterNode: () => ({ tr, dispatch }) => {
        const sel = tr.selection;
        if (!(sel instanceof NodeSelection)) return true;
        if (dispatch) {
          const pos = sel.to;
          const next = tr.doc.nodeAt(pos);
          if (!next || !next.isTextblock) tr.insert(pos, tr.doc.type.schema.nodes.paragraph.create());
          tr.setSelection(TextSelection.create(tr.doc, pos + 1)).scrollIntoView();
        }
        return true;
      },
    };
  },
  addProseMirrorPlugins() {
    return [new Plugin({
      key: new PluginKey('zyTrailing'),
      appendTransaction: (_trs, _old, state) => {
        const last = state.doc.lastChild;
        if (last && last.type.name === 'paragraph') return null;
        return state.tr.insert(state.doc.content.size, state.schema.nodes.paragraph.create());
      },
    })];
  },
});

/* ---------------- 可調整大小的圖片 ---------------- */
export const ResizableImage = Image.extend({
  name: 'image',
  inline: false,
  group: 'block',
  draggable: true,
  addOptions() {
    return { ...this.parent?.(), allowBase64: true, inline: false, getZoom: () => 1, getMaxWidth: () => 640, onLoad: () => {} };
  },
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: null,
        parseHTML: el => {
          const w = parseFloat(el.style.width || el.getAttribute('width') || '');
          return Number.isFinite(w) && w > 0 ? Math.round(w) : null;
        },
        renderHTML: a => (a.width ? { style: `width:${a.width}px` } : {}),
      },
      align: {
        default: 'center',
        parseHTML: el => el.getAttribute('data-align') || (el.parentElement && el.parentElement.style.textAlign) || 'center',
        renderHTML: a => ({ 'data-align': a.align || 'center' }),
      },
    };
  },
  addCommands() {
    return {
      ...this.parent?.(),
      setImageAlign: align => ({ commands }) => commands.updateAttributes('image', { align }),
      setImageWidth: width => ({ commands }) => commands.updateAttributes('image', { width }),
    };
  },
  addNodeView() {
    const opts = this.options;
    return ({ node, editor, getPos }) => {
      let cur = node;
      const dom = document.createElement('div');
      dom.className = 'zy-img';
      dom.dataset.align = node.attrs.align || 'center';
      const box = document.createElement('span');
      box.className = 'zy-img-box';
      const img = document.createElement('img');
      img.draggable = false;
      img.src = node.attrs.src;
      img.alt = node.attrs.alt || '';
      if (node.attrs.width) img.style.width = node.attrs.width + 'px';
      img.addEventListener('load', () => opts.onLoad());
      box.appendChild(img);
      const size = document.createElement('span');
      size.className = 'zy-img-size';
      box.appendChild(size);
      for (const k of ['nw', 'ne', 'sw', 'se']) {
        const h = document.createElement('span');
        h.className = 'zy-h zy-h-' + k;
        h.addEventListener('pointerdown', e => {
          if (!editor.isEditable) return;
          e.preventDefault(); e.stopPropagation();
          h.setPointerCapture(e.pointerId);
          const z = opts.getZoom() || 1;
          const startX = e.clientX;
          const w0 = img.getBoundingClientRect().width / z;
          const dir = k.includes('e') ? 1 : -1;
          const maxW = opts.getMaxWidth();
          let w = w0;
          dom.classList.add('resizing');
          const move = ev => {
            w = Math.max(24, Math.min(maxW, w0 + dir * (ev.clientX - startX) / z * (cur.attrs.align === 'center' ? 2 : 1)));
            img.style.width = Math.round(w) + 'px';
            size.textContent = `${Math.round(w)} × ${Math.round(w * (img.naturalHeight || 1) / (img.naturalWidth || 1))}`;
          };
          const up = () => {
            h.removeEventListener('pointermove', move);
            h.removeEventListener('pointerup', up);
            h.removeEventListener('pointercancel', up);
            dom.classList.remove('resizing');
            const pos = typeof getPos === 'function' ? getPos() : null;
            if (pos == null) return;
            editor.view.dispatch(editor.view.state.tr.setNodeMarkup(pos, undefined, { ...cur.attrs, width: Math.round(w) }));
          };
          h.addEventListener('pointermove', move);
          h.addEventListener('pointerup', up);
          h.addEventListener('pointercancel', up);
        });
        box.appendChild(h);
      }
      dom.appendChild(box);
      return {
        dom,
        update: n => {
          if (n.type.name !== 'image') return false;
          cur = n;
          if (img.getAttribute('src') !== n.attrs.src) img.src = n.attrs.src;
          img.alt = n.attrs.alt || '';
          img.style.width = n.attrs.width ? n.attrs.width + 'px' : '';
          dom.dataset.align = n.attrs.align || 'center';
          return true;
        },
        selectNode: () => dom.classList.add('sel'),
        deselectNode: () => dom.classList.remove('sel'),
        stopEvent: e => !!(e.target && e.target.classList && e.target.classList.contains('zy-h')),
        ignoreMutation: () => true,
      };
    };
  },
});

/* ---------------- 表格儲存格：底色、數字格式 ---------------- */
const cellAttrs = {
  background: {
    default: null,
    parseHTML: el => el.getAttribute('data-bg') || el.style.backgroundColor || null,
    renderHTML: a => (a.background ? { 'data-bg': a.background, style: `background-color:${a.background}` } : {}),
  },
  num: {
    default: false,
    parseHTML: el => el.classList.contains('num'),
    renderHTML: () => ({}),
  },
  neg: {
    default: false,
    parseHTML: el => el.classList.contains('neg'),
    renderHTML: a => {
      const cls = [a.num ? 'num' : '', a.neg ? 'neg' : ''].filter(Boolean).join(' ');
      return cls ? { class: cls } : {};
    },
  },
};
export const TableCellX = TableCell.extend({ addAttributes() { return { ...this.parent?.(), ...cellAttrs }; } });
export const TableHeaderX = TableHeader.extend({ addAttributes() { return { ...this.parent?.(), background: cellAttrs.background }; } });

const NUM_RE = /^[-−]?(\d{1,3}(,\d{3})+|\d+)(\.\d+)?$/;
export function formatNumberText(t) {
  const s = t.replace(/ /g, ' ').trim();
  if (!NUM_RE.test(s)) return null;
  const v = parseFloat(s.replace(/,/g, '').replace('−', '-'));
  if (!Number.isFinite(v)) return null;
  const dec = (s.split('.')[1] || '').length;
  return { text: v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }), neg: v < 0 };
}

function cellAt(state, $pos) {
  for (let d = $pos.depth; d > 0; d--) {
    const n = $pos.node(d);
    if (n.type.name === 'tableCell' || n.type.name === 'tableHeader') return { node: n, pos: $pos.before(d) };
  }
  return null;
}

// 離開儲存格時：純數字自動加千分位、靠右，負數紅字
export const NumberCells = Extension.create({
  name: 'numberCells',
  addProseMirrorPlugins() {
    return [new Plugin({
      key: new PluginKey('zyNumberCells'),
      appendTransaction: (trs, oldState, newState) => {
        if (!trs.some(t => t.selectionSet || t.docChanged)) return null;
        const oldCell = cellAt(oldState, oldState.selection.$head);
        if (!oldCell || oldCell.node.type.name !== 'tableCell') return null;
        let pos = oldCell.pos;
        for (const t of trs) { const m = t.mapping.mapResult(pos); if (m.deleted) return null; pos = m.pos; }
        const newCell = cellAt(newState, newState.selection.$head);
        if (newCell && newCell.pos === pos) return null;
        const cell = newState.doc.nodeAt(pos);
        if (!cell || cell.type.name !== 'tableCell') return null;
        const fmt = cell.childCount === 1 && cell.firstChild.type.name === 'paragraph' ? formatNumberText(cell.textContent) : null;
        const tr = newState.tr;
        if (fmt) {
          if (!cell.attrs.num || cell.attrs.neg !== fmt.neg) tr.setNodeMarkup(pos, undefined, { ...cell.attrs, num: true, neg: fmt.neg });
          const para = cell.firstChild;
          if (para.textContent !== fmt.text) {
            const from = pos + 2, to = from + para.content.size;
            const marks = para.firstChild ? para.firstChild.marks : [];
            tr.replaceWith(from, to, newState.schema.text(fmt.text, marks));
          }
        } else if (cell.attrs.num || cell.attrs.neg) {
          tr.setNodeMarkup(pos, undefined, { ...cell.attrs, num: false, neg: false });
        }
        if (!tr.docChanged) return null;
        tr.setMeta('addToHistory', true);
        return tr;
      },
    })];
  },
});

/* ---------------- 尋找與取代 ---------------- */
export const searchKey = new PluginKey('zySearch');
function findMatches(doc, term, caseSensitive) {
  const out = [];
  if (!term) return out;
  const q = caseSensitive ? term : term.toLowerCase();
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true;
    let text = '';
    const map = []; // [文字索引起點, 文件位置]
    node.forEach((child, off) => {
      map.push([text.length, pos + 1 + off]);
      text += child.isText ? child.text : '￼';
    });
    const hay = caseSensitive ? text : text.toLowerCase();
    let i = 0;
    while ((i = hay.indexOf(q, i)) >= 0) {
      const toPos = idx => { let seg = map[0]; for (const s of map) { if (s[0] <= idx) seg = s; else break; } return seg[1] + (idx - seg[0]); };
      out.push({ from: toPos(i), to: toPos(i + q.length) });
      i += Math.max(1, q.length);
    }
    return false;
  });
  return out;
}
function searchState(doc, term, cs, index) {
  const results = findMatches(doc, term, cs);
  const idx = results.length ? Math.max(0, Math.min(index, results.length - 1)) : -1;
  const decos = results.map((r, i) => Decoration.inline(r.from, r.to, { class: i === idx ? 'zy-find zy-find-cur' : 'zy-find' }));
  return { term, cs, results, index: idx, deco: DecorationSet.create(doc, decos) };
}
export const SearchReplace = Extension.create({
  name: 'searchReplace',
  addStorage() { return { onChange: () => {} }; },
  addProseMirrorPlugins() {
    const storage = this.storage;
    return [new Plugin({
      key: searchKey,
      state: {
        init: () => ({ term: '', cs: false, results: [], index: -1, deco: DecorationSet.empty }),
        apply(tr, val, _old, newState) {
          const m = tr.getMeta(searchKey);
          if (m) return searchState(newState.doc, m.term ?? val.term, m.cs ?? val.cs, m.index ?? val.index);
          if (tr.docChanged && val.term) return searchState(newState.doc, val.term, val.cs, val.index);
          return val;
        },
      },
      props: { decorations(state) { return searchKey.getState(state).deco; } },
      view: () => ({ update: view => storage.onChange(searchKey.getState(view.state)) }),
    })];
  },
  addCommands() {
    const go = (dir) => ({ state, dispatch, view }) => {
      const s = searchKey.getState(state);
      if (!s.results.length) return false;
      let i = s.index;
      if (dir === 0) {
        const head = state.selection.from;
        i = s.results.findIndex(r => r.from >= head);
        if (i < 0) i = 0;
      } else i = (s.index + dir + s.results.length) % s.results.length;
      const r = s.results[i];
      if (dispatch) {
        const tr = state.tr.setMeta(searchKey, { index: i }).setSelection(TextSelection.create(state.doc, r.from, r.to)).scrollIntoView();
        dispatch(tr);
        requestAnimationFrame(() => {
          try {
            const el = view.domAtPos(r.from).node;
            const target = el.nodeType === 1 ? el : el.parentElement;
            target && target.scrollIntoView({ block: 'center', inline: 'nearest' });
          } catch { /* ignore */ }
        });
      }
      return true;
    };
    return {
      setSearch: (term, cs) => ({ state, dispatch }) => { if (dispatch) dispatch(state.tr.setMeta(searchKey, { term, cs: !!cs, index: 0 })); return true; },
      findFirst: () => go(0),
      findNext: () => go(1),
      findPrev: () => go(-1),
      replaceCurrent: repl => ({ state, dispatch }) => {
        const s = searchKey.getState(state);
        const r = s.results[s.index];
        if (!r) return false;
        if (dispatch) {
          const tr = state.tr;
          if (repl) tr.insertText(repl, r.from, r.to); else tr.delete(r.from, r.to);
          dispatch(tr);
        }
        return true;
      },
      replaceAll: repl => ({ state, dispatch }) => {
        const s = searchKey.getState(state);
        if (!s.results.length) return false;
        if (dispatch) {
          const tr = state.tr;
          [...s.results].reverse().forEach(r => { if (repl) tr.insertText(repl, r.from, r.to); else tr.delete(r.from, r.to); });
          dispatch(tr);
        }
        return true;
      },
    };
  },
});

/* ---------------- 自動分頁：跨頁的段落推到下一頁 ---------------- */
export const paginationKey = new PluginKey('zyPagination');
const LIST_TYPES = new Set(['bulletList', 'orderedList', 'taskList']);
export const Pagination = Extension.create({
  name: 'pagination',
  addOptions() { return { getGeo: () => null, onLayout: () => {} }; },
  addStorage() { return { relayout: () => {} }; },
  addProseMirrorPlugins() {
    const ext = this;
    return [new Plugin({
      key: paginationKey,
      state: {
        init: () => ({ pushes: new Map(), deco: DecorationSet.empty }),
        apply(tr, val) {
          const m = tr.getMeta(paginationKey);
          if (m) return m;
          if (!tr.docChanged) return val;
          const pushes = new Map();
          val.pushes.forEach((v, p) => { const r = tr.mapping.mapResult(p); if (!r.deleted) pushes.set(r.pos, v); });
          return { pushes, deco: val.deco.map(tr.mapping, tr.doc) };
        },
      },
      props: { decorations(state) { return paginationKey.getState(state).deco; } },
      view(view) {
        let raf = 0;
        const run = () => { raf = 0; try { measure(view, ext); } catch (e) { console.error('pagination', e); } };
        const schedule = () => { if (!raf) raf = requestAnimationFrame(run); };
        ext.storage.relayout = schedule;
        schedule();
        return { update: schedule, destroy: () => cancelAnimationFrame(raf) };
      },
    })];
  },
});

function measure(view, ext) {
  const geo = ext.options.getGeo();
  if (!geo || !view.dom.isConnected) return;
  const { H, mt, mb, gap } = geo;
  const P = H + gap, ch = H - mt - mb;
  const st = paginationKey.getState(view.state);
  const units = [];
  view.state.doc.forEach((node, off) => {
    if (LIST_TYPES.has(node.type.name)) node.forEach((child, coff) => units.push({ pos: off + 1 + coff, node: child }));
    else units.push({ pos: off, node });
  });
  const next = new Map();
  let shiftOld = 0, shiftNew = 0, force = null, last = mt;
  for (const u of units) {
    const dom = view.nodeDOM(u.pos);
    if (!dom || dom.nodeType !== 1) continue;
    const old = st.pushes.get(u.pos) || 0;
    const natural = dom.offsetTop - shiftOld - old;
    shiftOld += old;
    const h = dom.offsetHeight;
    let top = natural + shiftNew;
    if (u.node.type.name === 'pageBreak') { force = Math.floor(top / P); last = Math.max(last, top + h); continue; }
    const k = Math.floor(top / P), ce = k * P + H - mb;
    let push = 0;
    if (force !== null) { const t = (force + 1) * P + mt; if (top < t) push = t - top; force = null; }
    else if (top >= ce) push = (k + 1) * P + mt - top;
    else if (top + h > ce && h <= ch && top > k * P + mt + 1) push = (k + 1) * P + mt - top;
    push = Math.round(push);
    if (push > 0) { next.set(u.pos, push); shiftNew += push; top += push; }
    last = Math.max(last, top + h);
  }
  let pages = Math.max(1, Math.floor((last - 1) / P) + 1);
  if (force !== null) pages = Math.max(pages, force + 2);
  let same = next.size === st.pushes.size;
  if (same) for (const [p, v] of next) if (st.pushes.get(p) !== v) { same = false; break; }
  if (!same) {
    const decos = [];
    for (const [p, v] of next) {
      const n = view.state.doc.nodeAt(p);
      if (n) decos.push(Decoration.node(p, p + n.nodeSize, { style: `margin-top:${v}px` }));
    }
    const tr = view.state.tr.setMeta(paginationKey, { pushes: next, deco: DecorationSet.create(view.state.doc, decos) }).setMeta('addToHistory', false);
    view.dispatch(tr);
  }
  ext.options.onLayout({ pages, P, H });
}
