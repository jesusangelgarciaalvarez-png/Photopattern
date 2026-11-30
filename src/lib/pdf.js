// Multi-page PDF generator (jsPDF, all in the browser).
import { jsPDF } from 'jspdf';
import { drawSymbol, pdfAdapter } from './symbols.js';
import { luminance, tint } from './color.js';
import { renderColorImage, renderPbnOutline } from './render.js';
import { finishedSize, fabricToBuy, FABRICS, DRILLS_PER_BAG } from './materials.js';
import { planGridPages, planPbnTiles, pbnSheets } from './layout.js';
import { tileNumberSpots } from './pbn.js';
import { EMPTY } from './quantize.js';

export const PAPERS = { letter: [215.9, 279.4], a4: [210, 297] };
const M = 10; // page margin (mm)
const HEADER = 16;
const FOOTER = 8;
const OVERLAP = 2; // cells repeated from neighbouring pages
const INK = [31, 35, 40];
const MUTED = [110, 115, 120];
const BRAND = [196, 84, 60];

let LOCALE = 'en';
// jsPDF's standard fonts can't draw the narrow no-break space some locales use.
const clean = (s) => s.replace(/[\u202f\u00a0]/g, ' ');
const num = (n) => clean(n.toLocaleString(LOCALE));
const fmt1 = (n) => clean((Math.round(n * 10) / 10).toLocaleString(LOCALE, { minimumFractionDigits: 1, maximumFractionDigits: 1 }));


function watermark(doc, pw, ph, text) {
  doc.saveGraphicsState();
  doc.setGState(new doc.GState({ opacity: 0.16 }));
  doc.setTextColor(...BRAND);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(34);
  for (let y = 40; y < ph + 40; y += 70) {
    doc.text(text, pw / 2, y, { align: 'center', angle: 30 });
  }
  doc.restoreGraphicsState();
}

function footer(doc, pw, ph, t, pageNo, pageCount) {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...MUTED);
  doc.text('photopattern.org', M, ph - M + 3);
  doc.text(t('pdf.pageOf', { n: pageNo, total: pageCount }), pw - M, ph - M + 3, { align: 'right' });
}

function brandHeader(doc, pw, title, subtitle) {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...BRAND);
  doc.text('PhotoPattern', M, M + 4);
  doc.setTextColor(...INK);
  doc.setFontSize(13);
  doc.text(title, M, M + 10.5);
  if (subtitle) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...MUTED);
    doc.text(subtitle, M, M + 15);
  }
  void pw;
}

function swatch(doc, x, y, s, rgb) {
  doc.setFillColor(...rgb);
  doc.setDrawColor(150);
  doc.setLineWidth(0.15);
  doc.rect(x, y, s, s, 'FD');
}

function symbolInk(doc, rgb, style) {
  const fill = style === 'bw' ? [255, 255, 255] : tint(rgb, 0.45);
  const ink = luminance(...fill) < 0.25 ? [255, 255, 255] : INK;
  return { fill, ink };
}

function drawSym(doc, idx, cx, cy, s, ink) {
  doc.setFillColor(...ink);
  doc.setDrawColor(...ink);
  doc.setTextColor(...ink);
  drawSymbol(pdfAdapter(doc), idx, cx, cy, s);
}

function miniMap(doc, x, y, plan, cur) {
  const cell = Math.min(5, 22 / Math.max(plan.nx, plan.ny));
  for (const s of plan.sections) {
    const on = s === cur;
    doc.setFillColor(...(on ? BRAND : [232, 228, 222]));
    doc.setDrawColor(255);
    doc.setLineWidth(0.3);
    doc.rect(x + s.ix * cell, y + s.iy * cell, cell, cell, 'FD');
  }
  return [plan.nx * cell, plan.ny * cell];
}

