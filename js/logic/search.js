// Best-first search, used to look for a winning line in Solitaire and FreeCell.
// The game gives: key(state) → string, moves(state) → list, apply(state, move) → new state,
// score(state) → number (lower is closer to winning), done(state) → boolean.
// Returns the list of moves, or null when the limit runs out (or no line exists).
export function bestFirst(start, { key, moves, apply, score, done }, { nodes = 20000, ms = Infinity } = {}) {
  if (done(start)) return [];
  const t0 = Date.now();
  const seen = new Set([key(start)]);
  const buckets = [];                 // buckets[score] = stack of entries, newest first
  const push = (e, s) => { (buckets[s] ||= []).push(e); };
  push({ state: start, prev: null, move: null }, Math.max(0, Math.round(score(start))));
  let low = 0;
  for (let n = 0; n < nodes; n++) {
    if (n % 64 === 63 && Date.now() - t0 > ms) return null;
    while (low < buckets.length && !buckets[low]?.length) low++;
    if (low >= buckets.length) return null;
    const cur = buckets[low].pop();
    for (const move of moves(cur.state)) {
      const state = apply(cur.state, move);
      const k = key(state);
      if (seen.has(k)) continue;
      seen.add(k);
      const entry = { state, prev: cur, move };
      if (done(state)) {
        const line = [];
        for (let e = entry; e.prev; e = e.prev) line.push(e.move);
        return line.reverse();
      }
      const s = Math.max(0, Math.round(score(state)));
      push(entry, s);
      if (s < low) low = s;
    }
  }
  return null;
}
