// Mahjong "Connect": the tiles lie flat; join two of a kind with a line of at most two turns.
import * as mc from '../logic/mahjong-connect.js';
import { FACE_COUNT, facesMatch, groupOf } from '../logic/mahjong.js';
import { t } from '../core/i18n.js';
import { el, surface, loop, rrect, clamp, levelBar, ICONS } from '../core/ui.js';
import { ASPECT, SHUFFLE_ICON, tileSprites, tileCounter } from '../core/mahjongtiles.js';

const T_FX = 0.5, T_HINT = 2.8, T_SHAKE = 0.3, T_MIX = 0.5;

export function mountConnect(root, app) {
  const { store } = app;
  let level = store.get('mjc.level', 1);
  let maxLevel = Math.max(level, store.get('mjc.max', 1));
  let W = 4, H = 5;
  let cells = [];                // a face, or null where the board is empty
  let past = [];                 // [a, b, faceA, faceB], or [-1, cells] for a shuffle
  let sel = -1;
  let fx = [];                   // { a, b, fa, fb, path, t }
  let hint = null;               // { a, b, path, t }
  let shake = null;              // { ids, t }
  let mixT = -1;
  let won = false, asking = false, destroyed = false;
  let total = 0;
  let timers = [];

  const bar = levelBar(root, {
    onPrev: () => { if (level > 1) load(level - 1); },
    onNext: () => { if (level < maxLevel) load(level + 1); },
  });
  const showLeft = tileCounter(bar.bar);
  const stage = el('div', 'stage');
  root.append(stage);
  app.action(ICONS.hint, t('Hint'), showHint);
  const mixBtn = app.action(SHUFFLE_ICON, t('Shuffle'), doShuffle);
  const undoBtn = app.action(ICONS.undo, t('Undo'), undo);
  app.action(ICONS.restart, t('Restart level'), () => load(level));

  let L = null, sprite = null;
  const s = surface(stage, () => { measure(); draw(); });
  const later = (fn, ms) => { timers.push(setTimeout(() => { if (!destroyed) fn(); }, ms)); };
  const count = () => cells.filter((f) => f != null).length;

  // The margin around the board leaves room for lines that run outside it.
  function measure() {
    if (!cells.length) return;
    const fw = clamp(Math.min(s.w / (W + 0.8), s.h / ((H + 0.7) * ASPECT)), 8, 76);
    const fh = fw * ASPECT;
    L = { fw, fh, th: fw * 0.09, r: fw * 0.17, pad: Math.ceil(fw * 0.16), ox: (s.w - fw * W) / 2, oy: (s.h - fh * H) / 2 };
    sprite = tileSprites(L, s.dpr);
  }
  const at = (i) => ({ x: L.ox + (i % W) * L.fw, y: L.oy + Math.floor(i / W) * L.fh });

  // ---------- state ----------
  const save = () => store.set('mjc.state', { level, cells, past });

  function load(n, resume = false) {
    timers.forEach(clearTimeout);
    timers = [];
    level = Math.max(1, n);
    maxLevel = Math.max(maxLevel, level);
    store.set('mjc.level', level);
    store.set('mjc.max', maxLevel);
    ({ W, H, cells } = mc.generate(level));
    total = count();
    past = [];
    if (resume) restore();
    sel = -1; fx = []; hint = null; shake = null; mixT = -1; won = false; asking = false;
    bar.set(level, maxLevel);
    measure();
    refresh();
    save();
    later(checkStuck, 300);
  }

  function restore() {
    const j = store.get('mjc.state', null);
    const board = (a) => Array.isArray(a) && a.length === cells.length && a.every((f) => f === null || (Number.isInteger(f) && f >= 0 && f < FACE_COUNT));
    if (!j || j.level !== level || !board(j.cells) || !j.cells.some((f) => f !== null)) return;
    const n = new Map();
    for (const f of j.cells) if (f !== null) n.set(groupOf(f), (n.get(groupOf(f)) || 0) + 1);
    if ([...n.values()].some((k) => k % 2)) return;
    cells = j.cells;
    past = Array.isArray(j.past) ? j.past.filter((e) => Array.isArray(e) && (e[0] === -1 ? board(e[1]) : e.length === 4)) : [];
  }

  function refresh() {
    showLeft(count());
    undoBtn.disabled = !past.length || won;
    mixBtn.disabled = won || count() < 2;
    ticker.kick();
  }

  function remove(a, b, path) {
    past.push([a, b, cells[a], cells[b]]);
    fx.push({ a, b, fa: cells[a], fb: cells[b], path, t: 0 });
    cells[a] = cells[b] = null;
    sel = -1;
    hint = null;
    app.sfx('pop');
    app.haptic(10);
    if (!count()) {
      won = true;
      refresh();
      store.del('mjc.state');
      later(celebrate, 750);
      return;
    }
    refresh();
    save();
    later(checkStuck, 550);
  }

  function undo() {
    if (!past.length || won) return;
    const e = past.pop();
    if (e[0] === -1) cells = e[1].slice();
    else { cells[e[0]] = e[2]; cells[e[1]] = e[3]; }
    sel = -1; hint = null; fx = [];
    app.sfx('move');
    refresh();
    save();
  }

  function doShuffle() {
    if (won || count() < 2) return;
    const next = mc.shuffle(cells, W);
    if (!next) { app.toast(t('This position cannot be shuffled. Try Undo.'), 2400); app.sfx('bump'); return; }
    past.push([-1, cells.slice()]);
    cells = next;
    sel = -1; hint = null; fx = [];
    mixT = 0;
    app.sfx('rotate');
    refresh();
    save();
  }

  function showHint() {
    if (won) return;
    const pair = mc.findPair(cells, W);
    if (!pair) { checkStuck(); return; }
    sel = -1;
    hint = { a: pair[0], b: pair[1], path: mc.link(cells, W, pair[0], pair[1]), t: 0 };
    app.sfx('select');
    ticker.kick();
  }

  async function checkStuck() {
    if (destroyed || won || asking || !count() || mc.findPair(cells, W)) return;
    asking = true;
    app.sfx('bump');
    const v = await app.modal({
      title: t('No more moves'),
      html: `<p style="text-align:center">${t('No two tiles can be joined now. Shuffle the tiles that are left?')}</p>`,
      buttons: [{ label: t('Undo'), value: 'undo' }, { label: t('Shuffle'), value: 'shuffle', primary: true }],
    });
    asking = false;
    if (destroyed) return;
    if (v === 'shuffle') doShuffle();
    else if (v === 'undo') undo();
  }

  async function celebrate() {
    app.sfx('win');
    maxLevel = Math.max(maxLevel, level + 1);
    store.set('mjc.max', maxLevel);
    const v = await app.modal({
      title: t('Level {n} done!', { n: level }),
      html: `<p style="text-align:center">${t('Well done! All {n} tiles are cleared.', { n: total })}</p>`,
      buttons: [{ label: t('Replay'), value: 'replay' }, { label: t('Next level'), value: 'next', primary: true }],
      dismissable: false,
    });
    if (!destroyed) load(v === 'replay' ? level : level + 1);
  }

  // ---------- input ----------
  s.canvas.addEventListener('pointerdown', (e) => {
    if (won || !L || mixT >= 0) return;
    const p = s.point(e);
    const x = Math.floor((p.x - L.ox) / L.fw), y = Math.floor((p.y - L.oy) / L.fh);
    const i = x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x;
    hint = null;
    if (i < 0 || cells[i] == null) { sel = -1; ticker.kick(); return; }
    if (sel < 0 || sel === i || !facesMatch(cells[sel], cells[i])) {
      sel = sel === i ? -1 : i;                    // another picture: start again from this tile
      app.sfx('select');
      app.haptic(6);
    } else {
      const path = mc.link(cells, W, sel, i);
      if (path) { remove(sel, i, path); return; }
      shake = { ids: [sel, i], t: 0 };
      sel = i;
      app.sfx('bump');
      app.haptic(20);
      app.toast(t('No clear line between these two'), 1300);
    }
    ticker.kick();
  });

  // ---------- drawing ----------
  function drawPath(path, color, alpha) {
    const { ctx } = s;
    // Outside the board the line stays close to the edge, so it is never cut off.
    const px = (x) => (x < 0 ? L.ox - L.fw * 0.2 : x >= W ? L.ox + W * L.fw + L.fw * 0.14 : L.ox + (x + 0.46) * L.fw);
    const py = (y) => (y < 0 ? L.oy - L.fh * 0.15 : y >= H ? L.oy + H * L.fh + L.fh * 0.12 : L.oy + (y + 0.46) * L.fh);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const [w, c] of [[0.17, 'rgba(0,0,0,0.55)'], [0.1, color]]) {
      ctx.lineWidth = Math.max(3, L.fw * w);
      ctx.strokeStyle = c;
      ctx.beginPath();
      path.forEach(([x, y], k) => (k ? ctx.lineTo(px(x), py(y)) : ctx.moveTo(px(x), py(y))));
      ctx.stroke();
    }
    ctx.restore();
  }

  function draw() {
    s.begin();
    if (!L || !cells.length) return;
    const { ctx } = s;
    const put = (face, x, y) => ctx.drawImage(sprite(face), x - L.pad, y - L.pad, L.fw + L.pad * 2, L.fh + L.pad * 2);
    const ring = (x, y, color, fill, a = 1) => {
      ctx.save();
      ctx.globalAlpha = a;
      rrect(ctx, x + 1, y + 1, L.fw - L.th - 2, L.fh - L.th - 2, L.r);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = Math.max(3, L.fw * 0.08);
      ctx.strokeStyle = color;
      ctx.stroke();
      ctx.restore();
    };
    cells.forEach((face, i) => {
      if (face == null) return;
      const p = at(i);
      if (shake?.ids.includes(i)) p.x += Math.sin(shake.t * 55) * L.fw * 0.07 * (1 - shake.t / T_SHAKE);
      ctx.save();
      if (mixT >= 0) {
        const k = Math.max(0.04, Math.abs(Math.cos(Math.PI * clamp(mixT / T_MIX, 0, 1))));
        ctx.translate(p.x + L.fw / 2, 0); ctx.scale(k, 1); ctx.translate(-p.x - L.fw / 2, 0);
      }
      put(face, p.x, p.y);
      ctx.restore();
      if (i === sel) ring(p.x, p.y, '#ffb300', 'rgba(255,200,40,0.4)');
      if (hint && (i === hint.a || i === hint.b)) ring(p.x, p.y, '#2fd18b', 'rgba(47,209,139,0.38)', 0.6 + 0.4 * Math.sin(hint.t * 9));
    });
    if (hint) drawPath(hint.path, '#2fd18b', 0.55 + 0.3 * Math.sin(hint.t * 9));
    for (const f of fx) {
      const k = clamp(f.t / T_FX, 0, 1);
      ctx.save();
      ctx.globalAlpha = 1 - k * k;
      for (const [i, face] of [[f.a, f.fa], [f.b, f.fb]]) { const p = at(i); put(face, p.x, p.y); }
      ctx.restore();
      drawPath(f.path, '#ffd54a', 1 - k * k);
    }
  }

  const ticker = loop((dt) => {
    if (destroyed) return false;
    for (const f of fx) f.t += dt;
    fx = fx.filter((f) => f.t < T_FX);
    if (hint && (hint.t += dt) > T_HINT) hint = null;
    if (shake && (shake.t += dt) > T_SHAKE) shake = null;
    if (mixT >= 0 && (mixT += dt) > T_MIX) mixT = -1;
    draw();
    return fx.length > 0 || !!hint || !!shake || mixT >= 0;
  });

  load(level, true);

  return {
    destroy() {
      destroyed = true;
      timers.forEach(clearTimeout);
      ticker.stop();
      s.destroy();
    },
  };
}