// ---------------------------------------------------------------- gift page
function giftPage(doc, { pattern, gift, t, pw, ph }) {
  doc.setFillColor(251, 247, 241);
  doc.rect(0, 0, pw, ph, 'F');
  // soft frame
  doc.setDrawColor(...BRAND);
  doc.setLineWidth(0.8);
  doc.roundedRect(14, 14, pw - 28, ph - 28, 6, 6);
  doc.setLineWidth(0.25);
  doc.roundedRect(18, 18, pw - 36, ph - 36, 5, 5);
  // little stitched hearts in the corners
  const heart = (cx, cy, s) => {
    doc.setFillColor(...BRAND);
    doc.circle(cx - s * 0.5, cy, s * 0.55, 'F');
    doc.circle(cx + s * 0.5, cy, s * 0.55, 'F');
    doc.triangle(cx - s * 1.03, cy + s * 0.18, cx + s * 1.03, cy + s * 0.18, cx, cy + s * 1.35, 'F');
  };
  heart(28, 28, 2.4); heart(pw - 28, 28, 2.4); heart(28, ph - 30, 2.4); heart(pw - 28, ph - 30, 2.4);

  doc.setTextColor(...BRAND);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('PhotoPattern', pw / 2, 40, { align: 'center' });
  doc.setTextColor(...INK);
  doc.setFont('times', 'bolditalic');
  doc.setFontSize(30);
  doc.text(t('pdf.giftTitle'), pw / 2, 56, { align: 'center' });

  // picture
  const maxW = pw - 80, maxH = ph * 0.38;
  const ar = pattern.width / pattern.height;
  let iw = maxW, ih = iw / ar;
  if (ih > maxH) { ih = maxH; iw = ih * ar; }
  const px = Math.max(1, Math.round(900 / pattern.width));
  doc.addImage(renderColorImage(pattern, px).toDataURL('image/jpeg', 0.92), 'JPEG', (pw - iw) / 2, 68, iw, ih);
  let y = 68 + ih + 16;

  const line = (label, value) => {
    if (!value?.trim()) return;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(...MUTED);
    doc.text(label.toUpperCase(), pw / 2, y, { align: 'center' });
    doc.setFont('times', 'italic');
    doc.setFontSize(20);
    doc.setTextColor(...INK);
    doc.text(value.trim(), pw / 2, y + 9, { align: 'center' });
    y += 22;
  };
  line(t('pdf.giftFor'), gift.to);
  if (gift.message?.trim()) {
    doc.setFont('times', 'italic');
    doc.setFontSize(14);
    doc.setTextColor(...INK);
    const lines = doc.splitTextToSize(`“${gift.message.trim()}”`, pw - 70);
    doc.text(lines, pw / 2, y + 2, { align: 'center' });
    y += lines.length * 6.5 + 12;
  }
  line(t('pdf.giftFrom'), gift.from);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  doc.text(t('pdf.giftFooter'), pw / 2, ph - 24, { align: 'center' });
}

