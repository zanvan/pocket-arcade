// Draws playing cards on a canvas: faces, the back, empty places. No image files.
import { rrect } from './ui.js';
import { RANKS, rankOf, suitOf, isRed } from '../logic/cards.js';

export const ASPECT = 1.42;      // card height / width
const RED = '#c4161c', BLACK = '#10203f', EDGE = '#10203f';

// A suit sign centred on (x, y), about `s` wide and high.
export function suitPath(g, suit, x, y, s) {
  const p = (u, v) => [x + u * s, y + v * s];
  const curve = (...pts) => g.bezierCurveTo(...pts.flatMap(([u, v]) => p(u, v)));
  g.beginPath();
  if (suit === 0) {                                   // heart
    g.moveTo(...p(0, 0.48));
    curve([-0.2, 0.26], [-0.5, 0.08], [-0.5, -0.18]);
    curve([-0.5, -0.5], [-0.1, -0.54], [0, -0.22]);
    curve([0.1, -0.54], [0.5, -0.5], [0.5, -0.18]);
    curve([0.5, 0.08], [0.2, 0.26], [0, 0.48]);
  } else if (suit === 1) {                            // diamond
    g.moveTo(...p(0, -0.52));
    curve([0.1, -0.32], [0.24, -0.12], [0.4, 0]);
    curve([0.24, 0.12], [0.1, 0.32], [0, 0.52]);
    curve([-0.1, 0.32], [-0.24, 0.12], [-0.4, 0]);
    curve([-0.24, -0.12], [-0.1, -0.32], [0, -0.52]);
  } else if (suit === 2) {                            // spade
    g.moveTo(...p(0, -0.5));
    curve([0.16, -0.24], [0.5, -0.08], [0.5, 0.16]);
    curve([0.5, 0.4], [0.16, 0.42], [0.05, 0.2]);
    curve([0.06, 0.34], [0.12, 0.44], [0.2, 0.5]);
    g.lineTo(...p(-0.2, 0.5));
    curve([-0.12, 0.44], [-0.06, 0.34], [-0.05, 0.2]);
    curve([-0.16, 0.42], [-0.5, 0.4], [-0.5, 0.16]);
    curve([-0.5, -0.08], [-0.16, -0.24], [0, -0.5]);
  } else {                                            // club
    for (const [u, v] of [[0, -0.25], [-0.26, 0.1], [0.26, 0.1]]) {
      g.moveTo(...p(u + 0.235, v));
      g.arc(...p(u, v), s * 0.235, 0, Math.PI * 2);
    }
    g.moveTo(...p(-0.08, 0));
    g.lineTo(...p(0.08, 0));
    curve([0.05, 0.3], [0.1, 0.42], [0.2, 0.5]);
    g.lineTo(...p(-0.2, 0.5));
    curve([-0.1, 0.42], [-0.05, 0.3], [-0.08, 0]);
  }
  g.closePath();
}

function headgear(g, rank, x, y, s) {
  const p = (u, v) => [x + u * s, y + v * s];
  g.fillStyle = rank === 11 ? '#2c6bd6' : '#f2b632';
  g.strokeStyle = rank === 11 ? '#122f66' : '#7a4b06';
  g.lineWidth = Math.max(0.8, s * 0.045);
  g.lineJoin = 'round';
  g.beginPath();
  if (rank === 13) {                                  // king: a tall crown
    [[-0.5, 0.3], [-0.5, -0.28], [-0.24, 0], [0, -0.42], [0.24, 0], [0.5, -0.28], [0.5, 0.3]].forEach(([u, v], i) => (i ? g.lineTo(...p(u, v)) : g.moveTo(...p(u, v))));
  } else if (rank === 12) {                           // queen: a low, round one
    g.moveTo(...p(-0.46, 0.3));
    g.lineTo(...p(-0.5, -0.12));
    for (const [a, b] of [[-0.5, -0.17], [-0.17, 0.17], [0.17, 0.5]]) g.quadraticCurveTo(...p((a + b) / 2, 0.24), ...p(b, b === 0.5 ? -0.12 : -0.26));
    g.lineTo(...p(0.46, 0.3));
  } else {                                            // jack: a cap with a feather
    g.moveTo(...p(-0.48, 0.3));
    g.quadraticCurveTo(...p(-0.42, -0.24), ...p(0.06, -0.2));
    g.quadraticCurveTo(...p(0.44, -0.16), ...p(0.48, 0.3));
  }
  g.closePath();
  g.fill();
  g.stroke();
  const dot = (u, v, r, color) => { g.fillStyle = color; g.beginPath(); g.arc(...p(u, v), s * r, 0, Math.PI * 2); g.fill(); };
  if (rank === 13) for (const [u, v] of [[-0.5, -0.3], [0, -0.44], [0.5, -0.3]]) dot(u, v, 0.08, '#c4161c');
  else if (rank === 12) for (const [u, v] of [[-0.5, -0.16], [-0.17, -0.3], [0.17, -0.3], [0.5, -0.16]]) dot(u, v, 0.07, '#2c6bd6');
  else {
    // the band of the cap, then the feather
    g.fillStyle = '#f2b632';
    g.fillRect(...p(-0.5, 0.14), s, s * 0.18);
    g.strokeStyle = '#c4161c';
    g.lineWidth = Math.max(1.4, s * 0.12);
    g.lineCap = 'round';
    g.beginPath(); g.moveTo(...p(0.2, 0.05)); g.quadraticCurveTo(...p(0.3, -0.4), ...p(0.56, -0.46)); g.stroke();
  }
}

