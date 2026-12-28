// Drawing Mahjong tiles: shared by every way to play Mahjong.
import * as mj from '../logic/mahjong.js';
import { t, lang } from './i18n.js';
import { el, rrect } from './ui.js';

export const ASPECT = 1.3;       // tile height / tile width
export const SHUFFLE_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 4h4v4"/><path d="M4 20L20 4"/><path d="M20 16v4h-4"/><path d="M14 14l6 6"/><path d="M4 4l5 5"/></svg>';

const INK = '#23252b', RED = '#c62d2d', GREEN = '#17803d', BLUE = '#1f5fb0';
const CJK = '"Noto Serif CJK SC","Source Han Serif SC","Songti SC","STSong","PingFang SC","Microsoft YaHei","Noto Sans CJK SC",serif';

// Pictures of whole tiles for one size: { fw, fh } is the footprint, th the thickness, r the
// corner and pad the room around it for the shadow. Returns a function from face to canvas.
export function tileSprites({ fw, fh, th, pad, r }, dpr) {
  const made = new Map();
  return (face) => {
    let c = made.get(face);
    if (c) return c;
    c = document.createElement('canvas');
    c.width = Math.max(1, Math.round((fw + pad * 2) * dpr));
    c.height = Math.max(1, Math.round((fh + pad * 2) * dpr));
    const g = c.getContext('2d');
    g.scale(dpr, dpr);
    g.translate(pad, pad);
    // body (the tile's thickness) with a soft shadow on whatever lies below
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.4)';
    g.shadowBlur = th * 1.6 * dpr;
    g.shadowOffsetX = th * 0.6 * dpr;
    g.shadowOffsetY = th * 0.9 * dpr;
    rrect(g, 0, 0, fw, fh, r);
    g.fillStyle = '#2f8a63';
    g.fill();
    g.restore();
    const body = g.createLinearGradient(0, 0, fw, fh);
    body.addColorStop(0, '#59bb8e');
    body.addColorStop(1, '#236b4c');
    rrect(g, 0, 0, fw, fh, r);
    g.fillStyle = body;
    g.fill();
    g.lineWidth = 1;
    g.strokeStyle = '#17482f';
    g.stroke();
    // ivory face
    const fW = fw - th, fH = fh - th;
    const grad = g.createLinearGradient(0, 0, 0, fH);
    grad.addColorStop(0, '#fffef6');
    grad.addColorStop(1, '#f0e8cd');
    rrect(g, 0, 0, fW, fH, r);
    g.fillStyle = grad;
    g.fill();
    g.strokeStyle = '#c4b88e';
    g.stroke();
    if (face >= 0) drawFace(g, face, fW, fH);
    made.set(face, c);
    return c;
  };
}

// ---------- tile faces (drawn with the origin at the face's top-left corner) ----------
function drawFace(g, face, w, h) {
  const d = mj.describe(face);
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const box = { x: w * 0.14, y: h * 0.17, w: w * 0.72, h: h * 0.76 };
  if (d.suit === 'dot') { pips(g, d.n, box); corner(g, String(d.n), w, h, BLUE); }
  else if (d.suit === 'bamboo') { bamboo(g, d.n, box); corner(g, String(d.n), w, h, GREEN); }
  else if (d.suit === 'char') {
    g.fillStyle = INK;
    g.font = `800 ${h * 0.34}px ${CJK}`;
    g.fillText('一二三四五六七八九'[d.n - 1], w / 2, h * 0.4);
    g.fillStyle = RED;
    g.font = `800 ${h * 0.31}px ${CJK}`;
    g.fillText('萬', w / 2, h * 0.75);
    corner(g, String(d.n), w, h, INK);
  } else if (d.suit === 'wind') {
    g.fillStyle = INK;
    g.font = `800 ${h * 0.6}px ${CJK}`;
    g.fillText('東南西北'[d.n - 1], w / 2, h * 0.54);
    if (lang === 'en') corner(g, 'ESWN'[d.n - 1], w, h, '#5b6070');   // English letters only make sense in English
  } else if (d.suit === 'dragon') {
    if (d.n === 3) {
      g.strokeStyle = BLUE;
      g.lineWidth = Math.max(2, w * 0.07);
      rrect(g, w * 0.2, h * 0.2, w * 0.6, h * 0.6, w * 0.06);
      g.stroke();
      g.lineWidth = Math.max(1, w * 0.025);
      rrect(g, w * 0.3, h * 0.3, w * 0.4, h * 0.4, w * 0.03);
      g.stroke();
    } else {
      g.fillStyle = d.n === 1 ? RED : GREEN;
      g.font = `800 ${h * 0.62}px ${CJK}`;
      g.fillText(d.n === 1 ? '中' : '發', w / 2, h * 0.54);
    }
  } else if (d.suit === 'flower') {
    frame(g, w, h, RED);
    flower(g, d.n, w, h);
  } else {
    frame(g, w, h, BLUE);
    season(g, d.n, w, h);
  }
  g.restore();
}

