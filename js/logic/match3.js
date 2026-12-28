// Match-3 rules, level design and a simple player, shared by Candy Swap and Jewel Castle.
//
// The board is a flat list of cells, i = row * W + column. A game is plain data, so it can be
// saved as it is:
//   mask[i]   true where the board has a cell
//   gems[i]   null or { id, c, s }: c is the colour, s the power ('' for none)
//               'h' clears its row, 'v' its column, 'b' the 3x3 around it, 'x' its diagonals,
//               'r' (rainbow) every piece of one colour, 'item' is carried to the bottom
//   under[i]  layers behind the piece, cleared by clearing a piece on top
//   block[i]  layers of a block that fills the cell; matches next to it break it
//   ice[i]    1 when the piece is locked: it can be matched but not moved
import { rng } from './rng.js';

export const THEMES = ['candy', 'jewel'];

// ---------- Small helpers ----------
// The random state lives in the game, so a saved game goes on exactly as it would have.
function next(g) {
  g.seed = (g.seed + 0x6d2b79f5) | 0;
  let t = Math.imul(g.seed ^ (g.seed >>> 15), 1 | g.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = (g, n) => Math.floor(next(g) * n);

const colorOf = (gem) => (gem && gem.s !== 'item' && gem.s !== 'r' ? gem.c : -1);
const movable = (g, i) => !!g.gems[i] && !g.ice[i];

function neighbours(g, i) {
  const c = i % g.W, out = [];
  if (i >= g.W) out.push(i - g.W);
  if (c < g.W - 1) out.push(i + 1);
  if (i + g.W < g.mask.length) out.push(i + g.W);
  if (c > 0) out.push(i - 1);
  return out;
}

export function adjacent(g, a, b) {
  return neighbours(g, a).includes(b);
}

// ---------- Matches ----------
// Cells in a line of three or more through i, or [] when there is none.
export function matchAt(g, i) {
  const c = colorOf(g.gems[i]);
  if (c < 0) return [];
  const { W } = g, col = i % W, row = Math.floor(i / W), H = g.mask.length / W;
  const line = (dx, dy) => {
    const out = [];
    for (const dir of [-1, 1]) {
      let x = col + dx * dir, y = row + dy * dir;
      while (x >= 0 && x < W && y >= 0 && y < H && colorOf(g.gems[y * W + x]) === c) {
        out.push(y * W + x);
        x += dx * dir; y += dy * dir;
      }
    }
    return out;
  };
  const h = line(1, 0), v = line(0, 1);
  const cells = [];
  if (h.length >= 2) cells.push(...h);
  if (v.length >= 2) cells.push(...v);
  return cells.length ? [i, ...cells] : [];
}

// Every group of matching lines on the board. Lines of one colour that cross are one group.
export function findGroups(g) {
  const { W } = g, H = g.mask.length / W;
  const runs = [];
  const scan = (len, at, dir) => {
    let start = 0;
    for (let k = 1; k <= len; k++) {
      const c = colorOf(g.gems[at(start)]);
      if (k < len && c >= 0 && colorOf(g.gems[at(k)]) === c) continue;
      if (c >= 0 && k - start >= 3) runs.push({ dir, cells: Array.from({ length: k - start }, (_, n) => at(start + n)) });
      start = k;
    }
  };
  for (let r = 0; r < H; r++) scan(W, (k) => r * W + k, 'h');
  for (let c = 0; c < W; c++) scan(H, (k) => k * W + c, 'v');
  const out = [];
  for (const run of runs) {
    const hits = out.filter((o) => o.cells.some((i) => run.cells.includes(i)));
    const merged = { runs: [run], cells: [...run.cells] };
    for (const o of hits) {
      merged.runs.push(...o.runs);
      merged.cells.push(...o.cells);
      out.splice(out.indexOf(o), 1);
    }
    merged.cells = [...new Set(merged.cells)];
    out.push(merged);
  }
  return out;
}

// The power piece a group earns, and the cell it appears in. `prefer` holds the swapped cells.
function powerFor(g, group, prefer) {
  const spot = (cells) => {
    const ok = cells.filter((i) => !g.ice[i]);
    return ok.length ? ok.find((i) => prefer.includes(i)) ?? ok[Math.floor(ok.length / 2)] : -1;
  };
  const longest = group.runs.reduce((a, b) => (b.cells.length > a.cells.length ? b : a));
  const color = colorOf(g.gems[group.cells[0]]);
  if (longest.cells.length >= 5) return { i: spot(longest.cells), c: -1, s: 'r' };
  const h = group.runs.find((r) => r.dir === 'h'), v = group.runs.find((r) => r.dir === 'v');
  if (h && v) {
    const cross = h.cells.filter((i) => v.cells.includes(i));
    const end = (run, i) => run.cells[0] === i || run.cells[run.cells.length - 1] === i;
    const corner = cross.length && end(h, cross[0]) && end(v, cross[0]);
    return { i: spot(cross.length ? cross : group.cells), c: color, s: g.theme === 'jewel' && !corner ? 'x' : 'b' };
  }
  // A line of four clears across the way it was made.
  if (longest.cells.length === 4) return { i: spot(longest.cells), c: color, s: longest.dir === 'h' ? 'v' : 'h' };
  return null;
}

// ---------- Blasts ----------
export function area(g, s, i, wide = 0) {
  const { W } = g, col = i % W, row = Math.floor(i / W);
  const out = [];
  for (let k = 0; k < g.mask.length; k++) {
    if (!g.mask[k]) continue;
    const dx = Math.abs((k % W) - col), dy = Math.abs(Math.floor(k / W) - row);
    if (s === 'h' ? dy <= wide : s === 'v' ? dx <= wide : s === 'b' ? dx <= 1 + wide && dy <= 1 + wide : s === 'x' ? Math.abs(dx - dy) <= wide : false) out.push(k);
  }
  return out;
}

function commonColor(g) {
  const n = Array(8).fill(0);
  for (const gem of g.gems) if (colorOf(gem) >= 0) n[gem.c]++;
  return n.indexOf(Math.max(...n));
}
const ofColor = (g, c) => g.gems.flatMap((gem, i) => (colorOf(gem) === c ? [i] : []));

// Everything that goes when `seeds` are hit, following power pieces that set each other off.
function chain(g, seeds, fx, spent = []) {
  const hit = new Set();
  const stack = [...seeds];
  while (stack.length) {
    const i = stack.pop();
    if (hit.has(i) || !g.mask[i]) continue;
    hit.add(i);
    const gem = g.gems[i];
    if (!gem || !gem.s || gem.s === 'item' || g.ice[i] || spent.includes(i)) continue;
    const cells = gem.s === 'r' ? ofColor(g, commonColor(g)) : area(g, gem.s, i);
    fx.push({ s: gem.s, i, cells: gem.s === 'r' ? cells : undefined });
    stack.push(...cells);
  }
  return hit;
}

// The first wave when power pieces are swapped into each other, or null for a plain swap.
function combine(g, a, b, fx) {
  const A = g.gems[a], B = g.gems[b];          // already swapped: b is where the finger ended
  const line = (s) => s === 'h' || s === 'v';
  if (A.s === 'r' && B.s === 'r') {
    fx.push({ s: 'all', i: b });
    return chain(g, g.mask.flatMap((m, i) => (m ? [i] : [])), [], [a, b]);
  }
  if (A.s === 'r' || B.s === 'r') {
    const [ri, other] = A.s === 'r' ? [a, B] : [b, A];
    const cells = ofColor(g, other.c);
    fx.push({ s: 'r', i: ri, cells });
    // With a power piece, every piece of its colour takes that power first.
    if (other.s) for (const i of cells) if (!g.gems[i].s && !g.ice[i]) g.gems[i] = { ...g.gems[i], s: line(other.s) ? (pick(g, 2) ? 'h' : 'v') : other.s };
    return chain(g, [ri, ...cells], fx, [ri]);
  }
  if (!A.s || !B.s) return null;
  const parts = line(A.s) && line(B.s) ? [['h', 0], ['v', 0]]
    : line(A.s) || line(B.s) ? [['h', 1], ['v', 1]]
    : A.s === 'x' || B.s === 'x' ? [['b', 1], ['x', 1]]
    : [['b', 1]];
  for (const [s, wide] of parts) fx.push({ s, i: b, wide });
  return chain(g, [a, b, ...parts.flatMap(([s, wide]) => area(g, s, b, wide))], fx, [a, b]);
}

// ---------- One move ----------
export function legal(g, a, b) {
  if (!adjacent(g, a, b) || !movable(g, a) || !movable(g, b)) return false;
  const A = g.gems[a], B = g.gems[b];
  if (A.s === 'r' || B.s === 'r') return A.s !== 'item' && B.s !== 'item';
  if (A.s && B.s && A.s !== 'item' && B.s !== 'item') return true;
  g.gems[a] = B; g.gems[b] = A;
  const ok = matchAt(g, a).length > 0 || matchAt(g, b).length > 0;
  g.gems[a] = A; g.gems[b] = B;
  return ok;
}

export function legalMoves(g) {
  const out = [];
  for (let i = 0; i < g.mask.length; i++) {
    if (!movable(g, i)) continue;
    if ((i + 1) % g.W && legal(g, i, i + 1)) out.push([i, i + 1]);
    if (i + g.W < g.mask.length && legal(g, i, i + g.W)) out.push([i, i + g.W]);
  }
  return out;
}

const snap = (g) => ({
  gems: g.gems.slice(), under: g.under.slice(), block: g.block.slice(), ice: g.ice.slice(),
  goals: g.goals.map((o) => ({ ...o })), score: g.score,
});

export const isWon = (g) => g.goals.every((o) => o.n <= 0);
export const isLost = (g) => !isWon(g) && g.limit > 0 && g.used >= g.limit;

function count(g, type, c = -1) {
  for (const o of g.goals) if (o.type === type && (type !== 'color' || o.c === c) && o.n > 0) o.n--;
}

// Clears the cells that were hit. `near` are matched cells: blocks beside them break too.
function clear(g, hit, near, made, fx, depth) {
  const step = { kind: 'clear', removed: [], made: [], broken: [], fx, points: 0 };
  const blocks = new Set([...hit].filter((i) => g.block[i] > 0));
  for (const i of near) for (const j of neighbours(g, i)) if (g.block[j] > 0) blocks.add(j);
  for (const i of blocks) {
    step.broken.push({ i, what: 'block' });
    if (--g.block[i] === 0) count(g, 'block');
    step.points += 20;
  }
  for (const i of hit) {
    if (blocks.has(i)) continue;
    const gem = g.gems[i];
    if (gem && g.ice[i]) {
      g.ice[i] = 0;
      count(g, 'ice');
      step.broken.push({ i, what: 'ice' });
      continue;
    }
    if (g.under[i] > 0) {
      if (--g.under[i] === 0) count(g, 'under');
      step.broken.push({ i, what: 'under' });
      step.points += 20;
    }
    if (!gem || gem.s === 'item') continue;
    step.removed.push({ i, gem });
    count(g, 'color', gem.c);
    g.gems[i] = null;
    step.points += 20 * Math.min(depth, 5);
  }
  for (const m of made) {
    if (m.i < 0 || g.gems[m.i]) continue;
    g.gems[m.i] = { id: ++g.lastId, c: m.c, s: m.s };
    step.made.push({ i: m.i, gem: g.gems[m.i] });
    step.points += 60;
  }
  g.score += step.points;
  step.after = snap(g);
  return step;
}

// Pieces fall one cell per tick, new ones enter at the top, and a piece slides sideways under
// a block or a locked piece when nothing can come straight down.
function settle(g) {
  const { W } = g, n = g.mask.length;
  const moves = [];
  const open = (i) => g.mask[i] && !g.block[i] && !g.gems[i];
  for (let tick = 0; tick < 400; tick++) {
    let moved = false;
    const stuck = [];
    for (let i = n - 1; i >= 0; i--) {
      if (!open(i)) continue;
      let u = i - W;
      while (u >= 0 && !g.mask[u]) u -= W;
      if (u < 0) {
        g.gems[i] = { id: ++g.lastId, c: pick(g, g.colors), s: '' };
        moves.push({ id: g.lastId, gem: g.gems[i], from: -1, to: i, tick });
        moved = true;
      } else if (movable(g, u)) {
        g.gems[i] = g.gems[u];
        g.gems[u] = null;
        moves.push({ id: g.gems[i].id, gem: g.gems[i], from: u, to: i, tick });
        moved = true;
      } else if (g.block[u] || g.gems[u]) stuck.push(i);
    }
    if (moved) continue;
    for (const i of stuck) {
      const c = i % W;
      const from = [c > 0 ? i - W - 1 : -1, c < W - 1 ? i - W + 1 : -1].find((u) => u >= 0 && g.mask[u] && movable(g, u));
      if (from === undefined) continue;
      g.gems[i] = g.gems[from];
      g.gems[from] = null;
      moves.push({ id: g.gems[i].id, gem: g.gems[i], from, to: i, tick });
      moved = true;
      break;                                     // the hole it left is filled before the next slide
    }
    if (!moved) break;
  }
  return moves.length ? { kind: 'fall', moves, after: snap(g) } : null;
}

// The lowest cell of a column: an item that gets there is collected.
export function isExit(g, i) {
  for (let k = i + g.W; k < g.mask.length; k += g.W) if (g.mask[k]) return false;
  return g.mask[i];
}

function collect(g) {
  const taken = [];
  g.gems.forEach((gem, i) => {
    if (gem?.s !== 'item' || !isExit(g, i)) return;
    taken.push({ i, gem });
    g.gems[i] = null;
    count(g, 'item');
    g.score += 500;
  });
  return taken.length ? { kind: 'collect', taken, after: snap(g) } : null;
}

// Mixes the pieces so there is a move and no ready match. Returns a step for the screen.
function mix(g) {
  const spots = g.gems.flatMap((gem, i) => (gem && !g.ice[i] && gem.s !== 'item' ? [i] : []));
  const good = () => !findGroups(g).length && legalMoves(g).length > 0;
  for (let k = 0; k < 300; k++) {
    if (k >= 150) for (const i of spots) if (!g.gems[i].s) g.gems[i] = { ...g.gems[i], c: pick(g, g.colors) };
    for (let a = spots.length - 1; a > 0; a--) {
      const b = pick(g, a + 1);
      [g.gems[spots[a]], g.gems[spots[b]]] = [g.gems[spots[b]], g.gems[spots[a]]];
    }
    if (good()) return { kind: 'shuffle', after: snap(g) };
  }
  // Hardly any room left: a rainbow piece can always be swapped with a neighbour.
  const i = spots.find((k) => neighbours(g, k).some((j) => spots.includes(j)));
  if (i !== undefined) g.gems[i] = { ...g.gems[i], c: -1, s: 'r' };
  return { kind: 'shuffle', after: snap(g) };
}

// Swaps a and b and plays everything that follows. Returns the steps to show, or null when the
// swap does nothing. The game is already in its final state when this returns.
export function play(g, a, b) {
  if (!legal(g, a, b)) return null;
  [g.gems[a], g.gems[b]] = [g.gems[b], g.gems[a]];
  g.used++;
  const steps = [{ kind: 'swap', a, b, after: snap(g) }];
  let fx = [];
  let first = combine(g, a, b, fx);
  for (let depth = 1; depth < 200; depth++) {
    if (first) {
      steps.push(clear(g, first, [], [], fx, depth));
      first = null;
    } else {
      const groups = findGroups(g);
      if (!groups.length) {
        const got = collect(g);
        if (!got) break;
        steps.push(got);
      } else {
        fx = [];
        const near = groups.flatMap((o) => o.cells);
        const made = groups.map((o) => powerFor(g, o, depth === 1 ? [b, a] : [])).filter(Boolean);
        steps.push(clear(g, chain(g, near, fx), near, made, fx, depth));
      }
    }
    const fall = settle(g);
    if (fall) steps.push(fall);
  }
  if (!isWon(g) && !legalMoves(g).length) steps.push(mix(g));
  return steps;
}

// ---------- A simple player: used for hints and to set a fair number of moves ----------
export function bestMove(g) {
  const wants = (type, c) => g.goals.some((o) => o.type === type && o.n > 0 && (type !== 'color' || o.c === c));
  const wantItem = wants('item');
  const worth = (i, hitBy) => {
    let v = 1;
    if (g.under[i]) v += 5;
    if (g.ice[i]) v += 4;
    if (g.gems[i] && wants('color', g.gems[i].c)) v += 4;
    if (g.block[i]) v += 5;
    if (hitBy === 'match') for (const j of neighbours(g, i)) if (g.block[j]) v += 4;
    if (wantItem) for (let u = i - g.W; u >= 0; u -= g.W) if (g.gems[u]?.s === 'item') v += 5;
    return v;
  };
  let best = null, top = -1;
  for (const [a, b] of legalMoves(g)) {
    const A = g.gems[a], B = g.gems[b];
    let v = 0;
    if (A.s === 'r' || B.s === 'r') {
      const c = A.s === 'r' ? B.c : A.c;
      v = A.s === 'r' && B.s === 'r' ? 200 : ofColor(g, c).reduce((n, i) => n + worth(i), 0);
    } else if (A.s && B.s && A.s !== 'item' && B.s !== 'item') {
      v = 30 + [...area(g, 'h', b), ...area(g, 'v', b)].reduce((n, i) => n + worth(i), 0);
    } else {
      g.gems[a] = B; g.gems[b] = A;
      const cells = new Set([...matchAt(g, a), ...matchAt(g, b)]);
      for (const i of cells) {
        v += worth(i, 'match');
        const s = g.gems[i].s;
        if (s) for (const j of area(g, s, i)) v += worth(j) * 0.8;
      }
      if (cells.size >= 4) v += 6;
      if (cells.size >= 5) v += 8;
      if (A.s === 'item' && b > a + 1) v += 6;           // carried one cell down
      if (wantItem) v += (b / g.mask.length) * 2;        // low matches move the most pieces
      g.gems[a] = A; g.gems[b] = B;
    }
    if (v > top) { top = v; best = [a, b]; }
  }
  return best;
}

// How many moves the simple player needs, or `cap` when it does not finish.
export function autoplay(level, seed, cap) {
  const g = newGame(level, seed, 0);
  while (!isWon(g) && g.used < cap) {
    const m = bestMove(g);
    if (!m) return cap;
    play(g, m[0], m[1]);
  }
  return g.used;
}

// ---------- Levels ----------
// '#' is a cell. Boards are at most 8 wide, so a piece stays big enough for a finger.
const BOARDS = [
  ['#######', '#######', '#######', '#######', '#######', '#######', '#######'],
  ['.#####.', '#######', '#######', '#######', '#######', '#######', '#######', '.#####.'],
  ['#######', '#######', '#######', '###.###', '#######', '#######', '#######', '#######'],
  ['########', '########', '########', '########', '########', '########', '########', '########'],
  ['..####..', '.######.', '########', '########', '########', '########', '.######.', '..####..'],
  ['########', '########', '########', '###..###', '###..###', '########', '########', '########'],
  ['##.##.##', '########', '########', '########', '########', '########', '########', '##.##.##'],
  ['########', '########', '.######.', '.######.', '.######.', '.######.', '########', '########'],
  ['########', '#.####.#', '########', '########', '########', '########', '#.####.#', '########'],
  ['.######.', '########', '########', '########', '########', '########', '########', '########', '.######.'],
];

const pairUp = (W, i) => Math.floor(i / W) * W + (W - 1 - (i % W));   // the mirrored cell

// Which goals and obstacles level n has. New ones arrive one at a time.
function plan(theme, n) {
  if (theme === 'candy') {
    const kinds = ['color'];
    if (n >= 2) kinds.push('under');
    if (n >= 4) kinds.push('item');
    if (n >= 6) kinds.push('block');
    const intro = { 1: ['color'], 2: ['under'], 3: ['color'], 4: ['item'], 5: ['under'], 6: ['block'] }[n];
    const a = kinds[n % kinds.length], b = kinds[(n + 1 + Math.floor(n / 4)) % kinds.length];
    const goals = intro || (n % 3 === 0 || a === b ? [a] : [a, b]);
    return { goals, blocks: goals.includes('block') || (n > 8 && n % 5 === 0), ice: n >= 12 && n % 4 === 0 };
  }
  const goals = ['under'];
  if (n >= 5 && n % 3 === 2) goals.push('item');
  return { goals, blocks: n >= 7 && n % 3 === 1, ice: n >= 3 && n % 3 === 0 };
}

function draft(theme, n, shrink) {
  const rand = rng(Math.imul(n, 2654435761) + (theme === 'candy' ? 77 : 991));
  const int = (k) => Math.floor(rand() * k);
  const rows = BOARDS[n <= 2 ? 0 : n <= 4 ? 1 : int(BOARDS.length)];
  const W = rows[0].length, H = rows.length;
  const mask = [...rows.join('')].map((ch) => ch === '#');
  const size = W * H;
  const zero = () => Array(size).fill(0);
  const def = { theme, n, W, mask, colors: n <= 2 ? 4 : n <= 14 || n % 2 ? 5 : 6, under: zero(), block: zero(), ice: zero(), items: [], goals: [], limit: 0, par: 0 };
  const { goals, blocks, ice } = plan(theme, n);
  // Carrying items down needs many matches in the right place, so those boards use fewer colours.
  if (goals.includes('item')) def.colors = n > 30 && goals.length < 2 ? 5 : 4;
  const ease = 0.8 ** shrink;
  const grow = Math.min(1, n / 40);

  // Obstacles are mirrored left and right, so every board looks designed. The two top rows
  // stay clear, which leaves room to start.
  const scatter = (list, howMany, ok) => {
    const free = list.filter((i) => mask[i] && Math.floor(i / W) >= 2 && !def.block[i] && !def.ice[i]);
    const out = new Set();
    for (let k = 0; k < 200 && out.size < howMany && free.length; k++) {
      const i = free[int(free.length)];
      if (ok && !ok(i)) continue;
      out.add(i);
      if (mask[pairUp(W, i)]) out.add(pairUp(W, i));
    }
    return out;
  };
  const all = Array.from({ length: size }, (_, i) => i);
  if (blocks) for (const i of scatter(all, Math.max(2, Math.round((4 + 8 * grow) * ease)))) def.block[i] = n > 18 && int(3) === 0 ? 2 : 1;
  if (ice) for (const i of scatter(all, Math.max(2, Math.round((4 + 6 * grow) * ease)))) def.ice[i] = 1;

  for (const type of goals) {
    if (type === 'color') {
      const first = int(def.colors), two = n >= 3;
      const each = Math.max(6, Math.round((two ? 14 : 18) * (1 + grow * 0.6) * ease));
      def.goals.push({ type, c: first, n: each });
      if (two) def.goals.push({ type, c: (first + 1 + int(def.colors - 1)) % def.colors, n: each });
    } else if (type === 'under') {
      const share = theme === 'jewel' ? Math.min(1, 0.45 + n * 0.03) : Math.min(0.7, 0.3 + n * 0.012);
      const want = Math.max(6, Math.round(mask.filter(Boolean).length * share * ease));
      // Rings out from the middle row, so the area is one patch and not dust.
      const mid = (i) => Math.abs((i % W) - (W - 1) / 2) + Math.abs(Math.floor(i / W) - (H - 1) / 2);
      const wide = (i) => Math.abs(Math.floor(i / W) - (H - 1) / 2) * 3 + Math.abs((i % W) - (W - 1) / 2);
      const low = (i) => (H - Math.floor(i / W)) * 3 + Math.abs((i % W) - (W - 1) / 2);
      const by = [mid, wide, low][int(3)];
      const cells = all.filter((i) => mask[i]).sort((a, b) => by(a) - by(b) || a - b).slice(0, want);
      for (const i of cells) def.under[i] = n > 10 && rand() < grow * 0.35 ? 2 : 1;
      def.goals.push({ type, n: cells.length });
    } else if (type === 'item') {
      const many = shrink > 2 ? 1 : n < 8 || shrink > 0 ? 2 : 3;
      const cols = Array.from({ length: W }, (_, c) => c).filter((c) => mask[c]);
      while (def.items.length < Math.min(many, cols.length)) def.items.push(cols.splice(int(cols.length), 1)[0]);
      def.goals.push({ type, n: def.items.length });
    } else {
      def.goals.push({ type, n: def.block.filter(Boolean).length });
    }
  }
  return def;
}

const CAP = 70, LONGEST = 40;

// The design of level n: the same on every phone. A simple player tries it a few times; the
// middle result sets the moves (Candy Swap) or the three-star mark (Jewel Castle). A level
// that takes too long gets smaller goals until it fits.
export function makeLevel(theme, n) {
  for (let shrink = 0; ; shrink++) {
    const def = draft(theme, n, shrink);
    const runs = [11, 22, 33, 44, 55, 66, 77].map((s) => autoplay(def, s * 7919 + n, CAP)).sort((a, b) => a - b);
    if ((runs[3] > LONGEST || runs[5] >= CAP) && shrink < 8) continue;
    def.par = runs[3];
    // Enough for a slower player: more than six of the seven tries needed.
    if (theme === 'candy') def.limit = Math.max(12, Math.min(60, Math.max(Math.ceil(runs[3] * 1.45), runs[5]) + 4));
    return def;
  }
}

export function newGame(def, seed, limit = def.limit) {
  const g = {
    theme: def.theme, n: def.n, W: def.W, mask: def.mask.slice(), colors: def.colors,
    gems: Array(def.mask.length).fill(null), under: def.under.slice(), block: def.block.slice(), ice: def.ice.slice(),
    goals: def.goals.map((o) => ({ ...o })), limit, par: def.par, used: 0, score: 0, extra: 0, seed: seed | 0, lastId: 0,
  };
  const top = (c) => { let i = c; while (!g.mask[i] || g.block[i]) i += g.W; return i; };
  for (const c of def.items) g.gems[top(c)] = { id: ++g.lastId, c: -1, s: 'item' };
  for (let i = 0; i < g.mask.length; i++) {
    if (!g.mask[i] || g.block[i] || g.gems[i]) continue;
    for (let k = 0; k < 30; k++) {
      g.gems[i] = { id: g.lastId + 1, c: pick(g, g.colors), s: '' };
      if (!matchAt(g, i).length) break;
    }
    g.lastId++;
  }
  if (findGroups(g).length || !legalMoves(g).length) mix(g);
  return g;
}

// One to three stars, by how many moves were left (or, with no limit, how few were used).
export function stars(g) {
  if (g.limit > 0) {
    if (g.extra) return 1;
    const left = (g.limit - g.used) / g.limit;
    return left >= 0.3 ? 3 : left >= 0.12 ? 2 : 1;
  }
  return g.used <= g.par * 1.15 ? 3 : g.used <= g.par * 1.7 ? 2 : 1;
}

// Checks a saved game before it is used again.
export function valid(g, theme, n) {
  if (!g || g.theme !== theme || g.n !== n || !Array.isArray(g.mask) || !(g.W > 2) || g.mask.length % g.W) return false;
  const size = g.mask.length;
  const nums = (a) => Array.isArray(a) && a.length === size && a.every((v) => Number.isInteger(v) && v >= 0);
  return nums(g.under) && nums(g.block) && nums(g.ice) && Array.isArray(g.gems) && g.gems.length === size
    && g.gems.every((o) => o === null || (Number.isInteger(o.id) && Number.isInteger(o.c) && o.c < 6 && ['', 'h', 'v', 'b', 'x', 'r', 'item'].includes(o.s)))
    && Array.isArray(g.goals) && g.goals.length > 0 && g.goals.every((o) => Number.isInteger(o.n))
    && [g.colors, g.limit, g.used, g.score, g.seed, g.lastId, g.par].every(Number.isInteger);
}
