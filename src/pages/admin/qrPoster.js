// Branded check-in poster (A4, 300 dpi) drawn on a canvas, so the downloaded PNG and the printed page look exactly
// like the preview, with the brand font baked in. Dark = premium look; light = saves ink.

export const POSTER_W = 2480;
export const POSTER_H = 3508;
const EMBER = '#FF5B2E';
const FONT = '-apple-system, BlinkMacSystemFont, Inter, "Helvetica Neue", Arial, sans-serif';
const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

// DUMBBEL mark (dumbbell with a bolt), 64 × 40 units: same shapes as components/Logo.jsx
const MARK_PATHS = [
  'M4 11h0a3 3 0 0 1 3 3v12a3 3 0 0 1-6 0V14a3 3 0 0 1 3-3z',
  'M14.75 3a3.75 3.75 0 0 1 3.75 3.75v26.5a3.75 3.75 0 0 1-7.5 0V6.75A3.75 3.75 0 0 1 14.75 3z',
  'M35.5 4 25 22h7.5l-3.5 14L40.5 17H33l2.5-13z',
  'M49.25 3A3.75 3.75 0 0 1 53 6.75v26.5a3.75 3.75 0 0 1-7.5 0V6.75A3.75 3.75 0 0 1 49.25 3z',
  'M60 11a3 3 0 0 1 3 3v12a3 3 0 0 1-6 0V14a3 3 0 0 1 3-3z',
];

const THEMES = {
  dark: { bg: '#0D0D0F', glow: 'rgba(255,91,46,0.20)', glow2: 'rgba(255,255,255,0.05)', text: '#FFFFFF', sub: '#A1A1A6',
    faint: '#6E6E73', line: 'rgba(255,255,255,0.12)', pill: 'rgba(255,255,255,0.22)', iconBg: '#FFFFFF', iconFg: '#0D0D0F',
    card: '#FFFFFF', cardEdge: null, cardText: '#48484A', shadow: 'rgba(255,91,46,0.28)' },
  light: { bg: '#FFFFFF', glow: 'rgba(255,91,46,0.10)', glow2: 'rgba(0,0,0,0.03)', text: '#111112', sub: '#6E6E73',
    faint: '#86868B', line: '#E3E3E8', pill: '#D2D2D7', iconBg: '#111112', iconFg: '#FFFFFF',
    card: '#FFFFFF', cardEdge: '#E3E3E8', cardText: '#48484A', shadow: 'rgba(0,0,0,0.10)' },
};

function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

function mark(g, x, y, h, color) {   // draws the mark with its 64 × 40 box at (x, y), h tall
  const s = h / 40;
  g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = color;
  for (const d of MARK_PATHS) g.fill(new Path2D(d));
  g.restore();
}

function track(g, px) { if ('letterSpacing' in g) g.letterSpacing = `${px}px`; }

function fit(g, text, weight, size, maxW, family = FONT) {   // largest size ≤ size that fits maxW
  let s = size;
  do { g.font = `${weight} ${s}px ${family}`; if (g.measureText(text).width <= maxW) break; s -= 4; } while (s > 30);
  return s;
}

function wrap(g, text, maxW) {
  const words = text.split(' '); const lines = []; let cur = '';
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}

function loadImage(src) {
  return new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = bad; i.src = src; });
}

export async function fontsReady() {
  try {
    await Promise.all(['600 100px Inter', '500 60px Inter', '400 40px Inter'].map((f) => document.fonts.load(f)));
  } catch { /* system font fallback still looks fine */ }
}