function corner(g, text, w, h, color) {
  g.save();
  g.textAlign = 'left';
  g.textBaseline = 'top';
  g.fillStyle = color;
  g.font = `800 ${h * 0.19}px system-ui, sans-serif`;
  g.fillText(text, w * 0.08, h * 0.04);
  g.restore();
}

function frame(g, w, h, color) {
  g.strokeStyle = color;
  g.lineWidth = Math.max(1.5, w * 0.045);
  rrect(g, w * 0.1, h * 0.08, w * 0.8, h * 0.84, w * 0.08);
  g.stroke();
}

const DOT_SPOTS = {
  1: [[0.5, 0.5]],
  2: [[0.5, 0.24], [0.5, 0.76]],
  3: [[0.2, 0.16], [0.5, 0.5], [0.8, 0.84]],
  4: [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]],
  5: [[0.25, 0.2], [0.75, 0.2], [0.5, 0.5], [0.25, 0.8], [0.75, 0.8]],
  6: [[0.25, 0.17], [0.75, 0.17], [0.25, 0.5], [0.75, 0.5], [0.25, 0.83], [0.75, 0.83]],
  7: [[0.2, 0.1], [0.5, 0.22], [0.8, 0.34], [0.25, 0.66], [0.75, 0.66], [0.25, 0.9], [0.75, 0.9]],
  8: [[0.25, 0.1], [0.75, 0.1], [0.25, 0.37], [0.75, 0.37], [0.25, 0.63], [0.75, 0.63], [0.25, 0.9], [0.75, 0.9]],
  9: [[0.2, 0.17], [0.5, 0.17], [0.8, 0.17], [0.2, 0.5], [0.5, 0.5], [0.8, 0.5], [0.2, 0.83], [0.5, 0.83], [0.8, 0.83]],
};
const DOT_R = [0, 0.3, 0.17, 0.16, 0.16, 0.16, 0.15, 0.14, 0.13, 0.13];

function pips(g, n, box) {
  const r = box.w * DOT_R[n];
  const colors = [GREEN, RED, BLUE];
  DOT_SPOTS[n].forEach(([u, v], i) => {
    const c = n === 1 ? RED : colors[i % 3];
    const x = box.x + u * box.w, y = box.y + v * box.h;
    g.fillStyle = c;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fffdf4';
    g.beginPath(); g.arc(x, y, r * 0.58, 0, Math.PI * 2); g.fill();
    g.fillStyle = n === 1 ? GREEN : c;
    g.beginPath(); g.arc(x, y, r * 0.3, 0, Math.PI * 2); g.fill();
  });
}