// ---------------------------------------------------------------- cover
function cover(doc, { pattern, type, materials, t, pw, ph, style, settings = {} }) {
  brandHeader(doc, pw, t(`pdf.coverTitle.${type}`), t('pdf.coverSubtitle'));
  let y = M + HEADER + 4;

  // Reference image
  const isPbn = type === 'pbn';
  const imgMaxW = 92, imgMaxH = 105;
  const ar = pattern.width / pattern.height;
  let iw = imgMaxW, ih = iw / ar;
  if (ih > imgMaxH) { ih = imgMaxH; iw = ih * ar; }
  const px = Math.max(1, Math.round(900 / pattern.width));
  const img = renderColorImage(pattern, px).toDataURL('image/jpeg', 0.92);
  doc.addImage(img, 'JPEG', M, y, iw, ih);
  doc.setDrawColor(200);
  doc.setLineWidth(0.2);
  doc.rect(M, y, iw, ih);

  // Facts
  const fx = M + imgMaxW + 8;
  let fy = y + 3;
  let pagesPos = null;
  const fact = (label, value) => {
    if (value === null) { // placeholder filled in once the page count is known
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...MUTED);
      doc.text(label, fx, fy);
      pagesPos = [fx, fy + 4.6];
      fy += 10.9;
      return;
    }
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(label, fx, fy);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...INK);
    const lines = doc.splitTextToSize(String(value), pw - M - fx);
    doc.text(lines, fx, fy + 4.6);
    fy += 6.5 + lines.length * 4.4;
  };
  const cmIn = (v) => `${fmt1(v.cm[0])} × ${fmt1(v.cm[1])} cm  (${fmt1(v.in[0])} × ${fmt1(v.in[1])} in)`;
  if (isPbn) {
    fact(t('pdf.colors'), String(pattern.palette.length));
    fact(t('pdf.regions'), String(pattern.regions.length));
    fact(t('pdf.pages'), null);
  } else {
    fact(t('pdf.dimensions'), t('pdf.cells', { w: pattern.width, h: pattern.height, unit: t(type === 'diamond' ? 'pdf.drills' : 'pdf.stitches') }));
    const fs = finishedSize(pattern, type, settings);
    const buy = fabricToBuy(pattern, type, settings);
    if (type === 'diamond') {
      fact(t('pdf.canvasSize'), cmIn(fs));
      fact(t('pdf.canvasBuy'), `${buy.cm[0]} × ${buy.cm[1]} cm  (${buy.in[0]} × ${buy.in[1]} in)`);
      fact(t('pdf.colors'), String(pattern.palette.length));
      fact(t('pdf.totalDrills'), num(materials.total));
      fact(t('pdf.bags'), num(materials.bags));
    } else {
      const ct = settings.fabric || 14;
      const others = FABRICS.filter((c) => c !== ct).map((c) => {
        const o = finishedSize(pattern, type, { ...settings, fabric: c });
        return `${c}: ${fmt1(o.cm[0])}×${fmt1(o.cm[1])} cm`;
      }).join(' · ');
      fact(t('pdf.finishedOn', { ct }), `${cmIn(fs)}`);
      fact(t('pdf.fabricBuy'), `${buy.cm[0]} × ${buy.cm[1]} cm  (${buy.in[0]} × ${buy.in[1]} in)`);
      fact(t('pdf.colors'), String(pattern.palette.length));
      fact(t('pdf.totalStitches'), num(materials.total));
      fact(t('pdf.totalSkeins'), num(materials.skeins));
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(...MUTED);
      doc.text(doc.splitTextToSize(t('pdf.otherCounts', { list: others }), pw - M - fx), fx, fy - 1);
      fy += 4;
    }
    fact(t('pdf.pages'), null);
  }
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  const tip = doc.splitTextToSize(t(`pdf.tips.${type}`), pw - M - fx);
  doc.text(tip, fx, fy + 1);
  const bottom = Math.max(y + Math.max(ih, 60), fy + 1 + tip.length * 3.4);

  const extra = legend(doc, { pattern, type, materials, t, pw, ph, y: bottom + 8, style });
  return { extra, pagesPos };
}

