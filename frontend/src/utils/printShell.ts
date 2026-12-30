/**
 * printShell.ts — the branding shared by every printed document (currently
 * just invoices): coat of arms + TPFCS logo in the header (same images and
 * layout as CSMIS's letterhead — see Bandari-tpfcs/VibaruaDashboard/src/utils/letterhead.ts),
 * and CSMIS's own ISO watermark image centered on the page.
 */

const abs = (p: string) => `${window.location.origin}${p}`;

export const BRANDING = {
  coat: abs('/images/branding/coat-of-arms.png'),
  tpfcsLogo: abs('/images/branding/tpfcs-logo.png'),
  // Same watermark CSMIS prints: the TPFCS seal + "ISO 9001:2015 Certified"
  // baked into one image, already faded — no CSS opacity needed on top of it.
  watermark: abs('/images/branding/watermark-iso.png'),
} as const;

// Fixed government letterhead text — same three lines CSMIS prints (see
// Bandari-tpfcs/VibaruaDashboard/src/utils/letterhead.ts LETTERHEAD_LINES).
// Not operator-configurable: this identifies the corporation sole itself,
// same on every system under it.
export const LETTERHEAD_LINES = [
  'THE UNITED REPUBLIC OF TANZANIA',
  'MINISTRY OF HOME AFFAIRS',
  'TANZANIA POLICE FORCE CORPORATION SOLE',
] as const;

export const printShellCss = () => `
  @page{size:A4;margin:12mm 15mm}
  *{box-sizing:border-box}
  html,body{background:#fff}
  body{-webkit-print-color-adjust:exact;print-color-adjust:exact;position:relative}
  .wm{position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);
      width:140mm;z-index:5;pointer-events:none}
  .wm img{width:100%;display:block}
  .op-header{display:flex;align-items:center;justify-content:space-between;gap:14px;margin-bottom:10px}
  .op-header img.brand-logo{width:20mm;height:20mm;object-fit:contain;flex-shrink:0}
  .op-header .op-text{flex:1;text-align:center;font-family:Arial,Helvetica,sans-serif;color:#000;line-height:1.4}
  .op-header .lh-line{font-weight:700;margin:0}
  .op-header .lh-line:first-child{font-size:13pt}
  .op-header .lh-line:not(:first-child){font-size:11pt}
`;

export const watermarkHtml = () => `<div class="wm"><img src="${BRANDING.watermark}" alt="" /></div>`;

const letterheadLinesHtml = () => LETTERHEAD_LINES.map((l) => `<div class="lh-line">${l}</div>`).join('');

/** Coat of arms (left) · the fixed government letterhead text, plus whatever
 *  operator-specific subtitle is passed in (center) · TPFCS logo (right). */
export const brandedHeaderHtml = (subtitleHtml = '') => `
  <div class="op-header">
    <img class="brand-logo" src="${BRANDING.coat}" alt="Coat of Arms" />
    <div class="op-text">${letterheadLinesHtml()}${subtitleHtml}</div>
    <img class="brand-logo" src="${BRANDING.tpfcsLogo}" alt="TPFCS" />
  </div>`;

/** Opens a new window with the shared shell (watermark over the content, same
 *  as CSMIS) and prints once the window has painted. */
export function openBrandedPrint(opts: { title: string; body: string; css?: string; features?: string }) {
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${opts.title}</title>
  <style>${opts.css ?? ''}${printShellCss()}</style></head><body>
  ${watermarkHtml()}
  <div class="doc">${opts.body}</div>
  </body></html>`;

  const w = window.open('', '_blank', opts.features);
  if (!w) return;
  w.document.open(); w.document.write(html); w.document.close();
  w.onload = () => { w.focus(); w.print(); };
}
