// FreeCell rules. A game is its deal number plus the list of moves; undo and restore replay it.
// Piles: 'c0'–'c3' free cells, 'f0'–'f3' foundations (by suit), 't0'–'t7' columns.
// Deals use the numbering and the dealing method of the classic Windows game, so deal 1–32000 is
// the same everywhere. All of them can be won except number 11982, which is never dealt.
import { newDeck, rankOf, suitOf, isRed, stacks, cardOf } from './cards.js';
import { bestFirst } from './search.js';

export const DEALS = 32000;
export const UNWINNABLE = 11982;

export function deal(number) {
  // The classic deck order: ace to king, and clubs, diamonds, hearts, spades within a rank.
  const order = [3, 1, 0, 2];
  const deck = newDeck().map((i) => cardOf(order[i % 4], Math.floor(i / 4) + 1));
  let seed = number;
  const tab = Array.from({ length: 8 }, () => []);
  for (let i = 0; i < 52; i++) {
    seed = (seed * 214013 + 2531011) % 2147483648;
    const j = Math.floor(seed / 65536) % deck.length;
    tab[i % 8].push(deck[j]);
    deck[j] = deck[deck.length - 1];
    deck.pop();
  }
  return { cells: [null, null, null, null], found: [0, 0, 0, 0], tab };
}

export function randomDeal(not, rand = Math.random) {
  for (;;) {
    const n = 1 + Math.floor(rand() * DEALS);
    if (n !== UNWINNABLE && n !== not) return n;
  }
}

// How many cards at the end of a column form one ordered run.
export function runLength(col) {
  let n = col.length ? 1 : 0;
  while (n < col.length && stacks(col[col.length - n - 1], col[col.length - n])) n++;
  return n;
}

const pileOf = (s, p) => (p[0] === 't' ? s.tab[+p[1]] : null);

// How many cards can move together, given the free cells and empty columns that help.
export function capacity(s, to) {
  const free = s.cells.filter((c) => c == null).length;
  const empty = s.tab.filter((c, i) => !c.length && 't' + i !== to).length;
  return (free + 1) * 2 ** empty;
}

export function canMove(s, from, to, n) {
  if (from === to || !Number.isInteger(n) || n < 1 || from[0] === 'f') return false;
  let first;
  if (from[0] === 'c') { if (n !== 1) return false; first = s.cells[+from[1]]; }
  else { const col = pileOf(s, from); if (!col || n > runLength(col)) return false; first = col[col.length - n]; }
  if (first == null) return false;
  if (to[0] === 'c') return n === 1 && s.cells[+to[1]] === null;
  if (to[0] === 'f') return n === 1 && suitOf(first) === +to[1] && rankOf(first) === s.found[+to[1]] + 1;
  const col = pileOf(s, to);
  if (!col) return false;
  if (col.length && !stacks(col[col.length - 1], first)) return false;
  return n <= capacity(s, to);
}

export function applyMove(s, [from, to, n]) {
  const cells = s.cells.slice(), found = s.found.slice(), tab = s.tab.slice();
  let cards;
  if (from[0] === 'c') { cards = [cells[+from[1]]]; cells[+from[1]] = null; }
  else { const i = +from[1]; cards = tab[i].slice(-n); tab[i] = tab[i].slice(0, -n); }
  if (to[0] === 'c') cells[+to[1]] = cards[0];
  else if (to[0] === 'f') found[+to[1]]++;
  else tab[+to[1]] = [...tab[+to[1]], ...cards];
  return { cells, found, tab };
}

// A card may go up by itself when no card still in play could need it.
export function safeMove(s) {
  const safe = (c) => {
    const f = suitOf(c), r = rankOf(c);
    if (r !== s.found[f] + 1) return false;
    if (r <= 2) return true;
    return s.found.every((n, g) => (g < 2) === isRed(c) || n >= r - 1);
  };
  for (let i = 0; i < 4; i++) if (s.cells[i] != null && safe(s.cells[i])) return ['c' + i, 'f' + suitOf(s.cells[i]), 1];
  for (let i = 0; i < 8; i++) {
    const c = s.tab[i][s.tab[i].length - 1];
    if (c != null && safe(c)) return ['t' + i, 'f' + suitOf(c), 1];
  }
  return null;
}

export const isWon = (s) => s.found.every((n) => n === 13);

export class FreeCell {
  constructor(number) {
    this.number = number;
    this.moves = [];          // [from, to, n] by the player, [from, to, n, 1] made automatically
    this.state = deal(number);
  }

  static fromJSON(j) {
    if (!j || !Number.isInteger(j.number) || j.number < 1 || !Array.isArray(j.moves)) return null;
    const g = new FreeCell(j.number);
    for (const m of j.moves) if (!Array.isArray(m) || !g.play(m)) return null;
    return g;
  }

  toJSON() { return { number: this.number, moves: this.moves }; }

  canMove(from, to, n) { return canMove(this.state, from, to, n); }

  play(m) {
    if (typeof m[0] !== 'string' || typeof m[1] !== 'string' || !canMove(this.state, m[0], m[1], m[2])) return false;
    this.state = applyMove(this.state, m);
    this.moves.push(m);
    return true;
  }