// ---------------------------------------------------------------- legend
function legend(doc, { type, materials, t, pw, ph, y, style }) {
  const isPbn = type === 'pbn';
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...INK);
  doc.text(t(isPbn ? 'pdf.paletteTitle' : 'pdf.legendTitle'), M, y);
  y += 3;
  const rows = materials.rows;
  const rowH = isPbn ? 6.4 : 5.4;
  const colGap = 6;
  const cols = isPbn ? 1 : 2;
  const colW = (pw - 2 * M - colGap * (cols - 1)) / cols;
  const pages = [];
  let i = 0;
  let top = y;
  const heading = (x) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...MUTED);
    if (isPbn) {
      doc.text('#', x + 7, top + 3.5);
      doc.text(t('pdf.col.color'), x + 14, top + 3.5);
      doc.text(t('pdf.col.mix'), x + 35, top + 3.5);
      doc.text(t('pdf.col.area'), x + colW, top + 3.5, { align: 'right' });
    } else {
      doc.text(t('pdf.col.symbol'), x + 5, top + 3.5);
      doc.text(t('pdf.col.dmc'), x + 22.5, top + 3.5);
      doc.text(t('pdf.col.name'), x + 33, top + 3.5);
      doc.text(t(type === 'diamond' ? 'pdf.col.drills' : 'pdf.col.stitches'), x + colW - (type === 'diamond' ? 0 : 12), top + 3.5, { align: 'right' });
      if (type !== 'diamond') doc.text(t('pdf.col.skeins'), x + colW, top + 3.5, { align: 'right' });
    }
  };
  while (i < rows.length) {
    const perCol = Math.floor((ph - M - FOOTER - top - 6) / rowH);
    for (let c = 0; c < cols && i < rows.length; c++) {
      const x = M + c * (colW + colGap);
      heading(x);
      let ry = top + 5;
      for (let k = 0; k < perCol && i < rows.length; k++, i++) {
        const r = rows[i];
        if (k % 2 === 0) { doc.setFillColor(247, 245, 241); doc.rect(x, ry, colW, rowH, 'F'); }
        const cy = ry + rowH / 2;
        // checkbox to tick off each color while working
        doc.setDrawColor(140);
        doc.setLineWidth(0.2);
        doc.rect(x + 0.6, cy - 1.6, 3.2, 3.2);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(...INK);
        if (isPbn) {
          doc.setFont('helvetica', 'bold');
          doc.text(String(r.num), x + 7, cy + 1.1);
          swatch(doc, x + 14, ry + 0.9, rowH - 1.8, r.rgb);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7);
          doc.setTextColor(...MUTED);
          doc.text(rgbHex(r.rgb), x + 20.5, cy + 1);
          doc.setFontSize(8);
          doc.setTextColor(...INK);
          const mix = r.recipe.parts.map((p) => t('pdf.parts', { n: p.parts, paint: t(`paints.${p.paint}`) })).join(' + ');
          doc.text(doc.splitTextToSize(mix, colW - 53)[0], x + 35, cy + 1.1);
          doc.text(`${fmt1(r.pct)}%`, x + colW, cy + 1.1, { align: 'right' });
        } else {
          // symbol box as printed on the chart
          const { fill, ink } = symbolInk(doc, r.rgb, style);
          doc.setFillColor(...fill);
          doc.setDrawColor(150);
          doc.setLineWidth(0.15);
          doc.rect(x + 5, ry + 0.6, rowH - 1.2, rowH - 1.2, 'FD');
          drawSym(doc, r.index, x + 5 + (rowH - 1.2) / 2, cy, (rowH - 1.2) * 0.72, ink);
          swatch(doc, x + 11.5, ry + 0.6, rowH - 1.2, r.rgb);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(8);
          doc.setTextColor(...INK);
          doc.text(r.code, x + 22.5, cy + 1.1);
          doc.setFont('helvetica', 'normal');
          const nameW = colW - 33 - (type === 'diamond' ? 14 : 26);
          doc.text(doc.splitTextToSize(r.name, nameW)[0], x + 33, cy + 1.1);
          if (type === 'diamond') {
            doc.text(num(r.drills), x + colW, cy + 1.1, { align: 'right' });
          } else {
            doc.text(num(r.count), x + colW - 12, cy + 1.1, { align: 'right' });
            doc.text(String(r.skeins), x + colW, cy + 1.1, { align: 'right' });
          }
        }
        ry += rowH;
      }
    }
    if (i < rows.length) {
      pages.push(true);
      doc.addPage();
      brandHeader(doc, pw, t(isPbn ? 'pdf.paletteTitle' : 'pdf.legendTitle'), t('pdf.continued'));
      top = M + HEADER + 4;
    }
  }
  // Shopping note
  let endY = top + 5 + Math.min(rows.length, Math.floor((ph - M - FOOTER - top - 6) / rowH)) * rowH + 6;
  if (isPbn && materials.paints && endY < ph - M - FOOTER - 12) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...INK);
    doc.text(t('pdf.shoppingPaints'), M, endY);
    doc.setFont('helvetica', 'normal');
    doc.text(materials.paints.map((p) => t(`paints.${p.id}`)).join(' · '), M, endY + 4.5);
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(t('pdf.mixNote'), M, endY + 9);
  } else if (!isPbn && endY < ph - M - FOOTER - 8) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(doc.splitTextToSize(t(type === 'diamond' ? 'pdf.drillNote' : 'pdf.skeinNote'), pw - 2 * M), M, endY);
  }
  return pages.length; // extra legend pages added
}

const rgbHex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();

