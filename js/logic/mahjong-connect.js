// Mahjong "Connect" (also known as Shisen-Sho): the tiles lie flat. Two matching tiles go when a
// line with at most two turns joins them without crossing another tile. The line may run around
// the outside of the board. Every deal is built from an order that clears the board.
import { facesMatch, groupOf, pairPool, faceCursor } from './mahjong.js';
import { rng, shuffle as mixArray } from './rng.js';

const SIZES = [[4, 5], [5, 6], [6, 6], [6, 7], [6, 8], [7, 8], [8, 8], [8, 9]];

export function size(level) {
  const [W, H] = SIZES[Math.min(SIZES.length - 1, Math.floor((Math.max(1, level) - 1) / 3))];
  return { W, H };
}

// Some levels leave cells out, the same on both sides.
const HOLES = [
  () => false,
  (x, y, W, H) => (x === 0 || x === W - 1) && (y === 0 || y === H - 1),
  (x, y, W, H) => Math.abs(x - (W - 1) / 2) < 1 && Math.abs(y - (H - 1) / 2) < 1,
];

// The cells of a level, as a flat list of true and false.
export function mask(level) {
  const { W, H } = size(level);
  const hole = HOLES[level < 4 ? 0 : level % HOLES.length];
  const out = Array.from({ length: W * H }, (_, i) => !hole(i % W, Math.floor(i / W), W, H));
  if (out.filter(Boolean).length % 2) out[Math.floor(H / 2) * W + Math.floor(W / 2)] = !out[Math.floor(H / 2) * W + Math.floor(W / 2)];
  return out;
}

// The line between two cells as corner points [[x, y], ...], or null. `full(x, y)` says whether a
// tile is in the way. The line may use one row or column outside the board.
export function path(full, W, H, a, b) {
  const [ax, ay] = [a % W, Math.floor(a / W)], [bx, by] = [b % W, Math.floor(b / W)];
  const clear = (x1, y1, x2, y2) => {          // cells strictly between the two ends
    const dx = Math.sign(x2 - x1), dy = Math.sign(y2 - y1);
    for (let x = x1 + dx, y = y1 + dy; x !== x2 || y !== y2; x += dx, y += dy) if (full(x, y)) return false;
    return true;
  };
  const free = (x, y) => (x === ax && y === ay) || (x === bx && y === by) || !full(x, y);
  let best = null, length = Infinity;
  const offer = (pts) => {
    const p = pts.filter((q, i) => !i || q[0] !== pts[i - 1][0] || q[1] !== pts[i - 1][1]);
    const len = p.reduce((s, q, i) => (i ? s + Math.abs(q[0] - p[i - 1][0]) + Math.abs(q[1] - p[i - 1][1]) : 0), 0) + p.length * 0.1;
    if (len < length) { best = p; length = len; }
  };
  const leg = (x1, y1, x2, y2) => (x1 === x2 && y1 === y2) || clear(x1, y1, x2, y2);
  for (let x = -1; x <= W; x++) {               // across, along column x, across
    if (free(x, ay) && free(x, by) && leg(ax, ay, x, ay) && leg(x, ay, x, by) && leg(x, by, bx, by)) offer([[ax, ay], [x, ay], [x, by], [bx, by]]);
  }
  for (let y = -1; y <= H; y++) {
    if (free(ax, y) && free(bx, y) && leg(ax, ay, ax, y) && leg(ax, y, bx, y) && leg(bx, y, bx, by)) offer([[ax, ay], [ax, y], [bx, y], [bx, by]]);
  }
  return best;
}

const fullIn = (cells, W, H) => (x, y) => x >= 0 && x < W && y >= 0 && y < H && cells[y * W + x] != null;

// `cells` is a flat list of faces, null where there is no tile.
export function link(cells, W, a, b) {
  if (a === b || cells[a] == null || cells[b] == null || !facesMatch(cells[a], cells[b])) return null;
  const H = cells.length / W;
  return path(fullIn(cells, W, H), W, H, a, b);
}

// A pair that can go now, or null.
export function findPair(cells, W) {
  const by = new Map();
  cells.forEach((f, i) => { if (f != null) { const g = groupOf(f); by.set(g, [...(by.get(g) || []), i]); } });
  for (const list of by.values()) {
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) if (link(cells, W, list[i], list[j])) return [list[i], list[j]];
  }
  return null;
}

// Takes pairs of cells that can be joined off a full board until it is empty.
function peel(spots, W, H, rand) {
  const cells = Array(W * H).fill(null);
  for (const i of spots) cells[i] = 0;
  const full = fullIn(cells, W, H);
  const left = spots.slice(), order = [];
  while (left.length) {
    let found = false;
    mixArray(left, rand);
    for (let i = 0; i < left.length && !found; i++) {
      for (let j = i + 1; j < left.length && !found; j++) {
        const a = left[i], b = left[j];
        if (!path(full, W, H, a, b)) continue;
        // Neighbours are too easy, so most of them are passed over while there is a choice.
        const near = Math.abs((a % W) - (b % W)) + Math.abs(Math.floor(a / W) - Math.floor(b / W)) === 1;
        if (near && left.length > 6 && rand() < 0.85) continue;
        order.push([a, b]);
        cells[a] = cells[b] = null;
        left.splice(j, 1);
        left.splice(i, 1);
        found = true;
      }
    }
    if (!found && !left.some((a, i) => left.some((b, j) => j > i && path(full, W, H, a, b)))) return null;
  }
  return order;
}

function peelRetry(spots, W, H, rand) {
  for (let k = 0; k < 60; k++) {
    const order = peel(spots, W, H, rand);
    if (order) return order;
  }
  return null;
}

// Returns { W, H, cells, solution }: solution is a list of cell pairs that clears the board.
export function generate(level) {
  const { W, H } = size(level);
  const rand = rng(Math.imul(level, 2654435761) + 71717);
  const spots = mask(level).flatMap((m, i) => (m ? [i] : []));
  const solution = peelRetry(spots, W, H, rand);
  if (!solution) throw new Error('no deal for connect level ' + level);
  const pool = pairPool(solution.length, level, rand);
  const next = faceCursor(rand);
  const cells = Array(W * H).fill(null);
  solution.forEach(([a, b], k) => { cells[a] = next(pool[k]); cells[b] = next(pool[k]); });
  return { W, H, cells, solution };
}

// Puts the faces that are left in other places, so that the board can be cleared.
export function shuffle(cells, W, rand = Math.random) {
  const spots = cells.flatMap((f, i) => (f != null ? [i] : []));
  if (!spots.length) return cells.slice();
  const order = peelRetry(spots, W, cells.length / W, rand);
  if (!order) return null;
  const faces = spots.map((i) => cells[i]).sort((a, b) => groupOf(a) - groupOf(b));
  const pairs = mixArray(order.map((_, k) => [faces[k * 2], faces[k * 2 + 1]]), rand);
  const out = Array(cells.length).fill(null);
  order.forEach(([a, b], k) => { [out[a], out[b]] = pairs[k]; });
  return out;
}
