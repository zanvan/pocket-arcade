// Hearts for one person and three computer players. Seats: 0 you, 1 left, 2 across, 3 right;
// play goes 0, 1, 2, 3. The state is plain data, so it can be saved as it is.
// A computer player only looks at its own hand and at cards everyone has seen.
import { newDeck, suitOf, rankOf, cardOf, HEARTS, SPADES, CLUBS } from './cards.js';
import { shuffle } from './rng.js';

export const LEVELS = ['easy', 'medium', 'hard'];
export const TARGETS = [50, 100];
export const QUEEN = cardOf(SPADES, 12);
export const TWO_CLUBS = cardOf(CLUBS, 2);
const PASS_BY = [1, 3, 2, 0];                      // left, right, across, keep

export const power = (c) => (rankOf(c) === 1 ? 14 : rankOf(c));       // the ace is high
export const points = (c) => (c === QUEEN ? 13 : suitOf(c) === HEARTS ? 1 : 0);
const SHOW = [SPADES, HEARTS, CLUBS, 1];           // black and red take turns in the hand
export const sortHand = (h) => h.sort((a, b) => SHOW.indexOf(suitOf(a)) - SHOW.indexOf(suitOf(b)) || power(a) - power(b));

export function newGame({ level = 'medium', target = 100 } = {}, rand = Math.random) {
  return dealRound({ level, target, round: -1, total: [0, 0, 0, 0] }, rand);
}

export function dealRound(s, rand = Math.random) {
  const deck = shuffle(newDeck(), rand);
  s.round++;
  s.hands = [0, 1, 2, 3].map((p) => sortHand(deck.slice(p * 13, p * 13 + 13)));
  s.taken = [[], [], [], []];
  s.voids = [0, 1, 2, 3].map(() => [false, false, false, false]);
  s.gave = [[], [], [], []];                       // the cards each player passed on
  s.trick = [];
  s.broken = false;
  s.scores = null;
  s.phase = passBy(s) ? 'pass' : 'play';
  s.turn = s.hands.findIndex((h) => h.includes(TWO_CLUBS));
  return s;
}

export const passBy = (s) => PASS_BY[s.round % 4];

// picks[p] = the three cards player p passes.
export function pass(s, picks) {
  const by = passBy(s);
  if (s.phase !== 'pass' || picks.some((c, p) => new Set(c).size !== 3 || !c.every((x) => s.hands[p].includes(x)))) return false;
  picks.forEach((cards, p) => { s.hands[p] = s.hands[p].filter((c) => !cards.includes(c)); });
  picks.forEach((cards, p) => { s.hands[(p + by) % 4].push(...cards); s.gave[p] = cards.slice(); });
  s.hands.forEach(sortHand);
  s.phase = 'play';
  s.turn = s.hands.findIndex((h) => h.includes(TWO_CLUBS));
  return true;
}

export function legal(s, p) {
  const h = s.hands[p];
  const first = s.taken.every((t) => !t.length);
  if (!s.trick.length) {
    if (first) return h.filter((c) => c === TWO_CLUBS);
    const rest = h.filter((c) => suitOf(c) !== HEARTS);
    return s.broken || !rest.length ? h.slice() : rest;
  }
  const same = h.filter((c) => suitOf(c) === suitOf(s.trick[0].c));
  if (same.length) return same;
  const clean = first ? h.filter((c) => !points(c)) : [];
  return clean.length ? clean : h.slice();
}

export function winnerOf(trick) {
  let best = trick[0];
  for (const x of trick) if (suitOf(x.c) === suitOf(best.c) && power(x.c) > power(best.c)) best = x;
  return best.p;
}

// Plays a card. The fourth card stays on the table until collect().
export function play(s, p, c) {
  if (s.phase !== 'play' || s.turn !== p || s.trick.length === 4 || !legal(s, p).includes(c)) return false;
  if (s.trick.length && suitOf(c) !== suitOf(s.trick[0].c)) s.voids[p][suitOf(s.trick[0].c)] = true;
  s.hands[p] = s.hands[p].filter((x) => x !== c);
  s.trick.push({ p, c });
  if (suitOf(c) === HEARTS) s.broken = true;
  s.turn = s.trick.length === 4 ? winnerOf(s.trick) : (p + 1) % 4;
  return true;
}