// ---------------------------------------------------------------- grid pages
function gridPage(doc, { pattern, plan, sec, t, pw, ph, style, pageNoOf, large }) {
  const { width: W, height: H, indices, palette } = pattern;
  const single = plan.sections.length === 1;
  const ov = single ? 0 : OVERLAP;
  const cL = Math.max(0, sec.c0 - ov), cR = Math.min(W, sec.c1 + ov);
  const rT = Math.max(0, sec.r0 - ov), rB = Math.min(H, sec.r1 + ov);
  const ncols = cR - cL, nrows = rB - rT;
  const label = 9; // room for numbers / join marks
  const availW = pw - 2 * M - 2 * label;
  const availH = ph - 2 * M - HEADER - FOOTER - 2 * label;
  const cell = Math.min(availW / ncols, availH / nrows, large ? 8 : 6);
  const gw = ncols * cell, gh = nrows * cell;
  const ox = (pw - gw) / 2;
  const oy = M + HEADER + label + (availH - gh) / 2;

  const secName = String.fromCharCode(65 + sec.iy) + (sec.ix + 1);
  brandHeader(
    doc, pw,
    single ? t('pdf.chart') : t('pdf.section', { name: secName }),
    t('pdf.range', { c0: sec.c0 + 1, c1: sec.c1, r0: sec.r0 + 1, r1: sec.r1 }) + (single ? '' : '   ·   ' + t('pdf.overlapNote')),
  );
  if (!single) {
    const [mw] = miniMap(doc, pw - M - 24, M + 1, plan, sec);
    void mw;
  }

  const ink = palette.map((p) => symbolInk(doc, p.rgb, style));
  // cells
  for (let r = rT; r < rB; r++) {
    for (let c = cL; c < cR; c++) {
      const idx = indices[r * W + c];
      if (idx === EMPTY) continue;
      const x = ox + (c - cL) * cell, y = oy + (r - rT) * cell;
      const outside = c < sec.c0 || c >= sec.c1 || r < sec.r0 || r >= sec.r1;
      const { fill, ink: k } = ink[idx];
      if (style !== 'bw') {
        doc.setFillColor(...(outside ? tint(fill, 0.55) : fill));
        doc.rect(x, y, cell, cell, 'F');
      }
      const symInk = outside ? [160, 160, 160] : k;
      drawSym(doc, idx, x + cell / 2, y + cell / 2, cell * 0.7, symInk);
    }
  }
  // overlap shading for B/W
  if (style === 'bw' && !single) {
    doc.saveGraphicsState();
    doc.setGState(new doc.GState({ opacity: 0.12 }));
    doc.setFillColor(120, 120, 120);
    const ix0 = ox + (sec.c0 - cL) * cell, ix1 = ox + (sec.c1 - cL) * cell;
    const iy0 = oy + (sec.r0 - rT) * cell, iy1 = oy + (sec.r1 - rT) * cell;
    if (ix0 > ox) doc.rect(ox, oy, ix0 - ox, gh, 'F');
    if (ix1 < ox + gw) doc.rect(ix1, oy, ox + gw - ix1, gh, 'F');
    if (iy0 > oy) doc.rect(ix0, oy, ix1 - ix0, iy0 - oy, 'F');
    if (iy1 < oy + gh) doc.rect(ix0, iy1, ix1 - ix0, oy + gh - iy1, 'F');
    doc.restoreGraphicsState();
  }
  // grid lines
  for (let c = cL; c <= cR; c++) {
    const x = ox + (c - cL) * cell;
    const major = c % 10 === 0;
    doc.setDrawColor(...(major ? [40, 40, 40] : [175, 175, 175]));
    doc.setLineWidth(major ? 0.35 : 0.08);
    doc.line(x, oy, x, oy + gh);
  }
  for (let r = rT; r <= rB; r++) {
    const y = oy + (r - rT) * cell;
    const major = r % 10 === 0;
    doc.setDrawColor(...(major ? [40, 40, 40] : [175, 175, 175]));
    doc.setLineWidth(major ? 0.35 : 0.08);
    doc.line(ox, y, ox + gw, y);
  }
  // section boundary (join line)
  if (!single) {
    doc.setDrawColor(...BRAND);
    doc.setLineWidth(0.5);
    doc.setLineDashPattern([1.2, 0.8], 0);
    const x0 = ox + (sec.c0 - cL) * cell, x1 = ox + (sec.c1 - cL) * cell;
    const y0 = oy + (sec.r0 - rT) * cell, y1 = oy + (sec.r1 - rT) * cell;
    doc.rect(x0, y0, x1 - x0, y1 - y0);
    doc.setLineDashPattern([], 0);
  }
  // numbers every 10 (all four sides)
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(...INK);
  for (let c = cL; c <= cR; c++) {
    if (c % 10 !== 0 || c === 0) continue;
    const x = ox + (c - cL) * cell;
    doc.text(String(c), x, oy - 1.4, { align: 'center' });
    doc.text(String(c), x, oy + gh + 3.4, { align: 'center' });
  }
  for (let r = rT; r <= rB; r++) {
    if (r % 10 !== 0 || r === 0) continue;
    const y = oy + (r - rT) * cell + 0.9;
    doc.text(String(r), ox - 1.2, y, { align: 'right' });
    doc.text(String(r), ox + gw + 1.2, y);
  }
  // center markers (classic cross-stitch arrows)
  const midC = Math.floor(W / 2), midR = Math.floor(H / 2);
  doc.setFillColor(...BRAND);
  if (midC >= cL && midC < cR) {
    const x = ox + (midC - cL + 0.5) * cell;
    doc.triangle(x - 1.3, oy - 4.6, x + 1.3, oy - 4.6, x, oy - 2.9, 'F');
    doc.triangle(x - 1.3, oy + gh + 4.6, x + 1.3, oy + gh + 4.6, x, oy + gh + 2.9, 'F');
  }
  if (midR >= rT && midR < rB) {
    const y = oy + (midR - rT + 0.5) * cell;
    doc.triangle(ox - 5.2, y - 1.3, ox - 5.2, y + 1.3, ox - 3.5, y, 'F');
    doc.triangle(ox + gw + 5.2, y - 1.3, ox + gw + 5.2, y + 1.3, ox + gw + 3.5, y, 'F');
  }
  // join marks: neighbouring page numbers
  if (!single) {
    const find = (ix, iy) => plan.sections.find((s) => s.ix === ix && s.iy === iy);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...BRAND);
    const n = {
      left: find(sec.ix - 1, sec.iy), right: find(sec.ix + 1, sec.iy),
      up: find(sec.ix, sec.iy - 1), down: find(sec.ix, sec.iy + 1),
    };
    const p = (s) => t('pdf.joinPage', { n: pageNoOf(s) });
    const midY = oy + gh / 2, midX = ox + gw / 2;
    // Placed outside the row/column numbers so nothing overlaps.
    if (n.left) doc.text('« ' + p(n.left), ox - 6.6, midY + 12, { angle: 90 });
    if (n.right) doc.text(p(n.right) + ' »', ox + gw + 8.4, midY + 12, { angle: 90 });
    if (n.up) doc.text('^ ' + p(n.up), midX + 14, oy - 5.4);
    if (n.down) doc.text('v ' + p(n.down), midX + 14, oy + gh + 7.6);
  }
}

