// Double Up: join equal numbers on a square board. A tile is { id, v }; a board is a flat list with null for empty.
export const SIZES = [4, 5];
export const GOAL = 2048;

// The cells of each line, from the edge the tiles slide towards.
function lines(size, dir) {
  const at = (line, k) => (dir === 'left' ? line * size + k : dir === 'right' ? line * size + size - 1 - k
    : dir === 'up' ? k * size + line : (size - 1 - k) * size + line);
  return Array.from({ length: size }, (_, l) => Array.from({ length: size }, (_, k) => at(l, k)));
}

// Slides every tile. Returns null when nothing moves, or { board, gained, moves, merged }:
// moves are { id, v, from, to, gone } (gone: it ends inside a merged tile), merged are { i, id, v }.
export function slide(board, size, dir, newId) {
  const out = Array(board.length).fill(null);
  const moves = [], merged = [];
  let gained = 0, changed = false;
  for (const cells of lines(size, dir)) {
    let k = 0, open = false;                       // open: the last tile put down can still merge
    for (const from of cells) {
      const tile = board[from];
      if (!tile) continue;
      const last = k > 0 ? out[cells[k - 1]] : null;
      if (open && last.v === tile.v) {
        const to = cells[k - 1];
        const v = tile.v * 2;
        moves.find((m) => m.id === last.id).gone = true;
        moves.push({ id: tile.id, v: tile.v, from, to, gone: true });
        out[to] = { id: newId(), v };
        merged.push({ i: to, id: out[to].id, v });
        gained += v;
        open = false;                              // a tile merges once per move
        changed = true;
      } else {
        const to = cells[k++];
        out[to] = tile;
        moves.push({ id: tile.id, v: tile.v, from, to, gone: false });
        if (to !== from) changed = true;
        open = true;
      }
    }
  }
  return changed ? { board: out, gained, moves, merged } : null;
}

// Puts a 2 (or, one time in ten, a 4) on an empty cell. Returns its index, or -1 on a full board.
export function spawn(board, newId, rand = Math.random) {
  const free = board.flatMap((x, i) => (x ? [] : [i]));
  if (!free.length) return -1;
  const i = free[Math.floor(rand() * free.length)];
  board[i] = { id: newId(), v: rand() < 0.9 ? 2 : 4 };
  return i;
}

export function canMove(board, size) {
  return board.some((x, i) => !x
    || (i % size < size - 1 && board[i + 1]?.v === x.v)
    || (i + size < board.length && board[i + size]?.v === x.v));
}

export const biggest = (board) => board.reduce((m, x) => Math.max(m, x ? x.v : 0), 0);

// Saved boards are plain numbers. Returns null when they are not a real board.
export function parse(values, size, newId) {
  if (!Array.isArray(values) || values.length !== size * size) return null;
  if (!values.every((v) => v === 0 || (Number.isInteger(v) && v >= 2 && Number.isInteger(Math.log2(v))))) return null;
  if (!values.some(Boolean)) return null;
  return values.map((v) => (v ? { id: newId(), v } : null));
}