// [u, v, color] per stick, and the stick size as a share of the box.
const STICKS = {
  2: { s: [[0.5, 0.26], [0.5, 0.74]], w: 0.2, h: 0.42 },
  3: { s: [[0.5, 0.26], [0.28, 0.74], [0.72, 0.74]], w: 0.2, h: 0.42 },
  4: { s: [[0.28, 0.26], [0.72, 0.26], [0.28, 0.74], [0.72, 0.74]], w: 0.2, h: 0.42 },
  5: { s: [[0.2, 0.26], [0.8, 0.26], [0.5, 0.5, RED], [0.2, 0.74], [0.8, 0.74]], w: 0.2, h: 0.4 },
  6: { s: [[0.16, 0.26], [0.5, 0.26], [0.84, 0.26], [0.16, 0.74], [0.5, 0.74], [0.84, 0.74]], w: 0.19, h: 0.42 },
  7: { s: [[0.5, 0.15, RED], [0.16, 0.5], [0.5, 0.5], [0.84, 0.5], [0.16, 0.85], [0.5, 0.85], [0.84, 0.85]], w: 0.19, h: 0.28 },
  8: { s: [[0.12, 0.26], [0.37, 0.26], [0.63, 0.26], [0.88, 0.26], [0.12, 0.74], [0.37, 0.74], [0.63, 0.74], [0.88, 0.74]], w: 0.16, h: 0.42 },
  9: { s: [[0.16, 0.17], [0.5, 0.17, RED], [0.84, 0.17], [0.16, 0.5], [0.5, 0.5, RED], [0.84, 0.5], [0.16, 0.83], [0.5, 0.83, RED], [0.84, 0.83]], w: 0.19, h: 0.28 },
};

function bamboo(g, n, box) {
  if (n === 1) { bird(g, box.x + box.w / 2, box.y + box.h / 2, box.w); return; }
  const spec = STICKS[n];
  const sw = box.w * spec.w, sh = box.h * spec.h;
  for (const [u, v, color = GREEN] of spec.s) stick(g, box.x + u * box.w, box.y + v * box.h, sw, sh, color);
}

function stick(g, cx, cy, sw, sh, color) {
  rrect(g, cx - sw / 2, cy - sh / 2, sw, sh, sw / 2);
  g.fillStyle = color;
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.35)';
  g.fillRect(cx - sw * 0.28, cy - sh / 2 + sw * 0.4, sw * 0.18, sh - sw * 0.8);
  g.fillStyle = '#fffdf4';
  g.fillRect(cx - sw / 2, cy - sh * 0.04, sw, Math.max(1, sh * 0.08));
  g.fillRect(cx - sw / 2, cy - sh * 0.3, sw, Math.max(1, sh * 0.05));
  g.fillRect(cx - sw / 2, cy + sh * 0.22, sw, Math.max(1, sh * 0.05));
}

