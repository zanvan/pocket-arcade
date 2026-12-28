// Klondike solitaire rules. A game is its deal number plus the list of moves, so undo and
// restore replay the list. Piles: 's' stock, 'w' waste, 'f0'–'f3' foundations (by suit),
// 't0'–'t6' columns. Moves: ['d'] turns cards from the stock (or turns the waste back over),
// [from, to, n] moves n cards.
import { rng, shuffle } from './rng.js';
import { newDeck, rankOf, suitOf, stacks } from './cards.js';
import { bestFirst } from './search.js';

export function deal(seed) {
  const deck = shuffle(newDeck(), rng(seed * 7919 + 13));
  const tab = [];
  for (let i = 0; i < 7; i++) {
    const cards = deck.splice(0, i + 1);
    tab.push({ down: cards.slice(0, i), up: cards.slice(i) });
  }
  return { stock: deck, waste: [], found: [[], [], [], []], tab };
}

export class Solitaire {
  constructor(seed, draw = 1) {
    this.seed = seed;
    this.draw = draw === 3 ? 3 : 1;
    this.moves = [];
    this.state = deal(seed);
  }

  static fromJSON(j) {
    if (!j || !Number.isInteger(j.seed) || !Array.isArray(j.moves)) return null;
    const g = new Solitaire(j.seed, j.draw);
    for (const m of j.moves) if (!Array.isArray(m) || !g.play(m)) return null;
    return g;
  }

  toJSON() { return { seed: this.seed, draw: this.draw, moves: this.moves }; }

  // The cards a player could pick up from this pile, starting at card number i.
  run(pile, i) {
    const s = this.state;
    if (pile === 'w') return i === s.waste.length - 1 && i >= 0 ? s.waste.slice(-1) : null;
    const n = +pile[1];
    if (pile[0] === 'f') return i === s.found[n].length - 1 && i >= 0 ? s.found[n].slice(-1) : null;
    if (pile[0] === 't') {
      const { down, up } = s.tab[n];
      const k = i - down.length;
      return k >= 0 && k < up.length ? up.slice(k) : null;
    }
    return null;
  }

  canMove(from, to, n) {
    const s = this.state;
    if (from === to || !Number.isInteger(n) || n < 1) return false;
    const size = from === 'w' ? s.waste.length : from[0] === 'f' ? s.found[+from[1]]?.length : from[0] === 't' ? (s.tab[+from[1]] ? s.tab[+from[1]].down.length + s.tab[+from[1]].up.length : 0) : 0;
    const cards = size ? this.run(from, size - n) : null;
    if (!cards) return false;
    if (to[0] === 'f') {
      const f = +to[1];
      return n === 1 && from[0] !== 'f' && suitOf(cards[0]) === f && rankOf(cards[0]) === s.found[f].length + 1;
    }
    if (to[0] === 't' && s.tab[+to[1]]) {
      const { up } = s.tab[+to[1]];
      return up.length ? stacks(up[up.length - 1], cards[0]) : rankOf(cards[0]) === 13;
    }
    return false;
  }

  play(move) {
    const s = this.state;
    if (move[0] === 'd') {
      if (!s.stock.length && !s.waste.length) return false;
      if (s.stock.length) for (let i = 0; i < this.draw && s.stock.length; i++) s.waste.push(s.stock.pop());
      else { s.stock = s.waste.reverse(); s.waste = []; }
      this.moves.push(['d']);
      return true;
    }
    const [from, to, n] = move;
    if (typeof from !== 'string' || typeof to !== 'string' || !this.canMove(from, to, n)) return false;
    const src = from === 'w' ? s.waste : from[0] === 'f' ? s.found[+from[1]] : s.tab[+from[1]].up;
    const cards = src.splice(src.length - n, n);
    (to[0] === 'f' ? s.found[+to[1]] : s.tab[+to[1]].up).push(...cards);
    if (from[0] === 't') {
      const t = s.tab[+from[1]];
      if (!t.up.length && t.down.length) t.up.push(t.down.pop());
    }
    this.moves.push([from, to, n]);
    return true;
  }