export const pointsTaken = (s) => s.taken.map((t) => t.reduce((a, c) => a + points(c), 0));

// Gives the finished trick to its winner. After the last one, the round is scored.
export function collect(s) {
  if (s.trick.length !== 4) return -1;
  const w = winnerOf(s.trick);
  s.taken[w].push(...s.trick.map((x) => x.c));
  s.trick = [];
  s.turn = w;
  if (!s.hands[w].length) {
    const pts = pointsTaken(s);
    s.moon = pts.indexOf(26);                      // all 26 points: the others get them instead
    s.scores = s.moon < 0 ? pts : pts.map((_, p) => (p === s.moon ? 0 : 26));
    s.total = s.total.map((n, p) => n + s.scores[p]);
    s.phase = s.total.some((n) => n >= s.target) ? 'over' : 'scored';
  }
  return w;
}

// Seats with the lowest total: the winners of a finished game.
export const leaders = (s) => [0, 1, 2, 3].filter((p) => s.total[p] === Math.min(...s.total));

// ---------- computer players ----------
export function choosePass(hand, level = 'medium', rand = Math.random) {
  if (level === 'easy') return shuffle(hand.slice(), rand).slice(0, 3);
  const n = [0, 0, 0, 0];
  for (const c of hand) n[suitOf(c)]++;
  const danger = (c) => {
    const s = suitOf(c), v = power(c);
    if (s === SPADES) return c === QUEEN ? (n[s] >= 5 ? 5 : 60) : v > 12 ? (n[s] >= 5 ? 4 : 45) : -5;
    if (s === HEARTS) return v * 1.6 + 4;
    return v * 1.4 + (n[s] <= 3 ? (4 - n[s]) * 5 : 0) - (v <= 4 ? 8 : 0);
  };
  return hand.slice().sort((a, b) => danger(b) - danger(a)).slice(0, 3);
}

const low = (a, b) => power(a) - power(b);

// Rules of thumb. Reads only player p's hand and the cards on show.
export function quickMove(s, p) {
  const opts = legal(s, p);
  if (opts.length === 1) return opts[0];
  const hand = s.hands[p];
  const queenOut = !hand.includes(QUEEN) && !s.taken.some((t) => t.includes(QUEEN)) && !s.trick.some((x) => x.c === QUEEN);
  const mySpades = hand.filter((c) => suitOf(c) === SPADES);

  if (!s.trick.length) {
    // Lead low from the suit where few cards are still higher... and never invite the queen.
    const risk = (c) => {
      const su = suitOf(c);
      let v = power(c);
      if (su === SPADES) {
        if (c === QUEEN) return 99;
        if (queenOut) return v > 12 ? 60 : v - 6;            // low spades push the queen out
        if (hand.includes(QUEEN)) return 30 + v;
      }
      const gone = s.taken.reduce((n, t) => n + t.filter((x) => suitOf(x) === su).length, 0);
      const mine = hand.filter((x) => suitOf(x) === su).length;
      v += Math.max(0, gone + mine - 7);                     // others may be out of this suit
      return su === HEARTS ? v + 2 : v;
    };
    return opts.reduce((a, b) => (risk(b) < risk(a) ? b : a));
  }

  const lead = suitOf(s.trick[0].c);
  if (suitOf(opts[0]) !== lead) {
    // Cannot follow: throw away the most dangerous card.
    const bad = (c) => {
      const su = suitOf(c), v = power(c);
      if (c === QUEEN) return 100;
      if (su === SPADES) return queenOut && v > 12 ? 60 + v : v - 4;
      return su === HEARTS ? v + 14 : v + (hand.filter((x) => suitOf(x) === su).length <= 2 ? 5 : 0);
    };
    return opts.reduce((a, b) => (bad(b) > bad(a) ? b : a));
  }

  const top = Math.max(...s.trick.filter((x) => suitOf(x.c) === lead).map((x) => power(x.c)));
  const pts = s.trick.reduce((n, x) => n + points(x.c), 0);
  const last = s.trick.length === 3;
  const under = opts.filter((c) => power(c) < top).sort(low);
  const over = opts.filter((c) => power(c) > top && c !== QUEEN).sort(low);
  if (under.includes(QUEEN)) return QUEEN;
  // The last player takes a harmless trick with the highest card.
  if (last && !pts && over.length) return over[over.length - 1];
  if (under.length) {
    const firstTrick = s.taken.every((t) => !t.length);
    if (firstTrick && over.length) return over[over.length - 1];
    return under[under.length - 1];
  }
  if (!over.length) return opts[0];
  if (lead === SPADES && queenOut && !last) return over.filter((c) => power(c) < 12)[0] ?? over[0];
  return last || (!pts && mySpades.length > 3) ? over[over.length - 1] : over[0];
}