function drawFace(g, c, w, h, side) {
  const rank = rankOf(c), suit = suitOf(c);
  const color = isRed(c) ? RED : BLACK;
  rrect(g, 0.5, 0.5, w - 1, h - 1, w * 0.12);
  g.fillStyle = '#ffffff';
  g.fill();
  g.lineWidth = Math.max(1, w * 0.025);
  g.strokeStyle = EDGE;
  g.stroke();
  // Rank at the top left. The suit sits at the top right, where a card lying below still shows
  // it; in a hand (side) it sits under the rank instead, clear of the next card.
  g.fillStyle = color;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.direction = 'ltr';
  const fs = w * (side ? 0.4 : 0.47);
  g.font = `800 ${fs}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  g.fillText(RANKS[rank], w * 0.085, w * 0.27, w * 0.46);
  if (side) suitPath(g, suit, w * 0.23, w * 0.66, w * 0.27);
  else suitPath(g, suit, w * 0.74, w * 0.25, w * 0.31);
  g.fill();
  const cx = side ? w * 0.6 : w * 0.5;
  if (rank > 10) {
    headgear(g, rank, cx, h * 0.655, w * 0.42);
    g.fillStyle = color;
    suitPath(g, suit, cx, h * 0.86, w * 0.3);
  } else {
    suitPath(g, suit, cx, h * 0.7, w * 0.52);
  }
  g.fill();
}

function drawBack(g, w, h) {
  rrect(g, 0.5, 0.5, w - 1, h - 1, w * 0.12);
  g.fillStyle = '#ffffff';
  g.fill();
  g.lineWidth = Math.max(1, w * 0.025);
  g.strokeStyle = EDGE;
  g.stroke();
  const m = w * 0.08;
  rrect(g, m, m, w - m * 2, h - m * 2, w * 0.07);
  g.fillStyle = '#2f7fd8';
  g.fill();
  g.save();
  g.clip();
  g.strokeStyle = 'rgba(255,255,255,0.45)';
  g.lineWidth = Math.max(0.7, w * 0.025);
  g.beginPath();
  for (let x = -h; x < w + h; x += w * 0.2) { g.moveTo(x, 0); g.lineTo(x + h, h); g.moveTo(x, 0); g.lineTo(x - h, h); }
  g.stroke();
  g.restore();
}

const cache = new Map();
// The picture of a card. c = -1 is the back; `side` puts the suit under the rank.
export function cardSprite(c, w, dpr, side = false) {
  const key = `${c}|${w}|${dpr}|${side}`;
  let pic = cache.get(key);
  if (pic) return pic;
  if (cache.size > 330) cache.clear();
  const h = Math.round(w * ASPECT);
  pic = document.createElement('canvas');
  pic.width = Math.max(1, Math.round(w * dpr));
  pic.height = Math.max(1, Math.round(h * dpr));
  const g = pic.getContext('2d');
  g.scale(dpr, dpr);
  if (c < 0) drawBack(g, w, h);
  else drawFace(g, c, w, h, side);
  cache.set(key, pic);
  return pic;
}

// An empty place on the felt, with a suit sign, a "turn over" ring or nothing in it.
export function drawPlace(g, x, y, w, sign) {
  const h = w * ASPECT;
  rrect(g, x + 1, y + 1, w - 2, h - 2, w * 0.12);
  g.fillStyle = 'rgba(0,0,0,0.16)';
  g.fill();
  g.lineWidth = Math.max(1.2, w * 0.04);
  g.strokeStyle = 'rgba(0,0,0,0.24)';
  g.stroke();
  g.fillStyle = 'rgba(0,0,0,0.26)';
  if (typeof sign === 'number') { suitPath(g, sign, x + w / 2, y + h / 2, w * 0.56); g.fill(); }
  else if (sign === 'turn') {
    g.beginPath();
    g.arc(x + w / 2, y + h / 2, w * 0.22, 0, Math.PI * 2);
    g.lineWidth = w * 0.09;
    g.stroke();
  }
}
