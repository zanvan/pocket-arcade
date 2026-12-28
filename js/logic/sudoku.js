// Sudoku: makes puzzles with exactly one solution, rates them by the reasoning they need, and
// finds the next logical step for a hint. A grid is 81 numbers, 0 for an empty cell. Candidates
// are bit masks: bit 0 stands for 1, bit 8 for 9. No level ever needs guessing.
import { shuffle } from './rng.js';

export const LEVELS = ['easy', 'medium', 'hard', 'expert'];
const ALL = 511;

export const rowOf = (i) => Math.floor(i / 9);
export const colOf = (i) => i % 9;
export const boxOf = (i) => Math.floor(i / 27) * 3 + Math.floor((i % 9) / 3);

const N9 = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const CELLS = Array.from({ length: 81 }, (_, i) => i);
// Units 0–8 are rows, 9–17 columns, 18–26 boxes.
export const UNITS = [
  ...N9.map((n) => CELLS.filter((i) => rowOf(i) === n)),
  ...N9.map((n) => CELLS.filter((i) => colOf(i) === n)),
  ...N9.map((n) => CELLS.filter((i) => boxOf(i) === n)),
];
export const PEERS = CELLS.map((i) => CELLS.filter((j) => j !== i && (rowOf(i) === rowOf(j) || colOf(i) === colOf(j) || boxOf(i) === boxOf(j))));

const count = (m) => { let n = 0; while (m) { m &= m - 1; n++; } return n; };
const digit = (m) => 32 - Math.clz32(m);          // the number a one-bit mask stands for

export function candidates(grid) {
  return grid.map((v, i) => (v ? 0 : PEERS[i].reduce((m, j) => (grid[j] ? m & ~(1 << (grid[j] - 1)) : m), ALL)));
}

// Cells that repeat a number in their row, column or box.
export function conflicts(grid) {
  return new Set(CELLS.filter((i) => grid[i] && PEERS[i].some((j) => grid[j] === grid[i])));
}

// Counts solutions up to `max`. With `out`, stores the first one there. `rand` mixes the order.
export function countSolutions(grid, max = 2, out = null, rand = null) {
  const g = grid.slice();
  const row = Array(9).fill(ALL), col = Array(9).fill(ALL), box = Array(9).fill(ALL);
  const put = (i, bit) => { row[rowOf(i)] ^= bit; col[colOf(i)] ^= bit; box[boxOf(i)] ^= bit; };
  for (const i of CELLS) {
    if (!g[i]) continue;
    const bit = 1 << (g[i] - 1);
    if (!(row[rowOf(i)] & col[colOf(i)] & box[boxOf(i)] & bit)) return 0;
    put(i, bit);
  }
  let found = 0;
  (function go() {
    let best = -1, bestM = 0, bestN = 10;
    for (let i = 0; i < 81; i++) {
      if (g[i]) continue;
      const m = row[rowOf(i)] & col[colOf(i)] & box[boxOf(i)];
      const n = count(m);
      if (n < bestN) { best = i; bestM = m; bestN = n; if (n < 2) break; }
    }
    if (best < 0) { if (!found++ && out) out.push(...g); return; }
    const bits = N9.map((d) => 1 << d).filter((b) => bestM & b);
    if (rand) shuffle(bits, rand);
    for (const b of bits) {
      g[best] = digit(b); put(best, b);
      go();
      g[best] = 0; put(best, b);
      if (found >= max) return;
    }
  })();
  return found;
}

// ---------- reasoning ----------
// Tier 1: a cell with one possible number, or a number with one possible cell.
export function findSingle(grid, cand) {
  for (const u of [18, 19, 20, 21, 22, 23, 24, 25, 26, ...N9, 9, 10, 11, 12, 13, 14, 15, 16, 17]) {
    for (const d of N9) {
      const at = UNITS[u].filter((i) => cand[i] & (1 << d));
      if (at.length === 1 && !UNITS[u].some((i) => grid[i] === d + 1)) {
        return { cell: at[0], value: d + 1, why: u >= 18 ? 'box' : u >= 9 ? 'col' : 'row' };
      }
    }
  }
  for (const i of CELLS) if (!grid[i] && count(cand[i]) === 1) return { cell: i, value: digit(cand[i]), why: 'only' };
  return null;
}

const strike = (cand, cells, mask) => {
  let hit = false;
  for (const i of cells) if (cand[i] & mask) { cand[i] &= ~mask; hit = true; }
  return hit;
};
const combos = (list, k) => (k === 0 ? [[]] : list.flatMap((x, i) => combos(list.slice(i + 1), k - 1).map((c) => [x, ...c])));

// Tier 2: a number held to one line inside a box (and the reverse), and pairs.
function tier2(cand) {
  for (const d of N9) {
    const bit = 1 << d;
    for (let u = 0; u < 27; u++) {
      const at = UNITS[u].filter((i) => cand[i] & bit);
      if (at.length < 2 || at.length > 3) continue;
      for (const of of [rowOf, colOf, boxOf]) {
        const n = of(at[0]);
        const other = (of === rowOf ? 0 : of === colOf ? 9 : 18) + n;
        if (other === u || !at.every((i) => of(i) === n)) continue;
        if (strike(cand, UNITS[other].filter((i) => !at.includes(i)), bit)) return true;
      }
    }
  }
  return subsets(cand, 2);
}