  undo() {
    if (!this.moves.length) return false;
    const list = this.moves.slice(0, -1);
    this.moves = [];
    this.state = deal(this.seed);
    for (const m of list) this.play(m);
    return true;
  }

  won() { return this.state.found.every((f) => f.length === 13); }

  // Every card is face up and every stock card can be reached: the rest plays itself.
  canFinish() {
    const s = this.state;
    return !this.won() && s.tab.every((t) => !t.down.length) && (this.draw === 1 || (!s.stock.length && !s.waste.length));
  }

  // The next step of the automatic finish.
  finishMove() {
    const s = this.state;
    const low = Math.min(...s.found.map((f) => f.length));
    const pick = (max) => {
      for (const p of ['w', 't0', 't1', 't2', 't3', 't4', 't5', 't6']) {
        const pile = p === 'w' ? s.waste : s.tab[+p[1]].up;
        const c = pile[pile.length - 1];
        if (c != null && rankOf(c) <= max && this.canMove(p, 'f' + suitOf(c), 1)) return [p, 'f' + suitOf(c), 1];
      }
      return null;
    };
    return pick(low + 2) || pick(13) || (s.stock.length || s.waste.length ? ['d'] : null);
  }

  // Where a tapped card goes by itself: a foundation, else a column (one with cards first).
  autoTarget(from, n) {
    const s = this.state;
    if (n === 1 && from[0] !== 'f') for (let f = 0; f < 4; f++) if (this.canMove(from, 'f' + f, 1)) return 'f' + f;
    const cols = [0, 1, 2, 3, 4, 5, 6].filter((i) => this.canMove(from, 't' + i, n));
    const full = cols.find((i) => s.tab[i].up.length);
    if (full != null) return 't' + full;
    // Moving a king from one empty column to another changes nothing.
    if (from[0] === 't' && !s.tab[+from[1]].down.length && s.tab[+from[1]].up.length === n) return null;
    return cols.length ? 't' + cols[0] : null;
  }

  // Looks for a winning line from here (it knows the hidden cards). Returns plain moves or null.
  solve(limit) {
    const line = bestFirst(toSearch(this), searchRules(this.draw), limit);
    return line && line.flatMap((m) => m.steps);
  }

  // A sensible next move when no winning line was found: useful moves first, then the stock.
  usefulMove() {
    const s = this.state;
    const all = [];
    const add = (from, to, n, v) => { if (this.canMove(from, to, n)) all.push({ m: [from, to, n], v }); };
    s.tab.forEach((t, i) => {
      if (!t.up.length) return;
      for (let f = 0; f < 4; f++) add('t' + i, 'f' + f, 1, t.up.length === 1 && t.down.length ? 9 : 6);
      for (let j = 0; j < 7; j++) if (t.down.length) add('t' + i, 't' + j, t.up.length, 8);
    });
    for (let f = 0; f < 4; f++) add('w', 'f' + f, 1, 7);
    for (let j = 0; j < 7; j++) add('w', 't' + j, 1, 5);
    all.sort((a, b) => b.v - a.v);
    return all[0]?.m || (s.stock.length || s.waste.length ? ['d'] : null);
  }
}

// ---------- search ----------
// The stock and waste become one list with a mark: cards before `at` are in the waste. A search
// move can turn the stock several times and then play the waste card, so the search never wastes
// steps on turning cards alone.
function toSearch(game) {
  const s = game.state;
  return {
    talon: [...s.waste, ...s.stock.slice().reverse()], at: s.waste.length,
    found: s.found.map((f) => f.length),
    tab: s.tab.map((t) => ({ down: t.down.slice(), up: t.up.slice() })),
  };
}

// Every waste size that turning can reach from here, with the number of turns it takes.
function reachable(st, draw) {
  const out = [];
  const seen = new Set();
  let at = st.at, turns = 0;
  const n = st.talon.length;
  while (!seen.has(at)) {
    seen.add(at);
    if (at > 0) out.push({ at, turns });
    if (!n) break;
    at = at >= n ? 0 : Math.min(n, at + draw);
    turns++;
  }
  return out;
}

