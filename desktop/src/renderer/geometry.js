// 紙研 電腦版 — 紙張與邊界 · 作者:ArchieKUO
export const CM = 96 / 2.54; // 1 公分 = 37.795 px
export const PAGE_SIZES = { // 直式寬高（px, 96dpi）
  A4: [794, 1123], A5: [559, 794], B5: [688, 971], Letter: [816, 1056], Legal: [816, 1344],
};
export const PAGE_LABELS = { A4: 'A4（21 × 29.7 公分）', A5: 'A5（14.8 × 21 公分）', B5: 'B5（18.2 × 25.7 公分）', Letter: 'Letter（21.6 × 27.9 公分）', Legal: 'Legal（21.6 × 35.6 公分）' };
export const MARGIN_PRESETS = {
  normal: { label: '標準', top: 2.54, bottom: 2.54, left: 2.54, right: 2.54 },
  narrow: { label: '窄', top: 1.27, bottom: 1.27, left: 1.27, right: 1.27 },
  moderate: { label: '適中', top: 2.54, bottom: 2.54, left: 1.91, right: 1.91 },
  wide: { label: '寬', top: 2.54, bottom: 2.54, left: 5.08, right: 5.08 },
};
export const cmToPx = cm => Math.round(cm * CM);
export const pxToCm = px => Math.round(px / CM * 100) / 100;
export function defaultSettings() {
  const p = MARGIN_PRESETS.normal;
  return { size: 'A4', orient: 'p', margins: { top: cmToPx(p.top), right: cmToPx(p.right), bottom: cmToPx(p.bottom), left: cmToPx(p.left) }, header: '', footer: '', pageNumbers: true };
}
export function pageGeometry(s) {
  const [pw, ph] = PAGE_SIZES[s.size] || PAGE_SIZES.A4;
  const land = s.orient === 'l';
  const W = land ? ph : pw, H = land ? pw : ph;
  const m = s.margins;
  return { W, H, mt: m.top, mb: m.bottom, ml: m.left, mr: m.right, gap: 28, contentW: W - m.left - m.right, contentH: H - m.top - m.bottom };
}
