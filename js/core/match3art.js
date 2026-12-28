// The pieces of the two match-3 games, drawn from code. Every colour has its own shape too, so
// the pieces can be told apart without seeing the colours.
import { rrect, shade } from './ui.js';

const TAU = Math.PI * 2;
const poly = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
const ring = (n, r, turn = 0, sy = 1) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU + turn; return [Math.cos(a) * r, Math.sin(a) * r * sy]; });

// Fills the current path like a glossy sweet.
function candy(g, color, r) {
  const grad = g.createRadialGradient(-r * 0.35, -r * 0.45, r * 0.1, 0, 0, r * 1.25);
  grad.addColorStop(0, shade(color, 0.45));
  grad.addColorStop(0.45, color);
  grad.addColorStop(1, shade(color, -0.38));
  g.fillStyle = grad;
  g.fill();
  g.lineWidth = r * 0.07;
  g.strokeStyle = shade(color, -0.5);
  g.stroke();
}
function shine(g, x, y, w, h, turn = -0.5) {
  g.fillStyle = 'rgba(255,255,255,0.62)';
  g.beginPath();
  g.ellipse(x, y, w, h, turn, 0, TAU);
  g.fill();
}

const CANDY = [
  { color: '#e8303f', draw(g, r, c) {                         // heart
    g.beginPath();
    g.moveTo(0, r * 0.85);
    g.bezierCurveTo(-r * 1.35, -r * 0.05, -r * 0.8, -r * 1.05, 0, -r * 0.42);
    g.bezierCurveTo(r * 0.8, -r * 1.05, r * 1.35, -r * 0.05, 0, r * 0.85);
    candy(g, c, r);
    shine(g, -r * 0.42, -r * 0.38, r * 0.2, r * 0.12);
  } },
  { color: '#ff8a1f', draw(g, r, c) {                         // doughnut
    g.beginPath(); g.arc(0, 0, r * 0.86, 0, TAU); g.moveTo(r * 0.28, 0); g.arc(0, 0, r * 0.28, 0, TAU, true);
    candy(g, c, r);
    g.lineCap = 'round';
    g.lineWidth = r * 0.11;
    ['#fff', '#ffe14d', '#7a2b00', '#fff', '#ffe14d', '#7a2b00'].forEach((k, i) => {
      const a = (i / 6) * TAU + 0.4, x = Math.cos(a) * r * 0.57, y = Math.sin(a) * r * 0.57;
      g.strokeStyle = k;
      g.beginPath(); g.moveTo(x - Math.cos(a * 2) * r * 0.09, y - Math.sin(a * 2) * r * 0.09); g.lineTo(x + Math.cos(a * 2) * r * 0.09, y + Math.sin(a * 2) * r * 0.09); g.stroke();
    });
  } },
  { color: '#ffd21f', draw(g, r, c) {                         // star
    const pts = Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU - Math.PI / 2, k = i % 2 ? r * 0.52 : r * 0.98; return [Math.cos(a) * k, Math.sin(a) * k + r * 0.06]; });
    g.lineJoin = 'round';
    poly(g, pts);
    candy(g, c, r);
    shine(g, -r * 0.24, -r * 0.24, r * 0.17, r * 0.1);
  } },
  { color: '#2fb944', draw(g, r, c) {                         // gumdrop
    g.beginPath();
    g.moveTo(-r * 0.82, r * 0.5);
    g.bezierCurveTo(-r * 0.75, -r * 1.2, r * 0.75, -r * 1.2, r * 0.82, r * 0.5);
    g.quadraticCurveTo(r * 0.8, r * 0.78, r * 0.5, r * 0.78);
    g.lineTo(-r * 0.5, r * 0.78);
    g.quadraticCurveTo(-r * 0.8, r * 0.78, -r * 0.82, r * 0.5);
    candy(g, c, r);
    g.fillStyle = 'rgba(255,255,255,0.75)';
    for (const [x, y] of [[-0.3, 0.1], [0.12, -0.28], [0.42, 0.25], [-0.02, 0.45], [-0.5, 0.45], [0.3, -0.02]]) { g.beginPath(); g.arc(x * r, y * r, r * 0.055, 0, TAU); g.fill(); }
    shine(g, -r * 0.28, -r * 0.38, r * 0.2, r * 0.11, -0.7);
  } },
  { color: '#2f7bf0', draw(g, r, c) {                         // striped round mint
    g.beginPath(); g.arc(0, 0, r * 0.86, 0, TAU);
    candy(g, c, r);
    g.fillStyle = 'rgba(255,255,255,0.82)';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(Math.cos(a + 0.55) * r * 0.45, Math.sin(a + 0.55) * r * 0.45, Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78);
      g.arc(0, 0, r * 0.78, a, a + 0.5);
      g.quadraticCurveTo(Math.cos(a + 1.05) * r * 0.45, Math.sin(a + 1.05) * r * 0.45, 0, 0);
      g.fill();
    }
  } },
  { color: '#a63df0', draw(g, r, c) {                         // sweet in a twisted wrapper
    g.lineJoin = 'round';
    for (const d of [-1, 1]) {
      poly(g, [[d * r * 0.5, 0], [d * r * 1.02, -r * 0.48], [d * r * 0.88, 0], [d * r * 1.02, r * 0.48]]);
      candy(g, shade(c, 0.2), r);
    }
    g.beginPath(); g.ellipse(0, 0, r * 0.66, r * 0.56, 0, 0, TAU);
    candy(g, c, r);
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.lineWidth = r * 0.1;
    g.beginPath(); g.moveTo(-r * 0.12, -r * 0.48); g.quadraticCurveTo(r * 0.12, 0, -r * 0.12, r * 0.48); g.stroke();
    shine(g, -r * 0.32, -r * 0.22, r * 0.14, r * 0.09);
  } },
];