function searchRules(draw) {
  return {
    done: (s) => s.found.every((n) => n === 13),
    key: (s) => s.found.join() + '|' + s.at + ':' + s.talon.length + '|'
      + s.tab.map((t) => t.down.length + ':' + t.up.join()).sort().join('/'),
    score(s) {
      let v = 0;
      for (const n of s.found) v += (13 - n) * 4;
      for (const t of s.tab) v += t.down.length * 9 + (t.down.length ? 2 : 0);
      return v + s.talon.length * 2;
    },
    moves(s) {
      const out = [];
      const low = Math.min(...s.found);
      s.tab.forEach((t, i) => {
        if (!t.up.length) return;
        const c = t.up[t.up.length - 1];
        const f = suitOf(c);
        if (s.found[f] === rankOf(c) - 1) out.push({ from: i, n: 1, f, steps: [['t' + i, 'f' + f, 1]] });
        for (let j = 0; j < 7; j++) {
          if (j === i) continue;
          const dst = s.tab[j].up;
          for (let k = 0; k < t.up.length; k++) {
            const ok = dst.length ? stacks(dst[dst.length - 1], t.up[k]) : rankOf(t.up[k]) === 13 && (k > 0 || t.down.length);
            if (!ok) continue;
            // Splitting a run only helps when the card it frees can go to a foundation.
            if (k > 0) { const b = t.up[k - 1]; if (s.found[suitOf(b)] !== rankOf(b) - 1) continue; }
            out.push({ from: i, n: t.up.length - k, to: j, steps: [['t' + i, 't' + j, t.up.length - k]] });
          }
        }
      });
      for (const r of reachable(s, draw)) {
        const c = s.talon[r.at - 1];
        const f = suitOf(c);
        const turns = Array.from({ length: r.turns }, () => ['d']);
        if (s.found[f] === rankOf(c) - 1) out.push({ at: r.at, f, steps: [...turns, ['w', 'f' + f, 1]] });
        for (let j = 0; j < 7; j++) {
          const dst = s.tab[j].up;
          if (dst.length ? stacks(dst[dst.length - 1], c) : rankOf(c) === 13) out.push({ at: r.at, to: j, steps: [...turns, ['w', 't' + j, 1]] });
        }
      }
      for (let f = 0; f < 4; f++) {
        const r = s.found[f];
        if (r < 3 || r <= low + 1) continue;
        const c = f * 13 + r - 1;
        for (let j = 0; j < 7; j++) {
          const dst = s.tab[j].up;
          if (dst.length && stacks(dst[dst.length - 1], c)) out.push({ ff: f, to: j, steps: [['f' + f, 't' + j, 1]] });
        }
      }
      return out;
    },
    apply(s, m) {
      const found = s.found.slice();
      const tab = s.tab.slice();
      let { talon, at } = s;
      let cards;
      if (m.ff != null) { cards = [m.ff * 13 + found[m.ff] - 1]; found[m.ff]--; }
      else if (m.at) { cards = [talon[m.at - 1]]; talon = talon.filter((_, i) => i !== m.at - 1); at = m.at - 1; }
      else {
        const t = tab[m.from];
        cards = t.up.slice(-m.n);
        let up = t.up.slice(0, -m.n), down = t.down;
        if (!up.length && down.length) { up = [down[down.length - 1]]; down = down.slice(0, -1); }
        tab[m.from] = { down, up };
      }
      if (m.to != null) tab[m.to] = { down: tab[m.to].down, up: [...tab[m.to].up, ...cards] };
      else found[m.f]++;
      return { talon, at, found, tab };
    },
  };
}

// A random deal that the search has already won once, so no game is hopeless from the start.
export function randomWinnable(draw, not = 0, rand = Math.random) {
  let seed = 1;
  for (let tries = 0; tries < 60; tries++) {
    seed = 1 + Math.floor(rand() * 1e6);
    if (seed !== not && new Solitaire(seed, draw).solve({ nodes: 3000 })) return seed;
  }
  return seed;
}