function bird(g, cx, cy, s) {
  g.fillStyle = BLUE;                                   // tail
  g.beginPath(); g.moveTo(cx - s * 0.2, cy + s * 0.05); g.lineTo(cx - s * 0.5, cy + s * 0.48); g.lineTo(cx - s * 0.02, cy + s * 0.3); g.closePath(); g.fill();
  g.fillStyle = GREEN;                                  // body
  g.beginPath(); g.ellipse(cx - s * 0.02, cy + s * 0.05, s * 0.3, s * 0.42, 0.15, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(cx + s * 0.1, cy - s * 0.4, s * 0.17, 0, Math.PI * 2); g.fill();   // head
  g.fillStyle = RED;                                    // beak and wing
  g.beginPath(); g.moveTo(cx + s * 0.24, cy - s * 0.46); g.lineTo(cx + s * 0.44, cy - s * 0.38); g.lineTo(cx + s * 0.24, cy - s * 0.32); g.closePath(); g.fill();
  g.beginPath(); g.ellipse(cx - s * 0.04, cy + s * 0.08, s * 0.14, s * 0.26, 0.15, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fffdf4';
  g.beginPath(); g.arc(cx + s * 0.13, cy - s * 0.43, s * 0.045, 0, Math.PI * 2); g.fill();
}

const PETALS = ['#e4549b', '#f39a1e', '#8e55d6', '#d93a3a'];

function flower(g, n, w, h) {
  const cx = w / 2, cy = h * 0.4, pr = w * 0.15;
  g.strokeStyle = GREEN;
  g.lineWidth = Math.max(1.5, w * 0.05);
  g.beginPath(); g.moveTo(cx, cy + pr); g.lineTo(cx, h * 0.84); g.stroke();
  g.fillStyle = GREEN;
  for (const sgn of [-1, 1]) {
    g.beginPath(); g.ellipse(cx + sgn * w * 0.14, h * 0.7, w * 0.13, w * 0.06, sgn * -0.5, 0, Math.PI * 2); g.fill();
  }
  const count = 4 + (n % 2) + 1;
  g.fillStyle = PETALS[n - 1];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 - Math.PI / 2;
    g.beginPath(); g.arc(cx + Math.cos(a) * pr, cy + Math.sin(a) * pr, pr * 0.78, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = '#ffd23f';
  g.beginPath(); g.arc(cx, cy, pr * 0.55, 0, Math.PI * 2); g.fill();
}

function season(g, n, w, h) {
  const cx = w / 2, cy = h / 2;
  if (n === 1) {                                         // spring: a sprout
    g.strokeStyle = GREEN;
    g.lineWidth = Math.max(1.5, w * 0.06);
    g.beginPath(); g.moveTo(cx, h * 0.8); g.lineTo(cx, h * 0.4); g.stroke();
    g.fillStyle = '#3aa655';
    for (const sgn of [-1, 1]) {
      g.beginPath(); g.ellipse(cx + sgn * w * 0.16, h * 0.4, w * 0.18, w * 0.09, sgn * -0.6, 0, Math.PI * 2); g.fill();
    }
  } else if (n === 2) {                                  // summer: the sun
    g.strokeStyle = '#f39a1e';
    g.lineWidth = Math.max(1.5, w * 0.05);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * w * 0.24, cy + Math.sin(a) * w * 0.24);
      g.lineTo(cx + Math.cos(a) * w * 0.34, cy + Math.sin(a) * w * 0.34);
      g.stroke();
    }
    g.fillStyle = '#f7b500';
    g.beginPath(); g.arc(cx, cy, w * 0.19, 0, Math.PI * 2); g.fill();
  } else if (n === 3) {                                  // autumn: a leaf
    g.save();
    g.translate(cx, cy);
    g.rotate(-0.6);
    g.fillStyle = '#d9631a';
    g.beginPath(); g.ellipse(0, 0, w * 0.14, w * 0.3, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#fff3d6';
    g.lineWidth = Math.max(1, w * 0.03);
    g.beginPath(); g.moveTo(0, -w * 0.26); g.lineTo(0, w * 0.34); g.stroke();
    g.restore();
  } else {                                               // winter: a snowflake
    g.strokeStyle = BLUE;
    g.lineWidth = Math.max(1.5, w * 0.045);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI;
      const dx = Math.cos(a) * w * 0.3, dy = Math.sin(a) * w * 0.3;
      g.beginPath(); g.moveTo(cx - dx, cy - dy); g.lineTo(cx + dx, cy + dy); g.stroke();
    }
    g.fillStyle = BLUE;
    g.beginPath(); g.arc(cx, cy, w * 0.05, 0, Math.PI * 2); g.fill();
  }
}

// The number of tiles left, shown beside the level so it does not take a row of its own.
export function tileCounter(bar) {
  const c = el('span', 'mj-left');
  c.innerHTML = '<svg viewBox="0 0 20 26" aria-hidden="true"><rect x="1" y="1" width="18" height="24" rx="4" fill="#fffaf0" stroke="#2f8a63" stroke-width="2"/><circle cx="10" cy="13" r="4.500" fill="#c62d2d"/></svg><b></b>';
  bar.append(c);
  const b = c.querySelector('b');
  return (n) => { b.textContent = String(n); c.setAttribute('aria-label', t('Tiles left') + ': ' + n); };
}
