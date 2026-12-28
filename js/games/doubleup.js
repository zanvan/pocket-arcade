import * as g2 from '../logic/doubleup.js';
import { t, addHebrew } from '../core/i18n.js';
import he from '../i18n/he/doubleup.js';
import { el, surface, loop, rrect, fmt, ease, clamp, lerp, Floaters, ICONS } from '../core/ui.js';

addHebrew(he);

const T_SLIDE = 0.11, T_POP = 0.16;
const UNDO = 100;

// A cool-to-warm climb of our own, so a bigger number always looks hotter.
const COLORS = {
  2: ['#dfe6f5', '#27304a'], 4: ['#bcd0f7', '#27304a'], 8: ['#7fb2f5', '#10203c'], 16: ['#4b8df0', '#fff'],
  32: ['#2fb8a6', '#fff'], 64: ['#3fae55', '#fff'], 128: ['#f0c237', '#3a2a00'], 256: ['#f39c2b', '#fff'],
  512: ['#ee6c2f', '#fff'], 1024: ['#e0413f', '#fff'], 2048: ['#b13ad6', '#fff'],
};
const colorsFor = (v) => COLORS[v] || ['#6a2bd0', '#fff'];

export default {
  id: 'doubleup',
  added: '2026-12-27',
  get title() { return t('Double Up'); },
  icon: `<svg viewBox="0 0 64 64"><rect x="6" y="6" width="52" height="52" rx="14" fill="#232a44"/>
    <rect x="9" y="27" width="22" height="22" rx="6" fill="#7fb2f5"/><rect x="18" y="22" width="22" height="22" rx="6" fill="#4b8df0" stroke="#232a44" stroke-width="2"/>
    <rect x="29" y="13" width="26" height="26" rx="7" fill="#f39c2b" stroke="#232a44" stroke-width="2"/>
    <text x="42" y="32" font-family="system-ui,sans-serif" font-weight="800" font-size="16" text-anchor="middle" fill="#fff">×2</text></svg>`,
  info: (store) => { const b = store.get('doubleup.best4', 0); return b ? t('Best {n}', { n: fmt(b) }) : t('Reach 2048'); },
  get help() {
    return t('<ul><li><b>Swipe</b> up, down, left or right. All the tiles slide that way.</li><li>Two tiles with the same number join into one: 2 and 2 make 4, 4 and 4 make 8.</li><li>Reach <b>2048</b> to win. You can keep going after that.</li><li>The game ends when the board is full and nothing can join. <b>Undo</b> takes back moves.</li><li>The <b>5×5</b> board has more room and is easier.</li></ul>');
  },

  mount(root, app) {
    const { store } = app;
    let size = g2.SIZES.includes(store.get('doubleup.size', 4)) ? store.get('doubleup.size', 4) : 4;
    let board, score, best, past, reached, over;
    let lastId = 0;
    const newId = () => ++lastId;
    let anim = null;             // { t, moves, merged, born }
    let queue = null;            // a swipe made while the tiles still move
    let endTimer = 0;
    let destroyed = false;
    const floaters = new Floaters();

    const mode = el('div', 'wg-mode');
    const seg = el('div', 'seg');
    for (const n of g2.SIZES) {
      const b = el('button');
      b.dataset.n = n;
      b.textContent = `${n}×${n}`;
      b.addEventListener('click', () => { if (n === size) return; app.sfx('tap'); size = n; store.set('doubleup.size', n); open(); });
      seg.append(b);
    }
    mode.append(seg);
    const hud = el('div', 'hud');
    hud.innerHTML = `<div class="chip wide"><span class="k">${t('Score')}</span><span class="v" data-s></span></div><div class="chip wide"><span class="k">${t('Best')}</span><span class="v" data-b></span></div>`;
    const stage = el('div', 'stage');
    root.append(mode, hud, stage);
    const undoBtn = app.action(ICONS.undo, t('Undo'), undo);
    app.action(ICONS.restart, t('New game'), askNew);

    let L = null;
    const s = surface(stage, () => { measure(); draw(); });
    function measure() {
      const side = Math.max(60, Math.min(s.w - 24, s.h - 24, 560));
      const gap = side * (size === 4 ? 0.024 : 0.02);
      L = { side, gap, cell: (side - gap * (size + 1)) / size, x: (s.w - side) / 2, y: (s.h - side) / 2 };
    }
    const at = (i) => ({ x: L.x + L.gap + (i % size) * (L.cell + L.gap), y: L.y + L.gap + Math.floor(i / size) * (L.cell + L.gap) });

    // ---------- state (each board size keeps its own game) ----------
    const values = () => board.map((x) => (x ? x.v : 0));
    const save = () => store.set('doubleup.save' + size, { board: values(), score, reached, past });

    function open() {
      clearTimeout(endTimer);
      best = store.get('doubleup.best' + size, 0);
      anim = null; queue = null; over = false;
      floaters.items = [];
      const j = store.get('doubleup.save' + size, null);
      const b = j && g2.parse(j.board, size, newId);
      if (b && Number.isInteger(j.score)) {
        board = b; score = j.score; reached = !!j.reached;
        past = Array.isArray(j.past) ? j.past.filter((p) => Array.isArray(p) && Number.isInteger(p[1]) && g2.parse(p[0], size, newId)) : [];
        over = !g2.canMove(board, size);
        if (over) endTimer = setTimeout(end, 500);
      } else fresh();
      measure();
      refresh();
    }

    function fresh() {
      clearTimeout(endTimer);
      board = Array(size * size).fill(null);
      score = 0; past = []; reached = false; over = false; queue = null;
      anim = { t: T_SLIDE, moves: [], merged: [], born: [g2.spawn(board, newId), g2.spawn(board, newId)] };
      save();
      refresh();
    }

    function refresh() {
      hud.querySelector('[data-s]').textContent = fmt(score);
      hud.querySelector('[data-b]').textContent = fmt(Math.max(best, score));
      [...seg.children].forEach((b) => b.classList.toggle('on', +b.dataset.n === size));
      undoBtn.disabled = !past.length;
      ticker.kick();
    }

    function move(dir) {
      if (over || document.querySelector('.modal-backdrop')) return;
      if (anim) { queue = dir; return; }
      const res = g2.slide(board, size, dir, newId);
      if (!res) { app.haptic(8); return; }
      past.push([values(), score]);
      if (past.length > UNDO) past.shift();
      board = res.board;
      score += res.gained;
      if (score > best) { best = score; store.set('doubleup.best' + size, best); }
      anim = { t: 0, moves: res.moves, merged: res.merged, born: [g2.spawn(board, newId)], gained: res.gained };
      app.sfx('move');
      const win = !reached && g2.biggest(board) >= g2.GOAL;
      if (win) reached = true;
      over = !g2.canMove(board, size);
      save();
      if (win) endTimer = setTimeout(celebrate, 650);
      else if (over) endTimer = setTimeout(end, 900);
      refresh();
    }

    function undo() {
      if (!past.length) return;
      clearTimeout(endTimer);
      const [b, sc] = past.pop();
      board = g2.parse(b, size, newId);
      score = sc;
      reached = g2.biggest(board) >= g2.GOAL;
      over = false; anim = null; queue = null;
      app.sfx('move');
      save();
      refresh();
    }

    async function askNew() {
      if (score > 0 && !over) {
        const v = await app.modal({
          title: t('New game?'), html: `<p style="text-align:center">${t('Your current board will be lost.')}</p>`,
          buttons: [{ label: t('Cancel'), value: false }, { label: t('New game'), value: true, primary: true }],
        });
        if (!v || destroyed) return;
      }
      fresh();
    }

    async function celebrate() {
      if (destroyed) return;
      app.sfx('win');
      app.haptic(40);
      const v = await app.modal({
        title: t('You made 2048!'),
        html: `<div class="big">${fmt(score)}</div><p style="text-align:center">${t('Keep going and see how far you can get.')}</p>`,
        buttons: [{ label: t('New game'), value: 'new' }, { label: t('Keep going'), value: 'go', primary: true }],
      });
      if (destroyed) return;
      if (v === 'new') fresh();
      else if (over) end();
    }

    async function end() {
      if (destroyed || !over) return;
      app.sfx('lose');
      const v = await app.modal({
        title: t('No more moves'),
        html: `<div class="big">${fmt(score)}</div><p style="text-align:center">${t('Best {n}', { n: fmt(best) })}</p>`,
        buttons: [{ label: t('Undo'), value: 'undo' }, { label: t('New game'), value: 'new', primary: true }],
      });
      if (destroyed) return;
      if (v === 'undo') undo();
      else if (v === 'new') fresh();
    }

    // ---------- input ----------
    let from = null;
    s.canvas.addEventListener('pointerdown', (e) => {
      try { s.canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      from = { ...s.point(e), id: e.pointerId };
    });
    // The move starts as soon as the finger has gone far enough, not when it is lifted.
    s.canvas.addEventListener('pointermove', (e) => {
      if (!from || e.pointerId !== from.id) return;
      const p = s.point(e);
      const dx = p.x - from.x, dy = p.y - from.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return;
      from = null;
      move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
    });
    const drop = () => { from = null; };
    s.canvas.addEventListener('pointerup', drop);
    s.canvas.addEventListener('pointercancel', drop);
    const onKey = (e) => {
      const dir = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[e.key];
      if (!dir) return;
      e.preventDefault();
      move(dir);
    };
    window.addEventListener('keydown', onKey);

    // ---------- drawing ----------
    function tile(v, x, y, scale = 1) {
      const { ctx } = s;
      const c = L.cell;
      const [bg, fg] = colorsFor(v);
      ctx.save();
      ctx.translate(x + c / 2, y + c / 2);
      ctx.scale(scale, scale);
      if (v >= 128) { ctx.shadowColor = bg; ctx.shadowBlur = c * 0.16 * s.dpr; }
      rrect(ctx, -c / 2, -c / 2, c, c, c * 0.14);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.shadowBlur = 0;
      rrect(ctx, -c * 0.42, -c * 0.44, c * 0.84, c * 0.2, c * 0.1);
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fill();
      const text = String(v);
      ctx.fillStyle = fg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `800 ${c * [0, 0.56, 0.5, 0.41, 0.33, 0.27, 0.23][Math.min(6, text.length)]}px system-ui, sans-serif`;
      ctx.fillText(text, 0, c * 0.03);
      ctx.restore();
    }

    function draw() {
      s.begin();
      if (!L || !board) return;
      const { ctx } = s;
      rrect(ctx, L.x, L.y, L.side, L.side, L.cell * 0.18);
      ctx.fillStyle = '#1f2540';
      ctx.fill();
      for (let i = 0; i < board.length; i++) {
        const p = at(i);
        rrect(ctx, p.x, p.y, L.cell, L.cell, L.cell * 0.14);
        ctx.fillStyle = '#2b3355';
        ctx.fill();
      }
      if (anim && anim.t < T_SLIDE) {
        const k = ease.out(anim.t / T_SLIDE);
        for (const m of anim.moves) {
          const a = at(m.from), b = at(m.to);
          tile(m.v, lerp(a.x, b.x, k), lerp(a.y, b.y, k));
        }
      } else {
        const k = anim ? clamp((anim.t - T_SLIDE) / T_POP, 0, 1) : 1;
        const joined = new Set(anim ? anim.merged.map((m) => m.i) : []);
        board.forEach((x, i) => {
          if (!x) return;
          const p = at(i);
          const scale = !anim ? 1 : anim.born.includes(i) ? Math.max(0.05, ease.outBack(k)) : joined.has(i) ? 1 + 0.16 * Math.sin(k * Math.PI) : 1;
          tile(x.v, p.x, p.y, scale);
        });
      }
      floaters.draw(ctx);
    }

    const ticker = loop((dt) => {
      if (destroyed) return false;
      if (anim) {
        const before = anim.t;
        anim.t += dt;
        if (before < T_SLIDE && anim.t >= T_SLIDE && anim.gained) {
          app.sfx('pop');
          app.haptic(8);
          floaters.add('+' + anim.gained, s.w / 2, Math.max(44, L.y + 20), '#ffd54a', 24);
        }
        if (anim.t >= T_SLIDE + T_POP || (queue && anim.t >= T_SLIDE)) {
          anim = null;
          if (queue) { const d = queue; queue = null; move(d); }
        }
      }
      const busy = floaters.update(dt);
      draw();
      return !!anim || busy;
    });

    open();

    return {
      destroy() {
        destroyed = true;
        clearTimeout(endTimer);
        window.removeEventListener('keydown', onKey);
        ticker.stop();
        s.destroy();
      },
    };
  },
};
