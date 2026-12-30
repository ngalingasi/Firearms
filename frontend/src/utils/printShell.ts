/**
 * printShell.ts — the branding shared by every printed document (currently
 * just invoices): the app logo in the header and a faded "ISO 9001:2015
 * CERTIFIED" watermark centered on the page (text, not an image — there's no
 * ISO certificate graphic on file for this system; swap `watermarkHtml` for
 * an <img> if one is added later, same way CSMIS's letterhead does it).
 */

const abs = (p: string) => `${window.location.origin}${p}`;

export const LOGO_URL = abs('/logo.png');

export const printShellCss = () => `
  @page{size:A4;margin:12mm 15mm}
  *{box-sizing:border-box}
  html,body{background:#fff}
  body{-webkit-print-color-adjust:exact;print-color-adjust:exact;position:relative}
  .wm{position:fixed;top:50%;left:50%;transform:translate(-50%,-50%) rotate(-28deg);
      z-index:0;pointer-events:none;text-align:center;opacity:0.08;white-space:nowrap}
  .wm .l1{font-family:Arial,Helvetica,sans-serif;font-weight:900;font-size:44pt;color:#1b2a4a;letter-spacing:2px}
  .wm .l2{font-family:Arial,Helvetica,sans-serif;font-weight:900;font-size:26pt;color:#1b2a4a;letter-spacing:10px;margin-top:4px}
  .doc{position:relative;z-index:1}
`;

export const watermarkHtml = (line1 = 'ISO 9001:2015', line2 = 'CERTIFIED') => `
  <div class="wm"><div class="l1">${line1}</div><div class="l2">${line2}</div></div>`;

/** Opens a new window with the shared shell (watermark behind, `.doc` wrapper
 *  above) and prints once the window has painted. */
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