// ---------------------------------------------------------------- PBN pages
function pbnPage(doc, { pattern, tile, t, pw, ph, plan, large }) {
  const { rect, ix, iy } = tile;
  const availW = pw - 2 * M, availH = ph - 2 * M - HEADER - FOOTER;
  const mmPerPx = Math.min(availW / rect.w, availH / rect.h);
  const gw = rect.w * mmPerPx, gh = rect.h * mmPerPx;
  const ox = (pw - gw) / 2, oy = M + HEADER + (availH - gh) / 2;
  const single = plan.n === 1;
  brandHeader(doc, pw, single ? t('pdf.pbnSheet') : t('pdf.section', { name: String.fromCharCode(65 + iy) + (ix + 1) }), single ? t('pdf.pbnHint') : t('pdf.pbnJoin'));
  if (!single) {
    const fake = { nx: plan.n, ny: plan.ny, sections: plan.tiles.map((x) => ({ ix: x.ix, iy: x.iy })) };
    miniMap(doc, pw - M - 24, M + 1, fake, fake.sections.find((s) => s.ix === ix && s.iy === iy));
  }
  const dpiScale = Math.min(8, Math.max(3, ((gw / 25.4) * 220) / rect.w));
  const raster = renderPbnOutline(pattern, rect, dpiScale);
  doc.addImage(raster.toDataURL('image/png'), 'PNG', ox, oy, gw, gh, undefined, 'FAST');
  doc.setDrawColor(120);
  doc.setLineWidth(0.25);
  doc.rect(ox, oy, gw, gh);
  // numbers (vector, crisp)
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(70, 70, 70);
  for (const r of tileNumberSpots(pattern, rect)) {
    const sizeMm = large ? Math.max(2.4, Math.min(4.6, r.r * mmPerPx * 1.1)) : Math.max(1.5, Math.min(3.6, r.r * mmPerPx * 0.95));
    doc.setFontSize(sizeMm * 2.835);
    doc.text(String(r.color + 1), ox + (r.x - rect.x) * mmPerPx, oy + (r.y - rect.y) * mmPerPx, { align: 'center', baseline: 'middle' });
  }
  // overlap strips (glue area) on right / bottom
  if (tile.ovR || tile.ovB) {
    doc.saveGraphicsState();
    doc.setGState(new doc.GState({ opacity: 0.14 }));
    doc.setFillColor(...BRAND);
    if (tile.ovR) doc.rect(ox + gw - tile.ovR * mmPerPx, oy, tile.ovR * mmPerPx, gh, 'F');
    if (tile.ovB) doc.rect(ox, oy + gh - tile.ovB * mmPerPx, gw, tile.ovB * mmPerPx, 'F');
    doc.restoreGraphicsState();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(...BRAND);
    if (tile.ovR) doc.text(t('pdf.glue'), ox + gw - (tile.ovR * mmPerPx) / 2 + 1, oy + gh / 2, { angle: 90, align: 'center' });
    if (tile.ovB) doc.text(t('pdf.glue'), ox + gw / 2, oy + gh - (tile.ovB * mmPerPx) / 2 + 1, { align: 'center' });
  }
}

