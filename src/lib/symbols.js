// Pattern symbols, drawn as vector shapes so they render identically on the
// canvas preview and in the PDF (jsPDF's built-in fonts lack symbol glyphs).

const SHAPES = [
  'disc', 'ring', 'square', 'box', 'tri', 'triO', 'diamond', 'diamondO', 'plus', 'x',
  'triD', 'triDO', 'ringDot', 'boxDot', 'halfBox', 'star', 'vbar', 'hbar', 'ringPlus', 'boxX',
];
// Enough distinct symbols for 90+ colors; every character exists in jsPDF's
// built-in Helvetica (WinAnsi) so it prints correctly.
const LETTERS = [
  ...'ABCDEFGHJKLMNPQRSTUVWXYZ',
  ...'0123456789',
  ...'abdefghjkmnqrtuy',
  ...'#%&@+=?!$*<>~',
  ...'§¶¤£¥©®°±µ¿¡«»',
];

export const SYMBOLS = [...SHAPES.map((s) => ({ shape: s })), ...LETTERS.map((ch) => ({ text: ch }))];

export function symbolFor(i) {
  return SYMBOLS[i % SYMBOLS.length];
}

const tri = (up) => (up ? [[0, -0.46], [0.46, 0.38], [-0.46, 0.38]] : [[0, 0.46], [0.46, -0.38], [-0.46, -0.38]]);
const dia = [[0, -0.5], [0.5, 0], [0, 0.5], [-0.5, 0]];
const sq = (r) => [[-r, -r], [r, -r], [r, r], [-r, r]];
const star = (() => {
  const p = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? 0.21 : 0.5;
    p.push([Math.cos(a) * r, Math.sin(a) * r + 0.04]);
  }
  return p;
})();

/**
 * Draw symbol i centered at (cx,cy) with box size s using adapter `d`:
 * { fillPoly(pts), strokePoly(pts, lw), fillCircle(x,y,r), strokeCircle(x,y,r,lw), line(x1,y1,x2,y2,lw), text(ch,x,y,size) }
 */
export function drawSymbol(d, i, cx, cy, s) {
  const sym = symbolFor(i);
  const lw = Math.max(s * 0.11, 0.15);
  const P = (pts) => pts.map(([x, y]) => [cx + x * s, cy + y * s]);
  if (sym.text) {
    d.text(sym.text, cx, cy, s * 1.05);
    return;
  }
  switch (sym.shape) {
    case 'disc': d.fillCircle(cx, cy, s * 0.42); break;
    case 'ring': d.strokeCircle(cx, cy, s * 0.37, lw); break;
    case 'square': d.fillPoly(P(sq(0.38))); break;
    case 'box': d.strokePoly(P(sq(0.34)), lw); break;
    case 'tri': d.fillPoly(P(tri(true))); break;
    case 'triO': d.strokePoly(P(tri(true).map(([x, y]) => [x * 0.85, y * 0.85])), lw); break;
    case 'triD': d.fillPoly(P(tri(false))); break;
    case 'triDO': d.strokePoly(P(tri(false).map(([x, y]) => [x * 0.85, y * 0.85])), lw); break;
    case 'diamond': d.fillPoly(P(dia)); break;
    case 'diamondO': d.strokePoly(P(dia.map(([x, y]) => [x * 0.85, y * 0.85])), lw); break;
    case 'plus':
      d.line(cx - s * 0.42, cy, cx + s * 0.42, cy, lw * 1.5);
      d.line(cx, cy - s * 0.42, cx, cy + s * 0.42, lw * 1.5);
      break;
    case 'x':
      d.line(cx - s * 0.34, cy - s * 0.34, cx + s * 0.34, cy + s * 0.34, lw * 1.5);
      d.line(cx - s * 0.34, cy + s * 0.34, cx + s * 0.34, cy - s * 0.34, lw * 1.5);
      break;
    case 'ringDot':
      d.strokeCircle(cx, cy, s * 0.38, lw);
      d.fillCircle(cx, cy, s * 0.13);
      break;
    case 'boxDot':
      d.strokePoly(P(sq(0.36)), lw);
      d.fillCircle(cx, cy, s * 0.13);
      break;
    case 'halfBox':
      d.strokePoly(P(sq(0.36)), lw);
      d.fillPoly(P([[-0.36, -0.36], [0, -0.36], [0, 0.36], [-0.36, 0.36]]));
      break;
    case 'star': d.fillPoly(P(star)); break;
    case 'vbar': d.fillPoly(P([[-0.13, -0.45], [0.13, -0.45], [0.13, 0.45], [-0.13, 0.45]])); break;
    case 'hbar': d.fillPoly(P([[-0.45, -0.13], [0.45, -0.13], [0.45, 0.13], [-0.45, 0.13]])); break;
    case 'ringPlus':
      d.strokeCircle(cx, cy, s * 0.4, lw);
      d.line(cx - s * 0.4, cy, cx + s * 0.4, cy, lw);
      d.line(cx, cy - s * 0.4, cx, cy + s * 0.4, lw);
      break;
    case 'boxX':
      d.strokePoly(P(sq(0.38)), lw);
      d.line(cx - s * 0.38, cy - s * 0.38, cx + s * 0.38, cy + s * 0.38, lw);
      d.line(cx - s * 0.38, cy + s * 0.38, cx + s * 0.38, cy - s * 0.38, lw);
      break;
    default: d.fillCircle(cx, cy, s * 0.3);
  }
}

/** Adapter for CanvasRenderingContext2D. */
export function canvasAdapter(ctx, color) {
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  const poly = (pts) => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  };
  return {
    fillPoly(pts) { poly(pts); ctx.fill(); },
    strokePoly(pts, lw) { ctx.lineWidth = lw; poly(pts); ctx.stroke(); },
    fillCircle(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); },
    strokeCircle(x, y, r, lw) { ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke(); },
    line(x1, y1, x2, y2, lw) { ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); },
    text(ch, x, y, size) {
      ctx.font = `700 ${size}px Helvetica, Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ch, x, y + size * 0.04);
    },
  };
}

/** Adapter for jsPDF (units = mm). */
export function pdfAdapter(doc) {
  const toLines = (pts) => {
    const segs = [];
    for (let i = 1; i < pts.length; i++) segs.push([pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]]);
    return segs;
  };
  return {
    fillPoly(pts) { doc.lines(toLines(pts), pts[0][0], pts[0][1], [1, 1], 'F', true); },
    strokePoly(pts, lw) { doc.setLineWidth(lw); doc.lines(toLines(pts), pts[0][0], pts[0][1], [1, 1], 'S', true); },
    fillCircle(x, y, r) { doc.circle(x, y, r, 'F'); },
    strokeCircle(x, y, r, lw) { doc.setLineWidth(lw); doc.circle(x, y, r, 'S'); },
    line(x1, y1, x2, y2, lw) { doc.setLineWidth(lw); doc.line(x1, y1, x2, y2); },
    text(ch, x, y, size) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(size * 2.835); // mm -> pt
      doc.text(ch, x, y, { align: 'center', baseline: 'middle' });
    },
  };
}
