// Mahjong, matching pairs: the classic boards and the "Big tiles" boards.
import * as mj from '../logic/mahjong.js';
import { t } from '../core/i18n.js';
import { el, surface, loop, rrect, ease, clamp, lerp, levelBar, Floaters, ICONS } from '../core/ui.js';
import { ASPECT, SHUFFLE_ICON, tileSprites, tileCounter } from '../core/mahjongtiles.js';

const T_FX = 0.38;        // a matched pair floats away
const T_SHUFFLE = 0.8;    // tiles flip over in a wave
const T_HINT = 2.8;
const T_SHAKE = 0.3;

// set: which boards (see SETS in the rules), key: where progress is saved, streaks: count pairs
// in a row.
export function mountPairs(root, app, { set, key, streaks }) {
  let level = app.store.get(key + '.level', 1);
  let maxLevel = Math.max(level, app.store.get(key + '.max', 1));
  let board = [];              // every tile of the level: { id, x, y, z, face, alive }
  let history = [];            // [idA, idB, faceA, faceB] for a pair, [-1, faces] for a shuffle
  let remaining = [];          // alive tiles
  let freeIds = new Set();
  let selected = -1;
  let hint = null;             // { a, b, t }
  let fx = [];                 // pairs on their way out
  let shuf = null;             // { t, old } while the tiles flip
  let shake = new Map();       // blocked tile id -> seconds since tapped
  let won = false;
  let stuckOpen = false;
  let destroyed = false;
  let timers = [];
  let streak = 0;              // pairs in a row without a wrong tap, undo or shuffle
  const floaters = new Floaters();

  const bar = levelBar(root, {
    onPrev: () => { if (level > 1) loadLevel(level - 1); },
    onNext: () => { if (level < maxLevel) loadLevel(level + 1); },
  });
  const showLeft = tileCounter(bar.bar);
  const stage = el('div', 'stage');
  root.append(stage);

  app.action(ICONS.hint, t('Hint'), showHint);
  const shuffleBtn = app.action(SHUFFLE_ICON, t('Shuffle'), () => doShuffle());
  const undoBtn = app.action(ICONS.undo, t('Undo'), undo);
  app.action(ICONS.restart, t('Restart level'), () => loadLevel(level));

  let L = { cw: 0 };
  let sprite = null;
  const s = surface(stage, () => { layout(); draw(); });

  function later(fn, ms) {
    const id = setTimeout(() => { timers = timers.filter((x) => x !== id); if (!destroyed) fn(); }, ms);
    timers.push(id);
  }

  // ---------- geometry ----------
  // A tile covers 2x2 half cells. Each layer is drawn a little up and to the left, so
  // a tile's right and bottom edge show as its thickness.
  function layout() {
    if (!board.length) return;
    let W = 2, H = 2, Z = 0;
    for (const b of board) { W = Math.max(W, b.x + 2); H = Math.max(H, b.y + 2); Z = Math.max(Z, b.z); }
    const lift = 0.26;
    const fit = Math.min((s.w - 12) / (W + lift * Z), (s.h - 12) / (H * ASPECT + lift * Z));
    const cw = clamp(fit, 4, 64);
    const th = cw * lift;
    const ch = cw * ASPECT;
    const boardW = W * cw + Z * th, boardH = H * ch + Z * th;
    L = {
      cw, ch, th, W, H, Z,
      fw: cw * 2, fh: ch * 2,                       // a tile's whole footprint
      ox: (s.w - boardW) / 2 + Z * th,
      oy: (s.h - boardH) / 2 + Z * th,
      r: cw * 0.42,
      pad: Math.ceil(th * 2),
    };
    sprite = tileSprites(L, s.dpr);
  }

  function at(b) {
    return { x: L.ox + b.x * L.cw - b.z * L.th, y: L.oy + b.y * L.ch - b.z * L.th };
  }

  // ---------- level state ----------
  function snapshot() {
    return board.map((b) => (b.alive ? b.face : -1));
  }

  function save() {
    app.store.set(key + '.state', { level, f: snapshot(), h: history });
  }

  function loadLevel(n, resume = false) {
    // Drop waits from the old board (a win dialog, a stuck check) so they cannot hit the new one.
    timers.forEach(clearTimeout);
    timers = [];
    level = Math.max(1, n);
    maxLevel = Math.max(maxLevel, level);
    app.store.set(key + '.level', level);
    app.store.set(key + '.max', maxLevel);
    board = mj.generate(level, set).tiles.map((b) => ({ ...b, alive: true }));
    history = [];
    streak = 0;
    floaters.items = [];
    if (resume) restore();
    selected = -1;
    hint = null;
    fx = [];
    shuf = null;
    shake = new Map();
    won = false;
    stuckOpen = false;
    bar.set(level, maxLevel);
    layout();
    refresh();
    save();
    if (remaining.length) later(checkStuck, 300);
  }

  // Puts a saved game back, if it still fits this level's board.
  function restore() {
    const saved = app.store.get(key + '.state', null);
    if (!saved || saved.level !== level || !Array.isArray(saved.f) || saved.f.length !== board.length) return;
    if (!saved.f.some((v) => v >= 0)) return;
    const ok = (v) => Number.isInteger(v) && v >= -1 && v < mj.FACE_COUNT;
    if (!saved.f.every(ok)) return;
    saved.f.forEach((v, i) => { board[i].alive = v >= 0; if (v >= 0) board[i].face = v; });
    const valid = (e) => Array.isArray(e) && (e[0] === -1 ? Array.isArray(e[1]) && e[1].length === board.length : e.length === 4 && board[e[0]] && board[e[1]]);
    history = Array.isArray(saved.h) ? saved.h.filter(valid) : [];
  }

  function refresh() {
    remaining = board.filter((b) => b.alive);
    freeIds = new Set(mj.freeTiles(remaining).map((b) => b.id));
    showLeft(remaining.length);
    undoBtn.disabled = !history.length || won;
    shuffleBtn.disabled = won || remaining.length < 2;
    ticker.kick();
  }

  // ---------- moves ----------
  function removePair(a, b) {
    history.push([a.id, b.id, a.face, b.face]);
    a.alive = b.alive = false;
    streak++;
    if (streaks && streak >= 3) {
      const p = at(b);
      floaters.add(t('{n} in a row!', { n: streak }), clamp(p.x + L.fw / 2, 70, s.w - 70), Math.max(50, p.y), '#ffd54a', 24);
    }
    fx.push({ a: { ...at(a), face: a.face }, b: { ...at(b), face: b.face }, t: 0 });
    selected = -1;
    hint = null;
    app.sfx(streaks && streak % 5 === 0 ? 'big' : 'pop');
    app.haptic(10);
    refresh();
    save();
    if (!remaining.length) {
      won = true;
      refresh();
      app.store.del(key + '.state');
      later(celebrate, 650);
    } else {
      later(checkStuck, 450);
    }
  }

  function undo() {
    if (!history.length || won || shuf) return;
    const e = history.pop();
    streak = 0;
    fx = [];
    if (e[0] === -1) {
      for (const b of board) if (b.alive) b.face = e[1][b.id];
    } else {
      const [ia, ib, fa, fb] = e;
      board[ia].alive = board[ib].alive = true;
      board[ia].face = fa;
      board[ib].face = fb;
    }
    selected = -1;
    hint = null;
    app.sfx('move');
    refresh();
    save();
  }

  function showHint() {
    if (won || shuf) return;
    const pair = mj.findPair(remaining);
    if (!pair) { checkStuck(); return; }
    selected = -1;
    hint = { a: pair[0].id, b: pair[1].id, t: 0 };
    app.sfx('select');
    ticker.kick();
  }

  function doShuffle() {
    if (won || shuf || remaining.length < 2) return;
    const next = mj.shuffle(remaining, Math.random);
    if (!next) { app.toast(t('This position cannot be shuffled. Try Undo.'), 2400); app.sfx('bump'); return; }
    const old = snapshot();
    streak = 0;
    history.push([-1, old]);
    for (const n of next) board[n.id].face = n.face;
    shuf = { t: 0, old };
    selected = -1;
    hint = null;
    fx = [];
    app.sfx('rotate');
    refresh();
    save();
  }

  async function checkStuck() {
    if (destroyed || won || shuf || stuckOpen || !remaining.length) return;
    if (mj.anyMoves(remaining)) return;
    stuckOpen = true;
    app.sfx('bump');
    const canShuffle = mj.shuffle(remaining, Math.random) !== null;
    const v = await app.modal({
      title: t('No more moves'),
      html: `<p style="text-align:center">${canShuffle ? t('No two free tiles match any more. Shuffle the tiles that are left?') : t('Shuffling will not help here. Undo a few moves or start the level again.')}</p>`,
      buttons: canShuffle
        ? [{ label: t('Undo'), value: 'undo' }, { label: t('Shuffle'), value: 'shuffle', primary: true }]
        : [{ label: t('Restart level'), value: 'restart' }, { label: t('Undo'), value: 'undo', primary: true }],
    });
    stuckOpen = false;
    if (destroyed) return;
    if (v === 'shuffle') doShuffle();
    else if (v === 'undo') undo();
    else if (v === 'restart') loadLevel(level);
  }

  async function celebrate() {
    if (destroyed) return;
    app.sfx('win');
    maxLevel = Math.max(maxLevel, level + 1);
    app.store.set(key + '.max', maxLevel);
    const v = await app.modal({
      title: t('Level {n} done!', { n: level }),
      html: `<p style="text-align:center">${t('Well done! All {n} tiles are cleared.', { n: board.length })}</p>`,
      buttons: [{ label: t('Replay'), value: 'replay' }, { label: t('Next level'), value: 'next', primary: true }],
      dismissable: false,
    });
    if (destroyed) return;
    loadLevel(v === 'replay' ? level : level + 1);
  }

  // ---------- input ----------
  function tileAt(p) {
    for (let i = board.length - 1; i >= 0; i--) {
      const b = board[i];
      if (!b.alive) continue;
      const q = at(b);
      if (p.x >= q.x && p.x <= q.x + L.fw && p.y >= q.y && p.y <= q.y + L.fh) return b;
    }
    return null;
  }

  s.canvas.addEventListener('pointerdown', (e) => {
    if (won || shuf || !L.cw) return;
    const b = tileAt(s.point(e));
    hint = null;
    if (!b) { selected = -1; ticker.kick(); return; }
    if (!freeIds.has(b.id)) {
      shake.set(b.id, 0);
      app.sfx('bump');
      app.haptic(15);
      app.toast(t('This tile is blocked'), 1100);
    } else if (selected < 0) {
      selected = b.id;
      app.sfx('select');
      app.haptic(6);
    } else if (selected === b.id) {
      selected = -1;
      app.sfx('tap');
    } else if (mj.matchable(board[selected], b)) {
      removePair(board[selected], b);
    } else {
      selected = -1;
      streak = 0;
      app.sfx('bump');
      app.haptic(20);
    }
    ticker.kick();
  });

  // ---------- drawing ----------
  function drawTile(ctx, b, x, y, face) {
    const { fw, fh, th, pad, r } = L;
    ctx.drawImage(sprite(face), x - pad, y - pad, fw + pad * 2, fh + pad * 2);
    if (shuf) return;
    if (!freeIds.has(b.id)) {
      rrect(ctx, x, y, fw, fh, r);
      ctx.fillStyle = 'rgba(20,28,42,0.3)';
      ctx.fill();
    }
    const ring = (color, fill, alpha = 1) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      rrect(ctx, x, y, fw - th, fh - th, r);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = Math.max(3, L.cw * 0.16);
      ctx.strokeStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 12 * s.dpr;
      ctx.stroke();
      ctx.restore();
    };
    if (b.id === selected) ring('#ffb300', 'rgba(255,200,40,0.4)');
    if (hint && (b.id === hint.a || b.id === hint.b)) {
      ring('#2fd18b', 'rgba(47,209,139,0.38)', 0.55 + 0.45 * Math.sin(hint.t * 9));
    }
  }

  function draw() {
    s.begin();
    if (!board.length || !L.cw) return;
    const { ctx } = s;
    for (const b of board) {
      if (!b.alive) continue;
      const p = at(b);
      let x = p.x, face = b.face, sx = 1;
      const sh = shake.get(b.id);
      if (sh !== undefined) x += Math.sin(sh * 55) * L.cw * 0.14 * (1 - sh / T_SHAKE);
      if (shuf) {
        const k = clamp((shuf.t / T_SHUFFLE - (b.x / L.W) * 0.3) / 0.7, 0, 1);
        sx = Math.max(0.03, Math.abs(Math.cos(Math.PI * k)));
        if (k < 0.5) face = shuf.old[b.id];
      }
      if (sx === 1) {
        drawTile(ctx, b, x, p.y, face);
      } else {
        const mid = x + L.fw / 2;
        ctx.save();
        ctx.translate(mid, 0);
        ctx.scale(sx, 1);
        ctx.translate(-mid, 0);
        drawTile(ctx, b, x, p.y, face);
        ctx.restore();
      }
    }
    for (const f of fx) drawFx(ctx, f);
    floaters.draw(ctx);
  }

  // The two matched tiles drift together, grow, fade and throw a few sparks.
  function drawFx(ctx, f) {
    const k = clamp(f.t / T_FX, 0, 1);
    const mx = (f.a.x + f.b.x) / 2, my = (f.a.y + f.b.y) / 2;
    const m = ease.out(k) * 0.55;
    for (const e of [f.a, f.b]) {
      const x = lerp(e.x, mx, m), y = lerp(e.y, my, m);
      const sc = 1 + 0.35 * k;
      const cx = x + L.fw / 2, cy = y + L.fh / 2;
      ctx.save();
      ctx.globalAlpha = 1 - k * k;
      ctx.translate(cx, cy);
      ctx.scale(sc, sc);
      ctx.translate(-cx, -cy);
      ctx.drawImage(sprite(e.face), x - L.pad, y - L.pad, L.fw + L.pad * 2, L.fh + L.pad * 2);
      ctx.restore();
      ctx.save();
      ctx.fillStyle = '#ffd54a';
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2 + 0.4;
        const d = ease.out(k) * L.cw * 2.2;
        ctx.globalAlpha = (1 - k) * 0.9;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(ang) * d, cy + Math.sin(ang) * d, Math.max(0.5, (1 - k) * L.cw * 0.28), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // ---------- animation ----------
  const ticker = loop((dt) => {
    if (destroyed) return false;
    let busy = false;
    if (fx.length) {
      for (const f of fx) f.t += dt;
      fx = fx.filter((f) => f.t < T_FX);
      busy = fx.length > 0;
    }
    if (floaters.update(dt)) busy = true;
    if (hint) {
      hint.t += dt;
      busy = true;
      if (hint.t > T_HINT) hint = null;
    }
    if (shuf) {
      shuf.t += dt;
      busy = true;
      if (shuf.t >= T_SHUFFLE) { shuf = null; later(checkStuck, 100); }
    }
    for (const [id, v] of shake) {
      if (v + dt >= T_SHAKE) shake.delete(id);
      else { shake.set(id, v + dt); busy = true; }
    }
    draw();
    return busy;
  });

  loadLevel(level, true);

  return {
    destroy() {
      destroyed = true;
      timers.forEach(clearTimeout);
      ticker.stop();
      s.destroy();
    },
  };
}