  // Sends one safe card up. Returns false when there is none.
  playSafe() {
    const m = safeMove(this.state);
    return m ? this.play([...m, 1]) : false;
  }

  // Takes back the player's last move together with the automatic moves that followed it.
  undo() {
    if (!this.moves.length) return false;
    const list = this.moves.slice();
    while (list.length && list[list.length - 1][3]) list.pop();
    list.pop();
    this.moves = [];
    this.state = deal(this.number);
    for (const m of list) this.play(m);
    return true;
  }

  won() { return isWon(this.state); }

  // No card lies on a lower one, so everything can go up in order.
  canFinish() {
    return !this.won() && this.state.tab.every((col) => col.every((c, i) => !i || rankOf(c) <= rankOf(col[i - 1])));
  }

  // The next step of the automatic finish: the lowest card that can go up.
  finishMove() {
    const s = this.state;
    const ends = [...s.cells.map((c, i) => [c, 'c' + i]), ...s.tab.map((col, i) => [col[col.length - 1], 't' + i])]
      .filter(([c, p]) => c != null && canMove(s, p, 'f' + suitOf(c), 1))
      .sort((a, b) => rankOf(a[0]) - rankOf(b[0]));
    return ends.length ? [ends[0][1], 'f' + suitOf(ends[0][0]), 1] : null;
  }

  anyMove() {
    const s = this.state;
    const from = [...s.cells.keys()].filter((i) => s.cells[i] != null).map((i) => 'c' + i)
      .concat([...s.tab.keys()].filter((i) => s.tab[i].length).map((i) => 't' + i));
    const to = ['c0', 'c1', 'c2', 'c3', 'f0', 'f1', 'f2', 'f3', ...s.tab.map((_, i) => 't' + i)];
    return from.some((a) => to.some((b) => canMove(s, a, b, 1)));
  }

  // Where a tapped card goes by itself: foundation, a column with cards, an empty column, a cell.
  autoTarget(from, n) {
    const s = this.state;
    const ok = (to) => canMove(s, from, to, n);
    for (let f = 0; f < 4; f++) if (ok('f' + f)) return 'f' + f;
    for (let i = 0; i < 8; i++) if (s.tab[i].length && ok('t' + i)) return 't' + i;
    const whole = from[0] === 't' && s.tab[+from[1]].length === n;
    const cell = from[0] === 't' && n === 1 ? s.cells.indexOf(null) : -1;
    const empty = whole ? -1 : s.tab.findIndex((c, i) => !c.length && ok('t' + i));
    if (n > 1 || from[0] === 'c') return empty >= 0 ? 't' + empty : null;
    if (cell >= 0) return 'c' + cell;
    return empty >= 0 ? 't' + empty : null;
  }

  solve(limit) { return solve(this.state, limit); }
}

// ---------- search ----------
const RULES = {
  done: isWon,
  key: (s) => s.cells.filter((c) => c != null).sort((a, b) => a - b).join() + '|' + s.found.join() + '|' + s.tab.map((c) => c.join()).sort().join('/'),
  score(s) {
    let v = 0;
    for (const n of s.found) v += (13 - n) * 6;
    for (const c of s.cells) if (c != null) v += 3;
    for (const col of s.tab) {
      if (!col.length) { v -= 3; continue; }
      // Cards lying on a lower card must move before it can go up.
      let min = 99;
      for (let i = 0; i < col.length; i++) {
        const r = rankOf(col[i]);
        if (min < r) v += 2;
        else min = r;
        if (i && !stacks(col[i - 1], col[i])) v += 1;
        if (r === s.found[suitOf(col[i])] + 1) v += (col.length - 1 - i) * 2;
      }
    }
    return v + 24;
  },
  moves(s) {
    const safe = safeMove(s);
    if (safe) return [safe];
    const out = [];
    const cell = s.cells.indexOf(null);
    const empty = s.tab.findIndex((c) => !c.length);
    const tryFrom = (from, n, card, whole) => {
      if (n === 1 && s.found[suitOf(card)] === rankOf(card) - 1) out.push([from, 'f' + suitOf(card), 1]);
      for (let i = 0; i < 8; i++) if (s.tab[i].length && canMove(s, from, 't' + i, n)) out.push([from, 't' + i, n]);
      if (empty >= 0 && !whole && canMove(s, from, 't' + empty, n)) out.push([from, 't' + empty, n]);
    };
    for (let i = 0; i < 4; i++) if (s.cells[i] != null) tryFrom('c' + i, 1, s.cells[i], false);
    for (let i = 0; i < 8; i++) {
      const col = s.tab[i];
      const run = runLength(col);
      for (let n = 1; n <= run; n++) tryFrom('t' + i, n, col[col.length - n], n === col.length);
      if (col.length && cell >= 0) out.push(['t' + i, 'c' + cell, 1]);
    }
    return out;
  },
  apply: applyMove,
};

export function solve(state, limit = { nodes: 60000 }) {
  return bestFirst(state, RULES, limit);
}