// A cut stone: the outline, a flat top, and a facet from each edge to the top.
function stone(g, color, r, pts, top) {
  const n = pts.length;
  g.lineJoin = 'round';
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const ang = Math.atan2(a[1] + b[1], a[0] + b[0]);
    poly(g, [a, b, [b[0] * top, b[1] * top], [a[0] * top, a[1] * top]]);
    g.fillStyle = shade(color, Math.cos(ang + 2.2) * 0.42 - 0.06);      // light from the top left
    g.fill();
  }
  const flat = pts.map(([x, y]) => [x * top, y * top]);
  const grad = g.createLinearGradient(-r * 0.5, -r * 0.6, r * 0.5, r * 0.6);
  grad.addColorStop(0, shade(color, 0.6));
  grad.addColorStop(0.5, shade(color, 0.12));
  grad.addColorStop(1, shade(color, -0.12));
  poly(g, flat);
  g.fillStyle = grad;
  g.fill();
  g.lineWidth = r * 0.035;
  g.strokeStyle = 'rgba(255,255,255,0.5)';
  g.stroke();
  poly(g, pts);
  g.lineWidth = r * 0.07;
  g.strokeStyle = shade(color, -0.55);
  g.stroke();
  g.fillStyle = '#fff';
  const [x, y] = [-r * 0.36, -r * 0.4], k = r * 0.16;
  poly(g, [[x, y - k], [x + k * 0.25, y - k * 0.25], [x + k, y], [x + k * 0.25, y + k * 0.25], [x, y + k], [x - k * 0.25, y + k * 0.25], [x - k, y], [x - k * 0.25, y - k * 0.25]]);
  g.fill();
}
const cut = (w, h, c) => [[-w, -h + c], [-w + c, -h], [w - c, -h], [w, -h + c], [w, h - c], [w - c, h], [-w + c, h], [-w, h - c]];

const JEWEL = [
  { color: '#e0243c', draw: (g, r, c) => stone(g, c, r, cut(r * 0.8, r * 0.8, r * 0.25), 0.58) },          // square ruby
  { color: '#f5791d', draw: (g, r, c) => stone(g, c, r, ring(6, r * 0.95), 0.56) },                          // six-sided amber
  { color: '#f7c81e', draw: (g, r, c) => stone(g, c, r, [[0, -r * 0.92], [r * 0.98, r * 0.72], [-r * 0.98, r * 0.72]], 0.45) }, // triangle topaz
  { color: '#17a865', draw: (g, r, c) => stone(g, c, r, cut(r * 0.62, r * 0.92, r * 0.28), 0.6) },          // tall emerald
  { color: '#2878ee', draw: (g, r, c) => stone(g, c, r, [[0, -r], [r * 0.82, 0], [0, r], [-r * 0.82, 0]], 0.5) },   // sapphire on its point
  { color: '#e6e9f5', draw: (g, r, c) => stone(g, c, r, ring(12, r * 0.9, 0.26), 0.55) },                    // round diamond
];

export const ART = { candy: CANDY, jewel: JEWEL };
export const RAINBOW = ['#ff4d5e', '#ff9a3d', '#ffd93d', '#43d17a', '#4aa3ff', '#b06bff'];