// Deals the unseen cards to the other players in a way that fits what p has seen.
function imagine(s, p, rand) {
  const known = new Set([...s.hands[p], ...s.taken.flat(), ...s.trick.map((x) => x.c)]);
  const unseen = newDeck().filter((c) => !known.has(c));
  const to = (p + passBy(s)) % 4;
  const mine = to === p ? [] : s.gave[p].filter((c) => !known.has(c));
  for (let tries = 0; tries < 24; tries++) {
    const strict = tries < 20;
    const hands = s.hands.map((h, q) => (q === p ? h.slice() : []));
    const room = s.hands.map((h, q) => (q === p ? 0 : h.length));
    for (const c of mine) { hands[to].push(c); room[to]--; }
    const rest = shuffle(unseen.filter((c) => !mine.includes(c)), rand);
    const fits = (c) => [0, 1, 2, 3].filter((q) => q !== p && !(strict && s.voids[q][suitOf(c)]));
    rest.sort((a, b) => fits(a).length - fits(b).length);
    const ok = rest.every((c) => {
      const seats = fits(c).filter((q) => room[q] > 0);
      if (!seats.length) return false;
      // Weighted by free places, so every hand fills up evenly.
      let r = rand() * seats.reduce((n, q) => n + room[q], 0);
      const q = seats.find((x) => (r -= room[x]) < 0) ?? seats[seats.length - 1];
      hands[q].push(c);
      room[q]--;
      return true;
    });
    if (ok) return hands;
  }
  return null;
}

// Plays the round out many times on imagined hands and picks the card that costs least.
export function deepMove(s, p, { samples = 80, ms = 350, rand = Math.random } = {}) {
  const opts = legal(s, p);
  if (opts.length === 1) return opts[0];
  const cost = opts.map(() => 0);
  const t0 = Date.now();
  for (let n = 0; n < samples && Date.now() - t0 < ms; n++) {
    const hands = imagine(s, p, rand);
    if (!hands) return quickMove(s, p);
    opts.forEach((c, i) => {
      const g = {
        ...s, hands: hands.map((h) => h.slice()), taken: s.taken.map((t) => t.slice()),
        trick: s.trick.slice(), voids: s.voids.map((v) => v.slice()), total: s.total,
      };
      play(g, p, c);
      while (g.phase === 'play') {
        if (g.trick.length === 4) collect(g);
        else play(g, g.turn, quickMove(g, g.turn));
      }
      cost[i] += g.scores[p] - (g.scores.reduce((a, b) => a + b, 0) - g.scores[p]) / 6;
    });
  }
  let best = 0;
  cost.forEach((v, i) => { if (v < cost[best]) best = i; });
  return opts[best];
}

export function chooseCard(s, p, level = s.level, opt = {}) {
  const rand = opt.rand || Math.random;
  if (level === 'hard') return deepMove(s, p, opt);
  if (level === 'easy' && rand() < 0.35) { const o = legal(s, p); return o[Math.floor(rand() * o.length)]; }
  return quickMove(s, p);
}
