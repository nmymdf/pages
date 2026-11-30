// 紙研 電腦版 — PDF 閱讀與轉文字 · 作者:ArchieKUO
import * as pdfjsLib from 'pdfjs-dist';

pdfjsLib.GlobalWorkerOptions.workerSrc = 'app://zhiyan/pdf.worker.min.mjs';
const DOC_OPTS = { cMapUrl: 'app://zhiyan/cmaps/', cMapPacked: true, standardFontDataUrl: 'app://zhiyan/standard_fonts/', isEvalSupported: false };

export async function openPdf(bytes) {
  try {
    return await pdfjsLib.getDocument({ data: bytes, ...DOC_OPTS }).promise;
  } catch (e) {
    if (e && e.name === 'PasswordException') throw new Error('這份 PDF 有密碼保護，目前打不開');
    throw new Error('這份 PDF 讀不出來，檔案可能已損壞');
  }
}

/* ---------- PDF 閱讀器（可搜尋、選字、縮放） ---------- */
let viewerMod = null;
export async function createViewer(container, pdf, onPage) {
  if (!viewerMod) {
    globalThis.pdfjsLib = pdfjsLib;
    viewerMod = await import('pdfjs-dist/web/pdf_viewer.mjs');
  }
  const { EventBus, PDFViewer, PDFLinkService, PDFFindController } = viewerMod;
  const eventBus = new EventBus();
  const linkService = new PDFLinkService({ eventBus, externalLinkTarget: 2 });
  const findController = new PDFFindController({ eventBus, linkService });
  const viewer = new PDFViewer({ container, eventBus, linkService, findController, removePageBorders: false, textLayerMode: 1 });
  linkService.setViewer(viewer);
  eventBus.on('pagesinit', () => { viewer.currentScaleValue = 'page-width'; });
  eventBus.on('pagechanging', e => onPage && onPage(e.pageNumber, pdf.numPages));
  viewer.setDocument(pdf);
  linkService.setDocument(pdf, null);
  let lastQuery = '';
  return {
    viewer, eventBus,
    find(query, prev) {
      eventBus.dispatch('find', { source: null, type: query === lastQuery ? 'again' : '', query, caseSensitive: false, entireWord: false, highlightAll: true, findPrevious: !!prev, matchDiacritics: false });
      lastQuery = query;
    },
    onFindCount(fn) { eventBus.on('updatefindmatchescount', e => fn(e.matchesCount)); eventBus.on('updatefindcontrolstate', e => fn(e.matchesCount)); },
    zoom(v) { viewer.currentScaleValue = String(v); },
    scale() { return viewer.currentScale; },
    goto(n) { viewer.currentPageNumber = n; },
    destroy() { try { viewer.cleanup(); viewer.setDocument(null); } catch { /* ignore */ } try { pdf.destroy(); } catch { /* ignore */ } },
  };
}

/* ---------- PDF 轉文字（去掉每頁重複的頁首、頁尾和頁碼） ---------- */
const CJK = /[　-〿぀-ヿ㐀-鿿豈-﫿＀-￯]/;
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function joinText(a, b) {
  if (!a) return b; if (!b) return a;
  const x = a.slice(-1), y = b[0];
  return (CJK.test(x) || CJK.test(y) || x === ' ' || y === ' ') ? a + b : a + ' ' + b;
}
export async function pdfToHtml(pdf, onProgress) {
  const n = pdf.numPages;
  const lines = [];
  for (let i = 1; i <= n; i++) {
    onProgress && onProgress(i, n);
    const pg = await pdf.getPage(i);
    const ph = pg.getViewport({ scale: 1 }).height || 842;
    const tc = await pg.getTextContent();
    let cur = null;
    for (const it of tc.items) {
      if (typeof it.str !== 'string') continue;
      const y = it.transform[5], x = it.transform[4], h = Math.abs(it.transform[3]) || it.height || 10;
      if (cur && Math.abs(y - cur.y) < h * 0.5) {
        const gap = x - cur.xe;
        cur.t += (gap > h * 0.3 && !CJK.test(cur.t.slice(-1)) && !CJK.test(it.str[0] || '') && !/\s$/.test(cur.t) ? ' ' : '') + it.str;
        cur.xe = x + (it.width || 0); cur.h = Math.max(cur.h, h);
      } else if (it.str.trim()) {
        cur = { y, xe: x + (it.width || 0), h, t: it.str, page: i, ph };
        lines.push(cur);
      }
      if (it.hasEOL) cur = null;
    }
    pg.cleanup();
  }
  const key = t => t.replace(/\d+/g, '#').replace(/\s+/g, '');
  const seen = {};
  lines.forEach(l => { const k = key(l.t); (seen[k] = seen[k] || new Set()).add(l.page); });
  const edge = l => l.y > l.ph * 0.9 || l.y < l.ph * 0.1;
  const repeated = k => n >= 2 && seen[k].size >= Math.max(2, Math.ceil(n * 0.5));
  const ls = lines.filter(l => l.t.trim() && !(edge(l) && repeated(key(l.t))));
  if (!ls.length) return '';
  const hs = ls.map(l => l.h).sort((a, b) => a - b);
  const body = hs[Math.floor(hs.length / 2)];
  const out = [];
  let para = null, prev = null;
  const flush = () => { if (para) { out.push(`<${para.tag}>${esc(para.t.trim())}</${para.tag}>`); para = null; } };
  for (const l of ls) {
    const tag = l.h > body * 1.5 ? 'h2' : l.h > body * 1.2 ? 'h3' : 'p';
    const gap = prev ? prev.y - l.y : 0;
    const brk = !prev || tag !== 'p' || (para && para.tag !== 'p') || l.page !== prev.page || gap > prev.h * 1.9 || gap < 0;
    if (brk || !para) { flush(); para = { tag, t: l.t }; } else para.t = joinText(para.t, l.t.trim());
    prev = l;
  }
  flush();
  return out.join('');
}