// Draws one piece in a circle of radius r around the origin.
function piece(g, theme, gem, r) {
  if (gem.s === 'item') { (theme === 'candy' ? cherries : key)(g, r); return; }
  if (gem.s === 'r') {
    g.save();
    if (theme === 'candy') {
      g.beginPath(); g.arc(0, 0, r * 0.88, 0, TAU);
      candy(g, '#5a3423', r);
      RAINBOW.concat(RAINBOW).forEach((c, i) => {
        const a = i * 2.4, d = r * 0.2 * Math.sqrt(i + 0.6);
        g.fillStyle = c;
        g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, r * 0.13, 0, TAU); g.fill();
      });
    } else {
      const pts = ring(12, r * 0.95, 0.26);
      pts.forEach((p, i) => { poly(g, [[0, 0], p, pts[(i + 1) % 12]]); g.fillStyle = shade(RAINBOW[Math.floor(i / 2)], i % 2 ? 0.25 : 0); g.fill(); });
      poly(g, pts);
      g.lineWidth = r * 0.08; g.strokeStyle = '#fff'; g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.85)';
      g.beginPath(); g.arc(0, 0, r * 0.22, 0, TAU); g.fill();
    }
    g.restore();
    return;
  }
  const art = ART[theme][gem.c];
  if (gem.s === 'b') {                                        // a glow all around
    g.save();
    g.lineWidth = r * 0.2;
    g.strokeStyle = shade(art.color, -0.25);
    g.beginPath(); g.arc(0, 0, r * 0.98, 0, TAU); g.stroke();
    g.setLineDash([r * 0.3, r * 0.24]);
    g.lineWidth = r * 0.13;
    g.strokeStyle = '#fff';
    g.beginPath(); g.arc(0, 0, r * 0.98, 0, TAU); g.stroke();
    g.restore();
  }
  g.save();
  if (gem.s === 'b') g.scale(0.8, 0.8);
  art.draw(g, r, art.color);
  g.restore();
  if (gem.s === 'h' || gem.s === 'v' || gem.s === 'x') {      // arrows the way it will clear
    const dirs = { h: [0, 2], v: [1, 3], x: [0.5, 1.5, 2.5, 3.5] }[gem.s];
    for (const d of dirs) {
      g.save();
      g.rotate((d * Math.PI) / 2);
      g.lineCap = g.lineJoin = 'round';
      for (const [w, c] of [[0.3, 'rgba(20,20,40,0.75)'], [0.15, '#fff']]) {
        g.lineWidth = r * w;
        g.strokeStyle = c;
        g.beginPath(); g.moveTo(r * 0.1, 0); g.lineTo(r * 0.86, 0); g.moveTo(r * 0.58, -r * 0.27); g.lineTo(r * 0.88, 0); g.lineTo(r * 0.58, r * 0.27); g.stroke();
      }
      g.restore();
    }
  }
}

function cherries(g, r) {
  g.lineCap = 'round';
  g.lineWidth = r * 0.1;
  g.strokeStyle = '#4b8b2b';
  g.beginPath(); g.moveTo(-r * 0.4, r * 0.3); g.quadraticCurveTo(-r * 0.2, -r * 0.5, r * 0.2, -r * 0.82); g.quadraticCurveTo(r * 0.35, -r * 0.3, r * 0.42, r * 0.25); g.stroke();
  g.beginPath(); g.ellipse(r * 0.52, -r * 0.72, r * 0.34, r * 0.16, 0.3, 0, TAU); g.fillStyle = '#5fbf3a'; g.fill();
  for (const [x, y] of [[-0.42, 0.42], [0.42, 0.36]]) {
    g.save(); g.translate(x * r, y * r);
    g.beginPath(); g.arc(0, 0, r * 0.42, 0, TAU);
    candy(g, '#d3122e', r * 0.45);
    shine(g, -r * 0.14, -r * 0.16, r * 0.1, r * 0.06);
    g.restore();
  }
}

function key(g, r) {
  g.save();
  g.rotate(-Math.PI / 4);
  g.lineCap = g.lineJoin = 'round';
  for (const [w, c] of [[0.36, '#7a4a00'], [0.22, '#ffcf3f']]) {
    g.lineWidth = r * w;
    g.strokeStyle = c;
    g.beginPath(); g.arc(-r * 0.48, 0, r * 0.32, 0, TAU);
    g.moveTo(-r * 0.14, 0); g.lineTo(r * 0.85, 0);
    g.moveTo(r * 0.8, 0); g.lineTo(r * 0.8, r * 0.34);
    g.moveTo(r * 0.45, 0); g.lineTo(r * 0.45, r * 0.28);
    g.stroke();
  }
  g.restore();
}