/**
 * Build the PDF. Returns a Blob.
 * opts: { pattern, type, size, materials, paper, style:'color'|'bw', paid, t }
 */
export async function generatePdf(opts) {
  const { pattern, type, settings = {}, paper = 'letter', style = 'color', paid, t, lang = 'en', gift = null } = opts;
  LOCALE = lang;
  const [pw, ph] = PAPERS[paper] || PAPERS.letter;
  const doc = new jsPDF({ unit: 'mm', format: paper === 'a4' ? 'a4' : 'letter', compress: true });
  doc.setProperties({ title: `PhotoPattern – ${t(`settings.types.${type}.name`)}`, creator: 'PhotoPattern (photopattern.org)' });

  const isPbn = type === 'pbn';
  const large = !!settings.largePrint;
  const gridPlan = isPbn ? null : planGridPages(pattern.width, pattern.height, large);
  const pbnPlan = isPbn ? planPbnTiles(pattern.width, pattern.height, pbnSheets(settings)) : null;

  let giftPages = 0;
  if (gift) {
    giftPage(doc, { pattern, gift, t, pw, ph });
    doc.addPage();
    giftPages = 1;
  }
  const coverPageNo = doc.getNumberOfPages();
  const { extra, pagesPos } = cover(doc, { ...opts, settings, materials: opts.materials, pw, ph, style });
  const coverPages = giftPages + 1 + extra;

  if (isPbn) {
    for (const tile of pbnPlan.tiles) {
      doc.addPage();
      pbnPage(doc, { pattern, tile, t, pw, ph, plan: pbnPlan, large });
      await new Promise((r) => setTimeout(r, 0));
    }
  } else {
    const pageNoOf = (s) => coverPages + 1 + gridPlan.sections.indexOf(s);
    for (const sec of gridPlan.sections) {
      doc.addPage();
      gridPage(doc, { pattern, plan: gridPlan, sec, t, pw, ph, style, pageNoOf, large });
      await new Promise((r) => setTimeout(r, 0));
    }
  }
  const total = doc.getNumberOfPages();
  if (pagesPos) {
    doc.setPage(coverPageNo);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...INK);
    doc.text(String(total), pagesPos[0], pagesPos[1]);
  }
  for (let p = 1; p <= total; p++) {
    doc.setPage(p);
    if (!(gift && p === 1)) footer(doc, pw, ph, t, p, total);
    if (!paid) watermark(doc, pw, ph, t('pdf.watermark'));
  }
  return doc.output('blob');
}
