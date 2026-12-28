// Block Fill: draw one line that visits every block. Each level starts as one winding path over
// the whole grid (stirred with "backbite" moves). Cutting its ends off leaves gaps in the grid
// and a shape that surely has a solution.
import { rng, randInt } from './rng.js';

const SIZES = [[1, 3, 3], [2, 3, 4], [4, 4, 4], [7, 4, 5], [12, 5, 5], [19, 5, 6], [28, 6, 6], [39, 6, 7], [53, 7, 7], [71, 7, 8]];

export function levelSpec(level) {
  const [, w, h] = SIZES.filter(([from]) => level >= from).pop();
  return { w, h };
}

function backbite(path, w, h, rand) {
  if (rand() < 0.5) path.reverse();
  const [ex, ey] = path[0];
  const near = [[ex + 1, ey], [ex - 1, ey], [ex, ey + 1], [ex, ey - 1]].filter(([x, y]) => x >= 0 && y >= 0 && x < w && y < h);
  const [nx, ny] = near[randInt(rand, near.length)];
  const i = path.findIndex(([x, y]) => x === nx && y === ny);
  if (i > 1) path.splice(0, i, ...path.slice(0, i).reverse());
}

// Returns { w, h, cells, solution }: cells and solution are cell numbers (y * w + x), and the
// line must start at solution[0].
export function generate(level) {
  const { w, h } = levelSpec(level);
  const rand = rng(level * 52361 + 29);
  let path = [];
  for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) path.push([y % 2 ? w - 1 - i : i, y]);
  for (let i = 0; i < w * h * 30; i++) backbite(path, w, h, rand);
  const holes = level === 1 ? 1 : 1 + Math.round(w * h * (0.08 + rand() * 0.2));
  const head = randInt(rand, holes + 1);
  path = path.slice(head, path.length - (holes - head));
  // A row or column that is now empty is dropped, so the board is drawn as large as it can be.
  const xs = path.map((p) => p[0]), ys = path.map((p) => p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  const W = Math.max(...xs) - x0 + 1, H = Math.max(...ys) - y0 + 1;
  const solution = path.map(([x, y]) => (y - y0) * W + x - x0);
  return { w: W, h: H, cells: solution.slice().sort((a, b) => a - b), solution };
}

export function neighbors(c, w, h) {
  const x = c % w, out = [];
  if (c >= w) out.push(c - w);
  if (x < w - 1) out.push(c + 1);
  if (c < w * (h - 1)) out.push(c + w);
  if (x) out.push(c - 1);
  return out;
}

export function isSolved(puzzle, path) {
  if (path.length !== puzzle.cells.length || path[0] !== puzzle.solution[0]) return false;
  const all = new Set(puzzle.cells);
  if (new Set(path).size !== path.length || !path.every((c) => all.has(c))) return false;
  return path.every((c, i) => !i || neighbors(c, puzzle.w, puzzle.h).includes(path[i - 1]));
}

// Finds a way to finish the line from here: a list of cells, null when there is none, or
// undefined when the search gave up.
export function finish(puzzle, path, budget = { nodes: 20000 }) {
  const { w, h } = puzzle;
  const left = new Set(puzzle.cells);
  for (const c of path) left.delete(c);
  const near = new Map(puzzle.cells.map((c) => [c, neighbors(c, w, h)]));
  const open = (c) => near.get(c).filter((n) => left.has(n));
  const line = [];
  let gaveUp = false;

  // Every block left must be reachable, and only the last one may be a dead end.
  function hopeless(head) {
    const start = open(head);
    let ends = 0;
    for (const c of left) {
      const n = open(c).length + (start.includes(c) ? 1 : 0);
      if (!n || (n === 1 && ++ends > 1)) return true;
    }
    const seen = new Set(start.slice(0, 1));
    const todo = [...seen];
    while (todo.length) for (const n of open(todo.pop())) if (!seen.has(n)) { seen.add(n); todo.push(n); }
    return seen.size !== left.size;
  }
  function go(head) {
    if (!left.size) return true;
    if (budget.nodes-- <= 0) { gaveUp = true; return false; }
    if (hopeless(head)) return false;
    for (const c of open(head).sort((a, b) => open(a).length - open(b).length)) {
      left.delete(c); line.push(c);
      if (go(c)) return true;
      left.add(c); line.pop();
      if (gaveUp) return false;
    }
    return false;
  }
  if (go(path[path.length - 1])) return line;
  return gaveUp ? undefined : null;
}

// The hint: keeps as much of the player's line as can still win, and says how it goes on.
export function hint(puzzle, path) {
  const budget = { nodes: 20000 };
  for (let keep = path.length; keep > 0; keep--) {
    const rest = finish(puzzle, path.slice(0, keep), budget);
    if (rest) return { keep, rest };
    if (rest === undefined) break;
  }
  let keep = 0;
  while (keep < path.length && path[keep] === puzzle.solution[keep]) keep++;
  return { keep, rest: puzzle.solution.slice(keep) };
}