// Blocks fill a cell: frosting for sweets, stone for jewels. Drawn in a square of side c.
function block(g, theme, layers, c) {
  const m = c * 0.05;
  rrect(g, m, m, c - m * 2, c - m * 2, c * 0.18);
  const grad = g.createLinearGradient(0, 0, 0, c);
  const [a, b, line] = theme === 'candy' ? ['#fff7fb', '#f3bcd6', '#c97fa4'] : ['#a9b0c4', '#5f6780', '#363c50'];
  grad.addColorStop(0, a); grad.addColorStop(1, b);
  g.fillStyle = grad; g.fill();
  g.lineWidth = c * 0.05; g.strokeStyle = line; g.stroke();
  g.lineCap = 'round';
  g.lineWidth = c * 0.05;
  if (theme === 'candy') {
    g.beginPath();
    for (let k = 0; k < 3; k++) { g.moveTo(c * 0.24, c * (0.3 + k * 0.2)); g.quadraticCurveTo(c * 0.38, c * (0.2 + k * 0.2), c * 0.5, c * (0.3 + k * 0.2)); g.quadraticCurveTo(c * 0.62, c * (0.4 + k * 0.2), c * 0.76, c * (0.3 + k * 0.2)); }
    g.stroke();
  } else {
    g.beginPath(); g.moveTo(c * 0.1, c * 0.5); g.lineTo(c * 0.9, c * 0.5); g.moveTo(c * 0.38, c * 0.12); g.lineTo(c * 0.38, c * 0.5); g.moveTo(c * 0.65, c * 0.5); g.lineTo(c * 0.65, c * 0.88); g.stroke();
  }
  if (layers > 1) {
    g.lineWidth = c * 0.09;
    g.strokeStyle = theme === 'candy' ? '#e0559a' : '#ffcf3f';
    rrect(g, c * 0.14, c * 0.14, c * 0.72, c * 0.72, c * 0.12);
    g.stroke();
  }
}

// What lies behind the pieces: jelly for sweets, gold tiles for jewels.
function under(g, theme, layers, c) {
  const m = c * 0.02;
  rrect(g, m, m, c - m * 2, c - m * 2, c * 0.12);
  g.fillStyle = theme === 'candy' ? (layers > 1 ? '#ff62a8' : '#a8487f') : (layers > 1 ? '#f2b632' : '#96702a');
  g.fill();
  g.lineWidth = c * 0.05;
  g.strokeStyle = theme === 'candy' ? (layers > 1 ? '#ffd0e6' : '#e88abb') : (layers > 1 ? '#fff0b8' : '#e0b04a');
  g.stroke();
}

function ice(g, theme, c) {
  g.lineCap = 'round';
  for (const [w, k] of [[0.15, 'rgba(10,14,26,0.8)'], [0.08, theme === 'candy' ? '#ffd9ec' : '#d8dfef']]) {
    g.lineWidth = c * w;
    g.strokeStyle = k;
    g.beginPath(); g.moveTo(c * 0.12, c * 0.12); g.lineTo(c * 0.88, c * 0.88); g.moveTo(c * 0.88, c * 0.12); g.lineTo(c * 0.12, c * 0.88); g.stroke();
  }
  g.fillStyle = '#ffcf3f';
  g.beginPath(); g.arc(c / 2, c / 2, c * 0.13, 0, TAU); g.fill();
  g.lineWidth = c * 0.04; g.strokeStyle = '#7a4a00'; g.stroke();
}

// Ready pictures for one cell size. draw(kind, value) gives a canvas one cell wide:
// kind is 'gem' (value: the piece), 'block', 'under' (value: layers) or 'ice'.
export function pictures(theme, cell, dpr) {
  const made = new Map();
  return (kind, value) => {
    const k = kind === 'gem' ? `${value.c}${value.s}` : `${kind}${value}`;
    let c = made.get(k);
    if (c) return c;
    c = document.createElement('canvas');
    c.width = c.height = Math.max(1, Math.round(cell * dpr));
    const g = c.getContext('2d');
    g.scale(c.width / cell, c.height / cell);
    if (kind === 'gem') { g.translate(cell / 2, cell / 2); piece(g, theme, value, cell * 0.42); }
    else if (kind === 'block') block(g, theme, value, cell);
    else if (kind === 'under') under(g, theme, value, cell);
    else ice(g, theme, cell);
    made.set(k, c);
    return c;
  };
}
