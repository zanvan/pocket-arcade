// Mahjong "Threes": take uncovered tiles into the tray; three of a kind disappear.
import * as m3 from '../logic/mahjong-threes.js';
import { FACE_COUNT } from '../logic/mahjong.js';
import { t } from '../core/i18n.js';
import { el, surface, loop, rrect, ease, clamp, lerp, levelBar, ICONS } from '../core/ui.js';
import { ASPECT, SHUFFLE_ICON, tileSprites, tileCounter } from '../core/mahjongtiles.js';

const T_FLY = 0.24, T_POP = 0.3, T_HINT = 2.8, T_SHAKE = 0.3, T_MIX = 0.5;

export function mountThrees(root, app) {
  const { store } = app;
  let level = store.get('mj3.level', 1);
  let maxLevel = Math.max(level, store.get('mj3.max', 1));
  let tiles = [];                // the whole level: { id, x, y, z, face, alive }
  let tray = [];                 // faces, same kinds side by side
  let past = [];                 // before each move: { taken: id, tray } or { faces }
  let open = new Set();          // ids that can be taken
  let slots = [];                // what the tray shows: { face, x, pop, wait } (x moves to its slot)
  let fly = [];                  // tiles on their way to the tray: { face, from, slot, t }
  let shake = new Map();
  let hint = null;               // { id, t }
  let mixT = -1;
  let over = false;
  let destroyed = false;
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

  let L = null, sprite = null, small = null;
  const s = surface(stage, () => { measure(); draw(); });

  const later = (fn, ms) => { timers.push(setTimeout(() => { if (!destroyed) fn(); }, ms)); };
  const left = () => tiles.filter((b) => b.alive);

  // ---------- geometry ----------
  function measure() {
    if (!tiles.length) return;
    let W = 2, H = 2, Z = 0;
    for (const b of tiles) { W = Math.max(W, b.x + 2); H = Math.max(H, b.y + 2); Z = Math.max(Z, b.z); }
    const lift = 0.26;
    const slot = Math.min((s.w - 20) / m3.TRAY, 64);            // the tray takes the bottom
    const trayH = slot * ASPECT + 16;
    const room = s.h - trayH - 14;
    const cw = clamp(Math.min((s.w - 12) / (W + lift * Z), (room - 8) / (H * ASPECT + lift * Z)), 4, 36);
    const th = cw * lift, ch = cw * ASPECT;
    L = {
      cw, ch, th, fw: cw * 2, fh: ch * 2, r: cw * 0.42, pad: Math.ceil(th * 2),
      ox: (s.w - (W * cw + Z * th)) / 2 + Z * th, oy: (room - (H * ch + Z * th)) / 2 + Z * th + 4,
      slot, tx: (s.w - slot * m3.TRAY) / 2, ty: s.h - trayH - 6, trayH,
    };
    sprite = tileSprites(L, s.dpr);
    const fw = slot - 5;
    L.small = { fw, fh: fw * ASPECT, th: fw * 0.1, r: fw * 0.18, pad: Math.ceil(fw * 0.2) };
    small = tileSprites(L.small, s.dpr);
    slots.forEach((q, i) => { q.x = i; });
  }
  const at = (b) => ({ x: L.ox + b.x * L.cw - b.z * L.th, y: L.oy + b.y * L.ch - b.z * L.th });
  const slotAt = (i) => ({ x: L.tx + i * L.slot + 2.5, y: L.ty + 8 });

  // ---------- state ----------
  function save() {
    store.set('mj3.state', { level, f: tiles.map((b) => (b.alive ? b.face : -1)), tray, past });
  }

  function load(n, resume = false) {
    timers.forEach(clearTimeout);
    timers = [];
    level = Math.max(1, n);
    maxLevel = Math.max(maxLevel, level);
    store.set('mj3.level', level);
    store.set('mj3.max', maxLevel);
    tiles = m3.generate(level).tiles.map((b) => ({ ...b, alive: true }));
    tray = []; past = [];
    if (resume) restore();
    slots = tray.map((face, x) => ({ face, x, pop: -1, wait: false }));
    fly = []; shake = new Map(); hint = null; mixT = -1; over = false;
    bar.set(level, maxLevel);
    measure();
    refresh();
    save();
    if (tray.length >= m3.TRAY) lose();
  }

  // Puts a saved board back, if it fits this level: every kind on the board and in the tray
  // together must still come in threes.
  function restore() {
    const j = store.get('mj3.state', null);
    const face = (v) => Number.isInteger(v) && v >= 0 && v < FACE_COUNT;
    if (!j || j.level !== level || !Array.isArray(j.f) || j.f.length !== tiles.length || !Array.isArray(j.tray) || j.tray.length > m3.TRAY) return;
    if (!j.f.every((v) => v === -1 || face(v)) || !j.tray.every(face) || !j.f.some((v) => v >= 0)) return;
    const n = new Map();
    for (const v of [...j.f, ...j.tray]) if (v >= 0) n.set(v, (n.get(v) || 0) + 1);
    if ([...n.values()].some((k) => k % 3)) return;
    j.f.forEach((v, i) => { tiles[i].alive = v >= 0; if (v >= 0) tiles[i].face = v; });
    tray = j.tray;
    past = Array.isArray(j.past) ? j.past.filter((e) => e && Array.isArray(e.tray) && (Array.isArray(e.faces) ? e.faces.length === tiles.length : tiles[e.taken] && face(e.face))) : [];
  }

  function refresh() {
    const rest = left();
    open = new Set(m3.openTiles(rest).map((b) => b.id));
    showLeft(rest.length);
    undoBtn.disabled = !past.length || over;
    mixBtn.disabled = over || rest.length < 3;
    ticker.kick();
  }

  function take(b) {
    past.push({ taken: b.id, face: b.face, tray });
    b.alive = false;
    const res = m3.put(tray, b.face);
    // The picture of the tray changes when the tile lands; the rules are already up to date.
    const i = slots.reduce((k, q, n) => (q.face === b.face && q.pop < 0 ? n + 1 : k), -1);
    const q = { face: b.face, x: 0, pop: -1, wait: true };
    slots.splice(i < 0 ? slots.length : i, 0, q);
    q.x = slots.indexOf(q);
    fly.push({ face: b.face, from: at(b), slot: q, t: 0, clears: res.cleared });
    tray = res.tray;
    hint = null;
    app.sfx('select');
    app.haptic(6);
    const rest = left();
    if (!rest.length) {
      over = true;
      refresh();
      store.del('mj3.state');
      later(celebrate, 900);
      return;
    }
    if (tray.length >= m3.TRAY) later(lose, 500);
    refresh();
    save();
  }

  function settleTray() {
    slots = tray.map((face, x) => ({ face, x, pop: -1, wait: false }));
    fly = [];
  }

  function undo() {
    if (!past.length || over) return;
    const e = past.pop();
    if (e.faces) e.faces.forEach((f, i) => { if (f >= 0) tiles[i].face = f; });
    else { tiles[e.taken].alive = true; tiles[e.taken].face = e.face; }
    tray = e.tray;
    settleTray();
    hint = null;
    app.sfx('move');
    refresh();
    save();
  }

  function doShuffle() {
    if (over) return;
    const next = m3.shuffle(left(), tray);
    if (!next) { app.toast(t('The tray is too full to shuffle. Try Undo.'), 2400); app.sfx('bump'); return; }
    past.push({ faces: tiles.map((b) => (b.alive ? b.face : -1)), tray });
    for (const n of next) tiles[n.id].face = n.face;
    settleTray();
    hint = null;
    mixT = 0;
    app.sfx('rotate');
    refresh();
    save();
  }

  function showHint() {
    if (over) return;
    const way = m3.solve(left(), tray);
    if (!way) { app.toast(t('This way leads to a full tray. Try Undo or Shuffle.'), 2600); app.sfx('bump'); return; }
    hint = { id: way[0], t: 0 };
    app.sfx('select');
    ticker.kick();
  }

  async function lose() {
    if (over || destroyed || tray.length < m3.TRAY) return;
    app.sfx('lose');
    app.haptic(40);
    const v = await app.modal({
      title: t('The tray is full'),
      html: `<p style="text-align:center">${t('Go back one step and try another tile, or start the level again.')}</p>`,
      buttons: [{ label: t('Restart level'), value: 'restart' }, { label: t('Undo'), value: 'undo', primary: true }],
      dismissable: false,
    });
    if (destroyed) return;
    if (v === 'restart') load(level);
    else if (v === 'undo') undo();
  }

  async function celebrate() {
    app.sfx('win');
    maxLevel = Math.max(maxLevel, level + 1);
    store.set('mj3.max', maxLevel);
    const v = await app.modal({
      title: t('Level {n} done!', { n: level }),
      html: `<p style="text-align:center">${t('Well done! All {n} tiles are cleared.', { n: tiles.length })}</p>`,
      buttons: [{ label: t('Replay'), value: 'replay' }, { label: t('Next level'), value: 'next', primary: true }],
      dismissable: false,
    });
    if (!destroyed) load(v === 'replay' ? level : level + 1);
  }

  // ---------- input ----------
  s.canvas.addEventListener('pointerdown', (e) => {
    if (over || !L || mixT >= 0 || tray.length >= m3.TRAY) return;
    const p = s.point(e);
    for (let i = tiles.length - 1; i >= 0; i--) {
      const b = tiles[i];
      if (!b.alive) continue;
      const q = at(b);
      if (p.x < q.x || p.x > q.x + L.fw || p.y < q.y || p.y > q.y + L.fh) continue;
      if (open.has(b.id)) take(b);
      else {
        shake.set(b.id, 0);
        app.sfx('bump');
        app.haptic(15);
        app.toast(t('This tile is covered'), 1100);
        ticker.kick();
      }
      return;
    }
  });

  // ---------- drawing ----------
  function draw() {
    s.begin();
    if (!L || !tiles.length) return;
    const { ctx } = s;
    for (const b of tiles) {
      if (!b.alive) continue;
      const p = at(b);
      const sh = shake.get(b.id);
      if (sh !== undefined) p.x += Math.sin(sh * 55) * L.cw * 0.14 * (1 - sh / T_SHAKE);
      ctx.save();
      if (mixT >= 0) {
        const k = Math.abs(Math.cos(Math.PI * clamp(mixT / T_MIX, 0, 1)));
        ctx.translate(p.x + L.fw / 2, 0); ctx.scale(Math.max(0.04, k), 1); ctx.translate(-p.x - L.fw / 2, 0);
      }
      ctx.drawImage(sprite(b.face), p.x - L.pad, p.y - L.pad, L.fw + L.pad * 2, L.fh + L.pad * 2);
      if (!open.has(b.id)) {
        rrect(ctx, p.x, p.y, L.fw, L.fh, L.r);
        ctx.fillStyle = 'rgba(20,28,42,0.42)';
        ctx.fill();
      } else if (hint?.id === b.id) {
        ctx.globalAlpha = 0.6 + 0.4 * Math.sin(hint.t * 9);
        rrect(ctx, p.x, p.y, L.fw - L.th, L.fh - L.th, L.r);
        ctx.fillStyle = 'rgba(47,209,139,0.38)';
        ctx.fill();
        ctx.lineWidth = Math.max(3, L.cw * 0.16);
        ctx.strokeStyle = '#2fd18b';
        ctx.stroke();
      }
      ctx.restore();
    }
    // the tray
    const full = tray.length >= m3.TRAY - 1;
    rrect(ctx, L.tx - 6, L.ty, L.slot * m3.TRAY + 12, L.trayH, 14);
    ctx.fillStyle = '#3a2a1e';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = full ? '#ff5d6c' : '#8a6544';
    ctx.stroke();
    const S = L.small;
    for (let i = 0; i < m3.TRAY; i++) {
      const q = slotAt(i);
      rrect(ctx, q.x, q.y, S.fw, S.fh, S.r);
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      ctx.fill();
    }
    for (const q of slots) {
      if (q.wait) continue;
      const p = slotAt(q.x);
      const k = q.pop < 0 ? 0 : clamp(q.pop / T_POP, 0, 1);
      ctx.save();
      ctx.globalAlpha = 1 - k;
      const sc = 1 + 0.3 * Math.sin(k * Math.PI) - 0.4 * k;
      ctx.translate(p.x + S.fw / 2, p.y + S.fh / 2); ctx.scale(sc, sc);
      ctx.drawImage(small(q.face), -S.fw / 2 - S.pad, -S.fh / 2 - S.pad, S.fw + S.pad * 2, S.fh + S.pad * 2);
      ctx.restore();
    }
    for (const f of fly) {
      const k = ease.inOut(clamp(f.t / T_FLY, 0, 1));
      const to = slotAt(slots.indexOf(f.slot));
      const w = lerp(L.fw, S.fw, k), h = lerp(L.fh, S.fh, k);
      const pad = L.pad * (w / L.fw);
      ctx.drawImage(sprite(f.face), lerp(f.from.x, to.x, k) - pad, lerp(f.from.y, to.y, k) - pad, w + pad * 2, h + pad * 2);
    }
  }

  const ticker = loop((dt) => {
    if (destroyed) return false;
    let busy = false;
    for (const f of fly) f.t += dt;
    for (const f of fly.filter((x) => x.t >= T_FLY)) {
      f.slot.wait = false;
      if (f.clears) {
        for (const q of slots) if (q.face === f.face && q.pop < 0 && !q.wait) q.pop = 0;
        app.sfx('clear');
        app.haptic(18);
      } else app.sfx('place');
    }
    fly = fly.filter((x) => x.t < T_FLY);
    for (const q of slots) if (q.pop >= 0) q.pop += dt;
    slots = slots.filter((q) => q.pop < T_POP);
    slots.forEach((q, i) => {
      if (q.x === i) return;
      const d = i - q.x;
      q.x = Math.abs(d) < 0.02 ? i : q.x + d * Math.min(1, dt * 16);
      busy = true;
    });
    if (fly.length || slots.some((q) => q.pop >= 0)) busy = true;
    if (hint) { hint.t += dt; busy = true; if (hint.t > T_HINT) hint = null; }
    if (mixT >= 0) { mixT += dt; busy = true; if (mixT > T_MIX) mixT = -1; }
    for (const [id, v] of shake) {
      if (v + dt >= T_SHAKE) shake.delete(id); else shake.set(id, v + dt);
      busy = true;
    }
    draw();
    return busy;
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