/** svgEl: a rendered <svg> QR (level H). Returns a canvas with the full poster. */
export async function drawPoster(svgEl, { gymName, place, theme = 'dark' }) {
  await fontsReady();
  const T = THEMES[theme] || THEMES.dark;
  const W = POSTER_W, H = POSTER_H, M = 170;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.textBaseline = 'alphabetic';

  // background with a soft ember glow top-right and a faint one bottom-left
  g.fillStyle = T.bg; g.fillRect(0, 0, W, H);
  let rg = g.createRadialGradient(W * 0.92, H * 0.06, 0, W * 0.92, H * 0.06, W * 0.95);
  rg.addColorStop(0, T.glow); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(0, 0, W, H);
  rg = g.createRadialGradient(0, H, 0, 0, H, W * 0.9);
  rg.addColorStop(0, T.glow2); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(0, 0, W, H);

  // brand row: app icon + wordmark, "MEMBER CHECK-IN" tag
  const ic = 156, iy = 160;
  rr(g, M, iy, ic, ic, 42); g.fillStyle = T.iconBg; g.fill();
  mark(g, M + (ic - 56 * 1.6) / 2, iy + (ic - 56) / 2, 56, T.iconFg);
  g.font = `600 100px ${FONT}`; track(g, -3); g.fillStyle = T.text;
  const wx = M + ic + 40, wy = iy + 112;
  g.fillText('Dumbbel', wx, wy);
  const dw = g.measureText('Dumbbel').width;
  g.font = `500 100px ${FONT}`; g.fillStyle = T.sub; g.fillText('.fit', wx + dw, wy);
  track(g, 6); g.font = `500 40px ${MONO}`;
  const tag = 'MEMBER CHECK-IN', tw = g.measureText(tag).width + 80;
  rr(g, W - M - tw, iy + 38, tw, 80, 40); g.strokeStyle = T.pill; g.lineWidth = 3; g.stroke();
  g.fillStyle = T.sub; g.fillText(tag, W - M - tw + 40, iy + 92);

  // headline
  track(g, -10); g.font = `600 240px ${FONT}`; g.fillStyle = T.text;
  g.fillText('Scan to', M - 8, 640);
  g.fillStyle = EMBER; g.fillText('check in.', M - 8, 870);

  // gym name + place
  track(g, -2); g.fillStyle = T.text;
  const name = gymName || 'Your gym';
  fit(g, name, 600, 108, W - 2 * M); g.fillText(name, M, 1035);
  if (place) { track(g, 0); g.font = `400 54px ${FONT}`; g.fillStyle = T.sub; g.fillText(place, M, 1115); }

  // QR card
  const cw = 1540, cx = (W - cw) / 2, cy = 1215, qs = 1300, chh = qs + 120 + 150;
  g.save(); g.shadowColor = T.shadow; g.shadowBlur = 140; g.shadowOffsetY = 30;
  rr(g, cx, cy, cw, chh, 96); g.fillStyle = T.card; g.fill(); g.restore();
  if (T.cardEdge) { rr(g, cx, cy, cw, chh, 96); g.strokeStyle = T.cardEdge; g.lineWidth = 4; g.stroke(); }
  if (svgEl) {
    const xml = new XMLSerializer().serializeToString(svgEl);
    const img = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml));
    g.imageSmoothingEnabled = false;
    g.drawImage(img, cx + (cw - qs) / 2, cy + 120, qs, qs);
    g.imageSmoothingEnabled = true;
  }
  // centre badge: the DUMBBEL mark (QR level H keeps it scannable)
  const bs = 300, bx = cx + cw / 2 - bs / 2, by = cy + 120 + qs / 2 - bs / 2;
  rr(g, bx - 18, by - 18, bs + 36, bs + 36, 78); g.fillStyle = '#FFFFFF'; g.fill();
  rr(g, bx, by, bs, bs, 64); g.fillStyle = '#0D0D0F'; g.fill();
  mark(g, bx + (bs - 120 * 1.6) / 2, by + (bs - 120) / 2, 120, '#FFFFFF');
  track(g, 0); g.font = `500 58px ${FONT}`; g.fillStyle = T.cardText; g.textAlign = 'center';
  g.fillText('Point your phone camera here', W / 2, cy + 120 + qs + 112);
  g.textAlign = 'left';

  // three steps
  const sy = cy + chh + 165, colW = (W - 2 * M) / 3;
  const steps = [['Open your camera', 'Or tap Scan in the DUMBBEL.fit app'], ['Scan the code', 'Sign in once with your mobile number'],
    ['You’re checked in', 'Streak, attendance and plan in one place']];
  steps.forEach(([t, d], i) => {
    const x = M + i * colW;
    g.beginPath(); g.arc(x + 58, sy, 58, 0, Math.PI * 2); g.fillStyle = EMBER; g.fill();
    track(g, 0); g.font = `600 60px ${FONT}`; g.fillStyle = '#FFFFFF'; g.textAlign = 'center';
    g.fillText(String(i + 1), x + 58, sy + 21); g.textAlign = 'left';
    track(g, -1); g.fillStyle = T.text; fit(g, t, 600, 60, colW - 50); g.fillText(t, x, sy + 135);
    track(g, 0); g.font = `400 40px ${FONT}`; g.fillStyle = T.sub;
    wrap(g, d, colW - 70).slice(0, 2).forEach((ln, k) => g.fillText(ln, x, sy + 200 + k * 54));
  });

  // footer
  const fy = H - 150;
  g.fillStyle = T.line; g.fillRect(M, fy - 88, W - 2 * M, 3);
  track(g, 2); g.font = `500 42px ${MONO}`; g.fillStyle = T.faint; g.fillText('dumbbel.fit/member', M, fy);
  track(g, 0); g.font = `500 42px ${FONT}`; g.textAlign = 'right';
  g.fillStyle = T.faint; const pw = g.measureText('Powered by ').width;
  g.fillStyle = T.text; g.fillText('DUMBBEL.fit', W - M, fy);
  const bw = g.measureText('DUMBBEL.fit').width;
  g.fillStyle = T.faint; g.fillText('Powered by ', W - M - bw, fy);
  g.textAlign = 'left';
  void pw;
  return c;
}

/** Just the QR (with the centre mark) on a white square, for screens and messages. */
export async function drawQrOnly(svgEl) {
  const n = 1600, pad = 120, c = document.createElement('canvas'); c.width = n; c.height = n;
  const g = c.getContext('2d'); g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, n, n);
  const img = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svgEl)));
  g.imageSmoothingEnabled = false; g.drawImage(img, pad, pad, n - 2 * pad, n - 2 * pad); g.imageSmoothingEnabled = true;
  const bs = 300, bx = n / 2 - bs / 2;
  rr(g, bx - 18, bx - 18, bs + 36, bs + 36, 78); g.fillStyle = '#FFFFFF'; g.fill();
  rr(g, bx, bx, bs, bs, 64); g.fillStyle = '#0D0D0F'; g.fill();
  mark(g, bx + (bs - 120 * 1.6) / 2, bx + (bs - 120) / 2, 120, '#FFFFFF');
  return c;
}

export function saveCanvas(c, filename) {
  const a = document.createElement('a'); a.download = filename; a.href = c.toDataURL('image/png'); a.click();
}

export function printCanvas(c, title) {
  const w = window.open('', '_blank', 'width=820,height=1100');
  if (!w) return false;
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${title}</title>
<style>@page{size:A4;margin:0}html,body{margin:0;background:#888}img{display:block;width:210mm;height:297mm;margin:0 auto}
@media print{html,body{background:none}}</style></head><body><img src="${c.toDataURL('image/png')}" alt="">
<script>document.querySelector('img').onload=()=>setTimeout(()=>window.print(),150)</script></body></html>`);
  w.document.close();
  return true;
}
