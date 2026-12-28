// Mahjong "Threes": take uncovered tiles into a tray. Three of a kind leave the tray, and a full
// tray ends the try. Every deal is built from an order that clears the board.
import { layout, isCovered } from './mahjong.js';
import { rng, shuffle as mixArray } from './rng.js';

export const TRAY = 7;

// Boards come from both sets of shapes, small ones first. The last tiles go when the count is
// not a multiple of three (they are on the top layer, so nothing is left hanging).
export function board(level) {
  const n = Math.max(1, Math.floor(level));
  const pos = n % 2 ? layout(Math.ceil(n * 0.8), 'big') : layout(Math.ceil(n * 0.6), 'classic');
  return pos.slice(0, pos.length - (pos.length % 3));
}

export const openTiles = (tiles) => tiles.filter((t) => !isCovered(t, tiles));

// Any order in which the tiles can be taken.
function takeOrder(tiles, rand) {
  const left = tiles.slice(), out = [];
  while (left.length) {
    const free = openTiles(left);
    const t = free[Math.floor(rand() * free.length)];
    out.push(t);
    left.splice(left.indexOf(t), 1);
  }
  return out;
}

// Gives the tiles of `order` faces, so that taking them in this order never fills the tray.
// `tray` holds the faces already there, `kinds` one face per group of three still to come, and
// `spread` is how many tiles may wait in the tray at once (more is harder). Null: impossible.
function dealFaces(order, tray, kinds, spread, rand) {
  const held = new Map();
  for (const f of tray) held.set(f, (held.get(f) || 0) + 1);
  const queue = kinds.slice();
  const out = [];
  let inTray = tray.length;
  for (let k = 0; k < order.length; k++) {
    const waiting = [...held.keys()];
    const fresh = queue.length > 0 && !held.has(queue[queue.length - 1]) && inTray + 1 <= Math.min(spread, TRAY - 2);
    let f;
    if (fresh && (!waiting.length || rand() < 0.6)) f = queue.pop();
    else {
      if (!waiting.length) return null;
      // A kind that already has two comes first when there is little room left.
      const two = waiting.filter((w) => held.get(w) === 2);
      const from = two.length && inTray >= TRAY - 2 ? two : waiting;
      f = from[Math.floor(rand() * from.length)];
    }
    const n = (held.get(f) || 0) + 1;
    inTray++;
    out.push(f);
    if (n === 3) { held.delete(f); inTray -= 3; } else {
      held.set(f, n);
      if (inTray >= TRAY) return null;
    }
  }
  return held.size || queue.length ? null : out;
}

const PLAIN = 34;                 // faces without flowers and seasons: every kind has one picture

export function generate(level) {
  const tiles = board(level);
  const rand = rng(Math.imul(level, 2654435761) + 33333);
  const groups = tiles.length / 3;
  const kinds = Math.min(PLAIN, groups, 5 + Math.floor(level * 0.7));
  const faces = mixArray(Array.from({ length: PLAIN }, (_, i) => i), rand).slice(0, kinds);
  const spread = level <= 3 ? 3 : level <= 12 ? 4 : 5;
  for (let k = 0; k < 400; k++) {
    const pool = mixArray(Array.from({ length: groups }, (_, i) => faces[i % kinds]), rand);
    const order = takeOrder(tiles, rand);
    const dealt = dealFaces(order, [], pool, spread, rand);
    if (!dealt) continue;
    const by = new Map(order.map((t, i) => [t.id, dealt[i]]));
    return { tiles: tiles.map((t) => ({ ...t, face: by.get(t.id) })), solution: order.map((t) => t.id) };
  }
  throw new Error('no deal for threes level ' + level);
}

// Deals the faces left on the board again so that it can be cleared with this tray.
// Returns new tiles, or null when the tray is too full for that.
export function shuffle(tiles, tray, rand = Math.random) {
  if (!tiles.length) return [];
  const left = new Map();
  for (const t of tiles) left.set(t.face, (left.get(t.face) || 0) + 1);
  const held = new Map();
  for (const f of tray) held.set(f, (held.get(f) || 0) + 1);
  for (const [f, n] of held) left.set(f, (left.get(f) || 0) - (3 - n));
  const kinds = [];
  for (const [f, n] of left) {
    if (n < 0 || n % 3) return null;
    for (let k = 0; k < n; k += 3) kinds.push(f);
  }
  for (let k = 0; k < 400; k++) {
    const order = takeOrder(tiles, rand);
    const dealt = dealFaces(order, tray, mixArray(kinds.slice(), rand), 4, rand);
    if (!dealt) continue;
    const by = new Map(order.map((t, i) => [t.id, dealt[i]]));
    return tiles.map((t) => ({ ...t, face: by.get(t.id) }));
  }
  return null;
}

// Adds a face to the tray, next to its own kind. Returns { tray, cleared }.
export function put(tray, face) {
  const at = tray.lastIndexOf(face);
  const out = tray.slice();
  out.splice(at < 0 ? out.length : at + 1, 0, face);
  const same = out.filter((f) => f === face).length;
  return same === 3 ? { tray: out.filter((f) => f !== face), cleared: true } : { tray: out, cleared: false };
}

// A way to clear the board from here: a list of tile ids, or null when none was found within
// the limit. It looks first at tiles that finish a set.
export function solve(tiles, tray, limit = 4000) {
  let nodes = 0;
  const seen = new Set();
  const path = [];
  function go(left, held) {
    if (!left.length) return true;
    if (++nodes > limit) return false;
    const key = left.map((t) => t.id).join() + '|' + held.join();
    if (seen.has(key)) return false;
    seen.add(key);
    const free = openTiles(left);
    const n = (list, f) => list.reduce((s, x) => s + ((x.face ?? x) === f ? 1 : 0), 0);
    const score = (t) => { const h = n(held, t.face); return h === 2 ? 100 : h * 20 + n(free, t.face) * 6; };
    const tried = free.map((t) => [score(t), t]).sort((a, b) => b[0] - a[0] || a[1].id - b[1].id);
    for (const [s, t] of tried) {
      const next = put(held, t.face);
      if (next.tray.length >= TRAY) continue;
      path.push(t.id);
      if (go(left.filter((o) => o !== t), next.tray)) return true;
      path.pop();
      if (s === 100 || nodes > limit) return false;       // finishing a set never hurts
    }
    return false;
  }
  return go(tiles, tray) ? path : null;
}
