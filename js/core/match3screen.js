// The screen shared by Candy Swap and Jewel Castle: the board, swiping, the animations and the
// end of a level. The rules are in logic/match3.js. `play()` there works out a whole move at
// once and returns its steps; this file shows them one after another.
import * as m3 from '../logic/match3.js';
import { t } from './i18n.js';
import { el, surface, loop, rrect, fmt, ease, clamp, lerp, levelBar, Floaters, ICONS } from './ui.js';
import { ART, RAINBOW, pictures } from './match3art.js';

const T = { swap: 0.17, clear: 0.3, collect: 0.4, shuffle: 0.6 };
const T_HINT = 3;
const EXTRA = 5;                   // moves given when a level runs out of moves

// look: { board, cell, edge } colours. store keys start with the theme's name.
export function mountMatch3(root, app, { theme, look }) {
  const { store } = app;
  const K = theme + '.';
  let level = store.get(K + 'level', 1);
  let maxLevel = Math.max(level, store.get(K + 'max', 1));
  let g = null;                    // the game, always ahead of what is on screen
  let shown = null;                // what is on screen: the state after the last finished step
  let steps = [];
  let step = null;                 // { ...step, t, dur, tracks }
  let sel = -1;
  let drag = null;
  let hint = null;                 // { a, b, t }
  let bad = null;                  // a swap that does nothing: { a, b, t }
  let sparks = [];
  let wave = 0;                    // clears in a row within one move
  let destroyed = false, asking = false;
  let timer = 0;
  const floaters = new Floaters();

  const bar = levelBar(root, {
    onPrev: () => { if (level > 1) load(level - 1); },
    onNext: () => { if (level < maxLevel) load(level + 1); },
  });
  const hud = el('div', 'm3-hud');
  const goalBox = el('div', 'chip m3-goals');
  const moveBox = el('div', 'chip', `<span class="k">${t('Moves')}</span><span class="v"></span>`);
  const scoreBox = el('div', 'chip', `<span class="k">${t('Score')}</span><span class="v"></span>`);
  hud.append(goalBox, moveBox, scoreBox);
  const stage = el('div', 'stage');
  root.append(hud, stage);
  app.action(ICONS.hint, t('Hint'), showHint);
  app.action(ICONS.restart, t('Restart level'), askRestart);

  let L = null, pic = null;
  const s = surface(stage, () => { measure(); draw(); });

  function measure() {
    if (!g) return;
    const H = g.mask.length / g.W;
    const cell = clamp(Math.min((s.w - 12) / g.W, (s.h - 14) / H), 8, 72);
    L = { cell, H, x: (s.w - cell * g.W) / 2, y: Math.max(7, (s.h - cell * H) / 2) };
    pic = pictures(theme, cell, s.dpr);
  }
  const at = (i) => ({ x: L.x + (i % g.W) * L.cell, y: L.y + Math.floor(i / g.W) * L.cell });

  // ---------- state ----------
  const save = () => store.set(K + 'save', g);
  const now = () => ({ gems: g.gems.slice(), under: g.under.slice(), block: g.block.slice(), ice: g.ice.slice(), goals: g.goals.map((o) => ({ ...o })), score: g.score });

  function load(n, resume = false) {
    clearTimeout(timer);
    level = Math.max(1, n);
    maxLevel = Math.max(maxLevel, level);
    store.set(K + 'level', level);
    store.set(K + 'max', maxLevel);
    const old = resume ? store.get(K + 'save', null) : null;
    g = m3.valid(old, theme, level) && !m3.isWon(old) ? old : m3.newGame(m3.makeLevel(theme, level), (Math.random() * 2 ** 31) | 0);
    shown = now();
    steps = []; step = null; sel = -1; drag = null; hint = null; bad = null; sparks = []; asking = false;
    floaters.items = [];
    bar.set(level, maxLevel);
    buildGoals();
    measure();
    refresh();
    save();
    if (m3.isLost(g)) timer = setTimeout(lost, 400);
  }

  function buildGoals() {
    const small = pictures(theme, 32, Math.min(3, window.devicePixelRatio || 1));
    goalBox.replaceChildren(...g.goals.map((o) => {
      const box = el('div', 'm3-goal');
      const src = o.type === 'color' ? small('gem', { c: o.c, s: '' }) : o.type === 'item' ? small('gem', { c: -1, s: 'item' }) : small(o.type, 1);
      const c = document.createElement('canvas');
      c.width = src.width; c.height = src.height;
      c.getContext('2d').drawImage(src, 0, 0);
      box.append(c, el('span'));
      return box;
    }));
  }

  function refresh() {
    shown.goals.forEach((o, i) => {
      const box = goalBox.children[i];
      box.classList.toggle('done', o.n <= 0);
      box.lastChild.textContent = o.n > 0 ? o.n : '✓';
    });
    const v = moveBox.querySelector('.v');
    const left = g.limit - g.used;
    v.textContent = g.limit ? Math.max(0, left) : g.used;
    v.classList.toggle('low', g.limit > 0 && left <= 5);
    scoreBox.querySelector('.v').textContent = fmt(shown.score);
    ticker.kick();
  }

  // ---------- moves ----------
  const busy = () => !!step || steps.length > 0;

  function trySwap(a, b) {
    sel = -1;
    drag = null;
    hint = null;
    if (busy() || asking || m3.isWon(g) || m3.isLost(g) || b < 0 || !g.gems[a] || !g.gems[b]) { ticker.kick(); return; }
    const list = m3.play(g, a, b);
    if (!list) {
      if (g.ice[a] || g.ice[b]) app.toast(t('This piece is locked. Match it to free it.'), 1500);
      bad = { a, b, t: 0 };
      app.sfx('bump');
      app.haptic(12);
      ticker.kick();
      return;
    }
    save();
    steps = list;
    wave = 0;
    app.sfx('move');
    begin();
    refresh();
  }

  // Falling speeds up: tick n is reached at this time.
  const tickTime = (n) => (Math.sqrt(1 + n * 0.32) - 1) / 1.9;

  function begin() {
    step = steps.shift() || null;
    if (!step) { finish(); return; }
    step.t = 0;
    if (step.kind === 'fall') {
      // One track per piece: the cells it passes and when.
      const tracks = new Map();
      let last = 0;
      for (const m of step.moves) {
        if (!tracks.has(m.id)) tracks.set(m.id, { gem: m.gem, born: m.from < 0, pts: [{ i: m.from < 0 ? m.to - g.W : m.from, k: m.tick }] });
        const tr = tracks.get(m.id);
        const prev = tr.pts[tr.pts.length - 1];
        if (prev.k < m.tick) tr.pts.push({ i: prev.i, k: m.tick });      // it waited
        tr.pts.push({ i: m.to, k: m.tick + 1 });
        last = Math.max(last, m.tick + 1);
      }
      step.tracks = tracks;
      step.dur = tickTime(last) + 0.05;
    } else step.dur = T[step.kind];
    if (step.kind === 'clear') {
      wave++;
      const strong = step.fx.length > 0;
      app.sfx(strong ? 'big' : wave > 1 ? 'clear' : 'pop');
      app.haptic(strong ? 30 : 10);
      shown.under = step.after.under;
      shown.block = step.after.block;
      shown.ice = step.after.ice;
      shown.goals = step.after.goals;
      shown.score = step.after.score;
      for (const { i, gem } of step.removed) if (gem.c >= 0) burst(i, ART[theme][gem.c].color, 4);
      for (const { i, what } of step.broken) if (what !== 'under') burst(i, what === 'block' ? (theme === 'candy' ? '#ffd3e6' : '#9aa3bb') : '#dfe8ff', 6);
      if (step.points >= 60) {
        const all = step.removed.length ? step.removed : step.broken;
        const mid = at(all[Math.floor(all.length / 2)].i);
        floaters.add('+' + step.points, clamp(mid.x + L.cell / 2, 40, s.w - 40), mid.y + L.cell / 2, '#fff', Math.round(L.cell * 0.46));
      }
      if (wave === 3) floaters.add(t('Lovely!'), s.w / 2, L.y + L.cell * 2.5, '#ffd54a', 34);
      if (wave === 5) floaters.add(t('Wonderful!'), s.w / 2, L.y + L.cell * 2.5, '#ff9bd0', 38);
      refresh();
    } else if (step.kind === 'collect') {
      app.sfx('done');
      app.haptic(20);
      shown.goals = step.after.goals;
      shown.score = step.after.score;
      refresh();
    } else if (step.kind === 'shuffle') {
      app.sfx('rotate');
      app.toast(t('No moves left, so the board was mixed'), 1800);
    }
  }

  function finish() {
    shown = now();
    refresh();
    if (m3.isWon(g)) {
      store.del(K + 'save');
      clearTimeout(timer);
      timer = setTimeout(celebrate, 450);
    } else if (m3.isLost(g)) {
      clearTimeout(timer);
      timer = setTimeout(lost, 450);
    }
  }

  function showHint() {
    if (busy() || asking || m3.isWon(g) || m3.isLost(g)) return;
    const m = m3.bestMove(g);
    if (!m) return;
    sel = -1;
    hint = { a: m[0], b: m[1], t: 0 };
    app.sfx('select');
    ticker.kick();
  }

  async function askRestart() {
    if (asking) return;
    if (g.used > 0 && !m3.isLost(g)) {
      const v = await app.modal({
        title: t('Restart level'), html: `<p style="text-align:center">${t('Start this level from the beginning?')}</p>`,
        buttons: [{ label: t('Cancel'), value: false }, { label: t('Restart'), value: true, primary: true }],
      });
      if (!v || destroyed) return;
    }
    load(level);
  }

  async function celebrate() {
    if (destroyed || asking) return;
    asking = true;
    app.sfx('win');
    app.haptic(40);
    maxLevel = Math.max(maxLevel, level + 1);
    store.set(K + 'max', maxLevel);
    const n = m3.stars(g);
    const v = await app.modal({
      title: t('Level {n} done!', { n: level }),
      html: `<div class="m3-stars" role="img" aria-label="${n}/3">${'★'.repeat(n)}<i>${'★'.repeat(3 - n)}</i></div><p style="text-align:center">${g.limit ? t('Score') + ': <b>' + fmt(g.score) + '</b>' : t('Moves') + ': <b>' + g.used + '</b>'}</p>`,
      buttons: [{ label: t('Replay'), value: 'replay' }, { label: t('Next level'), value: 'next', primary: true }],
      dismissable: false,
    });
    if (!destroyed) load(v === 'replay' ? level : level + 1);
  }

  async function lost() {
    if (destroyed || asking) return;
    asking = true;
    app.sfx('lose');
    const v = await app.modal({
      title: t('Out of moves'),
      html: `<p style="text-align:center">${t('So close! Take {n} more moves, or start the level again.', { n: EXTRA })}</p>`,
      buttons: [{ label: t('Try again'), value: 'again' }, { label: t('{n} more moves', { n: EXTRA }), value: 'more', primary: true }],
      dismissable: false,
    });
    asking = false;
    if (destroyed) return;
    if (v === 'more') { g.limit += EXTRA; g.extra = (g.extra || 0) + 1; save(); refresh(); }
    else load(level);
  }

  // ---------- input: swipe a piece, or tap it and then its neighbour ----------
  function cellAt(p) {
    const x = Math.floor((p.x - L.x) / L.cell), y = Math.floor((p.y - L.y) / L.cell);
    if (x < 0 || y < 0 || x >= g.W || y >= L.H) return -1;
    const i = y * g.W + x;
    return g.mask[i] ? i : -1;
  }
  s.canvas.addEventListener('pointerdown', (e) => {
    if (busy() || asking || !L) return;
    try { s.canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    const p = s.point(e);
    const i = cellAt(p);
    hint = null;
    if (i < 0 || !g.gems[i]) { sel = -1; ticker.kick(); return; }
    if (sel >= 0 && m3.adjacent(g, sel, i)) { trySwap(sel, i); return; }
    drag = { i, x: p.x, y: p.y, id: e.pointerId, was: sel === i };
    sel = i;
    app.sfx('tap');
    ticker.kick();
  });
  s.canvas.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const p = s.point(e);
    const dx = p.x - drag.x, dy = p.y - drag.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < L.cell * 0.4) return;
    const { i } = drag;
    const c = i % g.W;
    const to = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? (c < g.W - 1 ? i + 1 : -1) : c > 0 ? i - 1 : -1) : dy > 0 ? (i + g.W < g.mask.length ? i + g.W : -1) : i - g.W;
    trySwap(i, to);
  });
  const drop = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (drag.was) sel = -1;                       // a second tap on the same piece lets go of it
    drag = null;
    ticker.kick();
  };
  s.canvas.addEventListener('pointerup', drop);
  s.canvas.addEventListener('pointercancel', drop);

  // ---------- drawing ----------
  function burst(i, color, n) {
    if (sparks.length > 260) return;
    const p = at(i);
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, v = L.cell * (1.2 + Math.random() * 2.2);
      sparks.push({ x: p.x + L.cell / 2, y: p.y + L.cell / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v - L.cell, r: L.cell * (0.05 + Math.random() * 0.06), color, t: 0 });
    }
  }

  function gemAt(gem, x, y, scale = 1, alpha = 1) {
    const { ctx } = s;
    const c = L.cell * scale;
    if (c < 1 || alpha <= 0) return;
    ctx.globalAlpha = alpha;
    ctx.drawImage(pic('gem', gem), x + (L.cell - c) / 2, y + (L.cell - c) / 2, c, c);
    ctx.globalAlpha = 1;
  }

  function drawBoard() {
    const { ctx } = s;
    const c = L.cell;
    ctx.fillStyle = look.edge;
    g.mask.forEach((m, i) => {
      if (!m) return;
      const p = at(i);
      rrect(ctx, p.x - 4, p.y - 4, c + 8, c + 8, c * 0.24);
      ctx.fill();
      // Bridges to the next cells, so only the outer corners of the board are round.
      if ((i + 1) % g.W && g.mask[i + 1]) ctx.fillRect(p.x + c / 2, p.y - 4, c, c + 8);
      if (g.mask[i + g.W]) ctx.fillRect(p.x - 4, p.y + c / 2, c + 8, c);
    });
    g.mask.forEach((m, i) => {
      if (!m) return;
      const p = at(i);
      ctx.fillStyle = ((i % g.W) + Math.floor(i / g.W)) % 2 ? look.cell : look.board;
      ctx.fillRect(p.x, p.y, c + 0.5, c + 0.5);
      if (shown.under[i]) ctx.drawImage(pic('under', Math.min(2, shown.under[i])), p.x, p.y, c, c);
    });
    if (g.goals.some((o) => o.type === 'item')) {            // where things carried down leave
      ctx.fillStyle = '#ffd54a';
      g.mask.forEach((m, i) => {
        if (!m || !m3.isExit(g, i)) return;
        const p = at(i), x = p.x + c / 2, y = p.y + c;
        ctx.beginPath(); ctx.moveTo(x - c * 0.13, y - c * 0.09); ctx.lineTo(x + c * 0.13, y - c * 0.09); ctx.lineTo(x, y + c * 0.05); ctx.fill();
      });
    }
  }

  function trackPos(tr, time) {
    const { pts } = tr;
    if (time <= tickTime(pts[0].k)) return tr.born ? null : at(pts[0].i);
    for (let n = 1; n < pts.length; n++) {
      const b = tickTime(pts[n].k);
      if (time > b) continue;
      const a = tickTime(pts[n - 1].k), k = (time - a) / (b - a || 1);
      const p = at(pts[n - 1].i), q = at(pts[n].i);
      return { x: lerp(p.x, q.x, k), y: lerp(p.y, q.y, k), a: tr.born && n === 1 ? k : 1 };
    }
    return at(pts[pts.length - 1].i);
  }

  function drawFx(fx, k) {
    const { ctx } = s;
    const c = L.cell, w = c * g.W, h = c * L.H;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const f of fx) {
      const p = at(f.i), x = p.x + c / 2, y = p.y + c / 2;
      const fat = c * (0.5 + (f.wide || 0) * 1.9) * (1 - k);
      ctx.globalAlpha = 0.75 * (1 - k);
      ctx.fillStyle = ctx.strokeStyle = '#fff3c4';
      if (f.s === 'h') ctx.fillRect(lerp(x, L.x, ease.out(k)), y - fat / 2, w * ease.out(k), fat);
      else if (f.s === 'v') ctx.fillRect(x - fat / 2, lerp(y, L.y, ease.out(k)), fat, h * ease.out(k));
      else if (f.s === 'b' || f.s === 'all') {
        ctx.lineWidth = c * 0.5 * (1 - k);
        ctx.beginPath(); ctx.arc(x, y, c * (f.s === 'all' ? 9 : 1.7 + (f.wide || 0)) * ease.out(k), 0, Math.PI * 2); ctx.stroke();
      } else if (f.s === 'x') {
        ctx.lineWidth = Math.max(1, fat * 0.8);
        const d = Math.max(w, h) * ease.out(k);
        ctx.save();
        ctx.beginPath(); ctx.rect(L.x, L.y, w, h); ctx.clip();
        ctx.beginPath(); ctx.moveTo(x - d, y - d); ctx.lineTo(x + d, y + d); ctx.moveTo(x + d, y - d); ctx.lineTo(x - d, y + d); ctx.stroke();
        ctx.restore();
      } else if (f.s === 'r') {
        ctx.lineWidth = Math.max(1, c * 0.12 * (1 - k));
        (f.cells || []).forEach((i, n) => {
          const q = at(i);
          ctx.strokeStyle = RAINBOW[n % RAINBOW.length];
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(lerp(x, q.x + c / 2, Math.min(1, k * 2.5)), lerp(y, q.y + c / 2, Math.min(1, k * 2.5))); ctx.stroke();
        });
      }
    }
    ctx.restore();
  }

  function draw() {
    s.begin();
    if (!g || !L) return;
    const { ctx } = s;
    const c = L.cell;
    drawBoard();
    const k = step ? clamp(step.t / step.dur, 0, 1) : 0;
    const moving = new Map();
    if (step?.kind === 'swap') {
      const a = at(step.a), b = at(step.b), e = ease.inOut(k);
      moving.set(step.a, { x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e) });
      moving.set(step.b, { x: lerp(b.x, a.x, e), y: lerp(b.y, a.y, e) });
    } else if (bad) {
      const a = at(bad.a), b = at(bad.b), e = Math.sin(clamp(bad.t / 0.28, 0, 1) * Math.PI) * 0.35;
      moving.set(bad.a, { x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e) });
      moving.set(bad.b, { x: lerp(b.x, a.x, e), y: lerp(b.y, a.y, e) });
    }
    const gone = step?.kind === 'clear' ? new Set(step.removed.map((o) => o.i)) : null;
    const taken = step?.kind === 'collect' ? new Set(step.taken.map((o) => o.i)) : null;
    shown.gems.forEach((gem, i) => {
      if (!gem || (step?.tracks && step.tracks.has(gem.id))) return;
      let p = moving.get(i) || at(i), scale = 1, alpha = 1;
      if (gone?.has(i)) { scale = k < 0.25 ? 1 + k * 0.6 : 1.15 * (1 - (k - 0.25) / 0.75); alpha = 1 - k * 0.5; }
      if (taken?.has(i)) { p = { x: p.x, y: p.y + c * ease.inOut(k) * 0.9 }; alpha = 1 - k; }
      if (step?.kind === 'shuffle') scale = Math.abs(Math.cos(k * Math.PI));
      if (hint && (i === hint.a || i === hint.b)) scale = 1 + 0.12 * Math.sin(hint.t * 9);
      const shownGem = step?.kind === 'shuffle' && k > 0.5 ? step.after.gems[i] || gem : gem;
      gemAt(shownGem, p.x, p.y, scale, alpha);
    });
    if (step?.kind === 'clear') for (const m of step.made) { const p = at(m.i); gemAt(m.gem, p.x, p.y, Math.max(0.05, ease.outBack(k)), 1); }
    if (step?.tracks) {
      for (const tr of step.tracks.values()) {
        const p = trackPos(tr, step.t);
        if (p) gemAt(tr.gem, p.x, p.y, 1, p.a ?? 1);
      }
    }
    g.mask.forEach((m, i) => {
      if (!m || (!shown.block[i] && !shown.ice[i])) return;
      const p = at(i);
      ctx.drawImage(shown.block[i] ? pic('block', Math.min(2, shown.block[i])) : pic('ice', 1), p.x, p.y, c, c);
    });
    const frame = (i, color, a = 1) => {
      const p = at(i);
      ctx.globalAlpha = a;
      ctx.lineWidth = Math.max(3, c * 0.08);
      ctx.strokeStyle = color;
      rrect(ctx, p.x + 2, p.y + 2, c - 4, c - 4, c * 0.2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    };
    if (sel >= 0) frame(sel, '#fff');
    if (hint) for (const i of [hint.a, hint.b]) frame(i, '#2fe08f', 0.65 + 0.35 * Math.sin(hint.t * 9));
    if (step?.kind === 'clear') drawFx(step.fx, k);
    for (const q of sparks) {
      ctx.globalAlpha = 1 - q.t / 0.6;
      ctx.fillStyle = q.color;
      ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    floaters.draw(ctx);
  }

  const ticker = loop((dt) => {
    if (destroyed || !g) return false;
    if (step) {
      step.t += dt;
      if (step.t >= step.dur) {
        shown = { ...step.after };
        begin();
      }
    }
    if (hint && (hint.t += dt) > T_HINT) hint = null;
    if (bad && (bad.t += dt) > 0.28) bad = null;
    for (const q of sparks) { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += L.cell * 14 * dt; }
    sparks = sparks.filter((q) => q.t < 0.6);
    const text = floaters.update(dt);
    draw();
    return !!step || !!hint || !!bad || sparks.length > 0 || text;
  });

  load(level, true);

  return {
    destroy() {
      destroyed = true;
      clearTimeout(timer);
      ticker.stop();
      s.destroy();
    },
  };
}