// k cells of a unit that hold only k numbers between them (or k numbers that fit only k cells).
function subsets(cand, k) {
  for (const unit of UNITS) {
    const open = unit.filter((i) => cand[i]);
    if (open.length <= k) continue;
    for (const set of combos(open.filter((i) => count(cand[i]) <= k), k)) {
      const m = set.reduce((a, i) => a | cand[i], 0);
      if (count(m) === k && strike(cand, open.filter((i) => !set.includes(i)), m)) return true;
    }
    const nums = N9.filter((d) => { const n = open.filter((i) => cand[i] & (1 << d)).length; return n > 0 && n <= k; });
    for (const set of combos(nums, k)) {
      const m = set.reduce((a, d) => a | (1 << d), 0);
      const at = open.filter((i) => cand[i] & m);
      if (at.length === k && strike(cand, at, ALL & ~m)) return true;
    }
  }
  return false;
}

// Tier 3: triples, X-wing, XY-wing.
function tier3(cand) {
  if (subsets(cand, 3)) return true;
  for (const d of N9) {
    const bit = 1 << d;
    for (const [base, cross, of] of [[0, 9, colOf], [9, 0, rowOf]]) {
      const lines = N9.map((n) => UNITS[base + n].filter((i) => cand[i] & bit)).filter((at) => at.length === 2);
      for (const [a, b] of combos(lines, 2)) {
        if (of(a[0]) !== of(b[0]) || of(a[1]) !== of(b[1])) continue;
        const keep = [...a, ...b];
        const hit = [...UNITS[cross + of(a[0])], ...UNITS[cross + of(a[1])]].filter((i) => !keep.includes(i));
        if (strike(cand, hit, bit)) return true;
      }
    }
  }
  for (const p of CELLS) {
    if (count(cand[p]) !== 2) continue;
    const wings = PEERS[p].filter((i) => count(cand[i]) === 2 && count(cand[i] & cand[p]) === 1);
    for (const [a, b] of combos(wings, 2)) {
      const z = cand[a] & cand[b] & ~cand[p];
      if (!z || (cand[a] & cand[p]) === (cand[b] & cand[p])) continue;
      if (strike(cand, PEERS[a].filter((i) => PEERS[b].includes(i)), z)) return true;
    }
  }
  return false;
}

function place(grid, cand, i, v) {
  grid[i] = v;
  cand[i] = 0;
  for (const j of PEERS[i]) cand[j] &= ~(1 << (v - 1));
}

// The hardest reasoning a puzzle needs: 1–3, or 0 when these methods do not finish it.
export function rate(puzzle, maxTier = 3) {
  const grid = puzzle.slice(), cand = candidates(grid);
  let tier = 1;
  for (;;) {
    const s = findSingle(grid, cand);
    if (s) { place(grid, cand, s.cell, s.value); continue; }
    if (grid.every(Boolean)) return conflicts(grid).size ? 0 : tier;
    if (CELLS.some((i) => !grid[i] && !cand[i])) return 0;
    if (maxTier >= 2 && tier2(cand)) { tier = Math.max(tier, 2); continue; }
    if (maxTier >= 3 && tier3(cand)) { tier = 3; continue; }
    return 0;
  }
}

// The next cell that can be worked out from a grid without mistakes.
// `deep` is true when candidates had to be ruled out first.
export function nextStep(grid) {
  const cand = candidates(grid);
  let deep = false;
  for (;;) {
    const s = findSingle(grid, cand);
    if (s) return { ...s, deep };
    if (!tier2(cand) && !tier3(cand)) return null;
    deep = true;
  }
}

// ---------- making puzzles ----------
const TIER = { easy: 1, medium: 1, hard: 2, expert: 3 };
const CLUES = { easy: 40, medium: 31 };

function dig(full, level, rand) {
  const p = full.slice();
  let left = 81;
  for (const i of shuffle(CELLS.slice(), rand)) {
    if (left <= (CLUES[level] || 0)) break;
    const v = p[i];
    p[i] = 0;
    if (TIER[level] === 1 ? rate(p, 1) === 1 : countSolutions(p) === 1) left--;
    else p[i] = v;
  }
  return p;
}

// Returns { level, puzzle, solution }. After `ms` the hard levels settle for the hardest found.
export function generate(level, rand = Math.random, ms = 2500) {
  const want = TIER[level] || 1;
  const t0 = Date.now();
  let best = null;
  for (;;) {
    const solution = [];
    countSolutions(Array(81).fill(0), 1, solution, rand);
    const puzzle = dig(solution, level, rand);
    const tier = rate(puzzle);
    if (tier && tier <= want && (!best || tier > best.tier)) best = { tier, puzzle, solution };
    if (best && (best.tier === want || Date.now() - t0 > ms)) return { level, puzzle: best.puzzle, solution: best.solution };
  }
}
