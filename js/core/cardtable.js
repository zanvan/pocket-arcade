// A table of cards on a canvas, shared by Solitaire, FreeCell and Hearts. The game says where
// every card belongs; the table moves, flips and draws the cards, and turns touches into taps
// and drags.
//
// The game gives:
//   layout(w, h) → L with at least { cw }, the card width
//   view(L) → { places: [{ pile, x, y, sign }], cards: [{ c, x, y, up, pile, i, s, side, dim, gone }] }
//             cards in drawing order; s = scale, side = suit under the rank, gone = fades out
//   tap(pile, i)                 a touch without a drag (i = -1 on an empty place)
//   lift(pile, i) → cards | null what a drag picks up (optional)
//   canDrop(pile, n, to), drop(pile, n, to)
//   under(ctx, L), over(ctx, L)  extra drawing (optional)
//   touch()                      any touch, before the rest (optional; true swallows it)
import { surface, loop, ease, lerp, rrect } from './ui.js';
import { ASPECT, cardSprite, drawPlace } from './cards.js';

const T_MOVE = 0.2, T_SHAKE = 0.32, T_GLOW = 2.6;

export function cardTable(parent, game) {
  let L = null;
  let view = { places: [], cards: [] };
  let drag = null;
  let glow = null;                 // { cards: Set, piles: Set, t }
  let shake = null;                // { cards: Set, t }
  const at = new Map();            // card → where it is drawn right now
  const s = surface(parent, () => { L = game.layout(s.w, s.h); sync(false); });

  // Reads the game's view and starts moving every card that is not in its place yet.
  // stagger: seconds between one moving card and the next. time: seconds per move.
  function sync(animate = true, { stagger = 0, time = T_MOVE } = {}) {
    if (!L) return;
    view = game.view(L);
    let order = 0;
    for (const v of view.cards) {
      const to = { x: v.x, y: v.y, s: v.s ?? 1, a: v.gone ? 0 : 1 };
      let c = at.get(v.c);
      if (!c) { c = { ...to, up: v.up }; at.set(v.c, c); }
      const flip = c.up !== v.up;
      const moved = Math.abs(c.x - to.x) > 0.5 || Math.abs(c.y - to.y) > 0.5 || c.s !== to.s || c.a !== to.a;
      c.up = v.up;
      if (!animate || (!moved && !flip)) { Object.assign(c, to, { go: null }); continue; }
      // A card already on its way there keeps going.
      if (c.go && !flip && c.go.to.x === to.x && c.go.to.y === to.y && c.go.to.s === to.s) continue;
      // A card that only shifts a little (raised in a hand, a column closing up) stays in its layer.
      const near = !flip && Math.hypot(c.x - to.x, c.y - to.y) < L.cw * 0.6;
      c.go = { from: { x: c.x, y: c.y, s: c.s, a: c.a }, to, t: -stagger * order++, time, flip, near };
    }
    ticker.kick();
  }

  // Puts every card on one spot, so the next sync deals them out from there.
  function gather(x, y) {
    for (let c = 0; c < 52; c++) at.set(c, { x, y, s: 1, a: 1, up: false, go: null });
  }

  const height = () => L.cw * ASPECT;
  const inside = (p, x, y, k = 1) => p.x >= x && p.x <= x + L.cw * k && p.y >= y && p.y <= y + height() * k;
  function hit(p) {
    for (let i = view.cards.length - 1; i >= 0; i--) {
      const v = view.cards[i];
      if (!v.gone && v.pile && inside(p, v.x, v.y, v.s ?? 1)) return v;
    }
    const pl = view.places.find((q) => q.pile && inside(p, q.x, q.y));
    return pl ? { pile: pl.pile, i: -1 } : null;
  }

  // The legal pile that the dragged card covers most.
  function target(x, y) {
    const box = new Map();
    for (const q of [...view.places, ...view.cards]) {
      if (!q.pile) continue;
      const b = box.get(q.pile);
      if (!b) box.set(q.pile, { x: q.x, y: q.y, r: q.x + L.cw, b: q.y + height() });
      else { b.x = Math.min(b.x, q.x); b.y = Math.min(b.y, q.y); b.r = Math.max(b.r, q.x + L.cw); b.b = Math.max(b.b, q.y + height()); }
    }
    let best = null, most = L.cw * height() * 0.08;
    for (const [pile, b] of box) {
      const w = Math.min(b.r, x + L.cw) - Math.max(b.x, x);
      const h = Math.min(b.b, y + height()) - Math.max(b.y, y);
      if (w > 0 && h > 0 && w * h > most && game.canDrop(drag.pile, drag.cards.length, pile)) { best = pile; most = w * h; }
    }
    return best;
  }

  s.canvas.addEventListener('pointerdown', (e) => {
    if (drag || !L || game.touch?.()) return;
    const p = s.point(e);
    const h = hit(p);
    if (!h) return;
    try { s.canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    drag = { id: e.pointerId, pile: h.pile, i: h.i, p0: p, cards: null, moved: false };
  });
  s.canvas.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const p = s.point(e);
    if (!drag.moved) {
      if (Math.hypot(p.x - drag.p0.x, p.y - drag.p0.y) < 7) return;
      drag.moved = true;
      drag.cards = drag.i >= 0 ? game.lift?.(drag.pile, drag.i) || null : null;
      if (drag.cards) {
        drag.start = drag.cards.map((c) => ({ x: at.get(c).x, y: at.get(c).y }));
        glow = null;
      }
    }
    if (!drag.cards) return;
    drag.cards.forEach((c, k) => {
      const a = at.get(c);
      a.go = null;
      a.x = drag.start[k].x + p.x - drag.p0.x;
      a.y = drag.start[k].y + p.y - drag.p0.y;
    });
    ticker.kick();
  });
  const release = (e, cancelled) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    if (!d.moved && !cancelled) { drag = null; game.tap(d.pile, d.i); return; }
    if (!d.cards) { drag = null; return; }
    const a = at.get(d.cards[0]);
    const to = cancelled ? null : target(a.x, a.y);
    drag = null;
    if (to) game.drop(d.pile, d.cards.length, to);
    else sync();
  };
  s.canvas.addEventListener('pointerup', (e) => release(e, false));
  s.canvas.addEventListener('pointercancel', (e) => release(e, true));

  // ---------- drawing ----------
  function drawCard(ctx, v, lifted) {
    const c = at.get(v.c);
    if (!c || c.a <= 0) return;
    let up = v.up, sx = 1;
    if (c.go?.flip) {
      const k = Math.max(0, c.go.t / c.go.time);
      sx = Math.max(0.04, Math.abs(Math.cos(Math.PI * k)));
      if (k < 0.5) up = !up;
    }
    let x = c.x;
    if (shake?.cards.has(v.c)) x += Math.sin(shake.t * 50) * L.cw * 0.07 * (1 - shake.t / T_SHAKE);
    const w = L.cw * c.s, h = height() * c.s;
    if (c.a < 1) ctx.globalAlpha = c.a;
    if (lifted) { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 14 * s.dpr; ctx.shadowOffsetY = 5 * s.dpr; }
    ctx.drawImage(cardSprite(up ? v.c : -1, L.cw, s.dpr, !!v.side), x + (w - w * sx) / 2, c.y, w * sx, h);
    if (lifted) ctx.restore();
    if (v.dim && !c.go) {
      rrect(ctx, x, c.y, w, h, w * 0.12);
      ctx.fillStyle = 'rgba(16,24,44,0.38)';
      ctx.fill();
    }
    if (glow?.cards.has(v.c)) ring(ctx, x, c.y, w);
    ctx.globalAlpha = 1;
  }

  function ring(ctx, x, y, w) {
    ctx.save();
    ctx.globalAlpha = 0.6 + 0.4 * Math.sin(glow.t * 8);
    rrect(ctx, x, y, w, w * ASPECT, w * 0.12);
    ctx.strokeStyle = '#ffc22e';
    ctx.lineWidth = Math.max(3, w * 0.09);
    ctx.stroke();
    ctx.restore();
  }

  function draw() {
    s.begin();
    if (!L) return;
    const { ctx } = s;
    for (const p of view.places) drawPlace(ctx, p.x, p.y, L.cw, p.sign);
    game.under?.(ctx, L);
    const held = new Set(drag?.cards || []);
    const moving = [];
    for (const v of view.cards) {
      if (held.has(v.c)) continue;
      const go = at.get(v.c)?.go;
      if (go && !go.near) moving.push(v);
      else drawCard(ctx, v, false);
    }
    // The place a hint points at glows on top of what lies there.
    if (glow) {
      for (const pile of glow.piles) {
        const top = view.cards.filter((v) => v.pile === pile && !glow.cards.has(v.c)).pop() || view.places.find((p) => p.pile === pile);
        if (top) ring(ctx, top.x, top.y, L.cw);
      }
    }
    for (const v of moving) drawCard(ctx, v, false);
    for (const v of view.cards) if (held.has(v.c)) drawCard(ctx, v, true);
    game.over?.(ctx, L);
  }

  const ticker = loop((dt) => {
    let busy = false;
    for (const c of at.values()) {
      if (!c.go) continue;
      c.go.t += dt;
      const k = Math.min(1, Math.max(0, c.go.t / c.go.time));
      const e = ease.out(k);
      for (const f of ['x', 'y', 's', 'a']) c[f] = lerp(c.go.from[f], c.go.to[f], e);
      if (k >= 1) c.go = null;
      else busy = true;
    }
    if (shake && (shake.t += dt) > T_SHAKE) shake = null;
    if (glow && (glow.t += dt) > T_GLOW) glow = null;
    draw();
    return busy || !!shake || !!glow;
  });

  return {
    sync, gather,
    get size() { return { w: s.w, h: s.h }; },
    glow(cards, piles = []) { glow = { cards: new Set(cards), piles: new Set(piles), t: 0 }; ticker.kick(); },
    noGlow() { glow = null; ticker.kick(); },
    shake(cards) { shake = { cards: new Set(cards), t: 0 }; ticker.kick(); },
    redraw() { ticker.kick(); },
    destroy() { ticker.stop(); s.destroy(); },
  };
}
