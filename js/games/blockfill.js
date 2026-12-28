import { generate, neighbors, isSolved, hint as findHint } from '../logic/blockfill.js';
import { t, addHebrew } from '../core/i18n.js';
import he from '../i18n/he/blockfill.js';
import { el, surface, loop, rrect, levelBar, ICONS } from '../core/ui.js';

addHebrew(he);

// One color pair per level, in turn: the filled block and the line on it.
const PAIRS = [['#ffbe2e', '#e58300'], ['#6fd3a0', '#1f9a63'], ['#79b8ff', '#2467d1'], ['#ff9a9a', '#d63b4b'], ['#c9a2ff', '#7d45d6'], ['#7fdfe6', '#1793a4']];

export default {
  id: 'fill',
  added: '2026-12-27',
  get title() { return t('Block Fill'); },
  icon: `<svg viewBox="0 0 64 64"><rect x="6" y="6" width="52" height="52" rx="14" fill="#2b333b"/>
    <g fill="#ffbe2e"><rect x="13" y="13" width="11.500" height="11.500" rx="2.500"/><rect x="26.200" y="13" width="11.500" height="11.500" rx="2.500"/><rect x="26.200" y="26.200" width="11.500" height="11.500" rx="2.500"/><rect x="13" y="26.200" width="11.500" height="11.500" rx="2.500"/><rect x="13" y="39.500" width="11.500" height="11.500" rx="2.500"/><rect x="26.200" y="39.500" width="11.500" height="11.500" rx="2.500"/></g>
    <g fill="#6d747c"><rect x="39.500" y="39.500" width="11.500" height="11.500" rx="2.500"/><rect x="39.500" y="26.200" width="11.500" height="11.500" rx="2.500"/></g>
    <path d="M18.700 18.700h13.300v13.300h-13.300v13.300h13.300" fill="none" stroke="#e58300" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="18.700" cy="18.700" r="4.500" fill="#7a4300"/></svg>`,
  info: (store) => t('Level {n}', { n: store.get('fill.level', 1) }),
  get help() {
    return t('<ul><li>Start at the dark dot and <b>drag</b> one line through all the blocks.</li><li>The line goes up, down and sideways, and visits every block <b>once</b>.</li><li>Drag back along the line, or tap a block on it, to shorten it.</li><li>Stuck? <b>Hint</b> shows the next blocks of a way that works.</li></ul>');
  },

  mount(root, app) {
    let level = app.store.get('fill.level', 1);
    let maxLevel = Math.max(level, app.store.get('fill.max', 1));
    let puzzle, path, cells, near;
    let drag = null;
    let won = false, winT = 0;
    let tip = [];                 // the blocks a hint shows
    let tipT = 0;
    let destroyed = false;
    let timer = 0;

    const bar = levelBar(root, {
      onPrev: () => { if (level > 1) loadLevel(level - 1); },
      onNext: () => { if (level < maxLevel) loadLevel(level + 1); },
    });
    const stage = el('div', 'stage');
    root.append(stage);
    app.action(ICONS.hint, t('Hint'), hint);
    app.action(ICONS.restart, t('Restart level'), () => { if (!won) { path = path.slice(0, 1); changed(); } });

    let L = {};
    const s = surface(stage, () => { layout(); draw(); });

    function layout() {
      const { w, h } = puzzle;
      const cell = Math.floor(Math.min((s.w - 20) / w, (s.h - 50) / h, 96));
      L = { cell, x: Math.round((s.w - cell * w) / 2), y: Math.round(Math.max(6, (s.h - 34 - cell * h) / 2)) };
    }

    function loadLevel(n, saved = null) {
      clearTimeout(timer);
      level = n;
      maxLevel = Math.max(maxLevel, level);
      app.store.set('fill.level', level);
      app.store.set('fill.max', maxLevel);
      puzzle = generate(level);
      cells = new Set(puzzle.cells);
      near = (a, b) => neighbors(a, puzzle.w, puzzle.h).includes(b);
      path = [puzzle.solution[0]];
      // A line saved for this level comes back, as far as it is a proper line.
      if (saved?.level === level && Array.isArray(saved.path) && saved.path[0] === path[0]) {
        for (const c of saved.path.slice(1)) { if (!cells.has(c) || path.includes(c) || !near(path[path.length - 1], c)) break; path.push(c); }
        if (path.length === puzzle.cells.length) path = path.slice(0, 1);
      }
      drag = null;
      won = false;
      tip = [];
      bar.set(level, maxLevel);
      layout();
      changed();
    }

    function changed() {
      app.store.set('fill.save', { level, path });
      ticker.kick();
    }

    // ---------- input ----------
    function cellAt(p) {
      const x = Math.floor((p.x - L.x) / L.cell), y = Math.floor((p.y - L.y) / L.cell);
      if (x < 0 || y < 0 || x >= puzzle.w || y >= puzzle.h) return -1;
      const c = y * puzzle.w + x;
      return cells.has(c) ? c : -1;
    }

    // Adds the next block, or takes one back when the finger returns along the line.
    function go(c) {
      if (won) return false;
      const head = path[path.length - 1];
      if (c === path[path.length - 2]) { path.pop(); app.sfx('move'); return true; }
      if (!cells.has(c) || path.includes(c) || !near(head, c)) return false;
      path.push(c);
      tip = tip[0] === c ? tip.slice(1) : [];
      app.sfx('move');
      app.haptic(5);
      if (isSolved(puzzle, path)) win();
      return true;
    }

    s.canvas.addEventListener('pointerdown', (e) => {
      if (won || drag != null) return;
      const c = cellAt(s.point(e));
      if (c < 0) return;
      const i = path.indexOf(c);
      if (i >= 0) {
        if (i < path.length - 1) { path = path.slice(0, i + 1); tip = []; app.sfx('tap'); }
      } else if (!go(c)) { app.sfx('bump'); app.toast(t('Go on from the end of the line')); return; }
      try { s.canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      drag = e.pointerId;
      changed();
    });
    s.canvas.addEventListener('pointermove', (e) => {
      if (drag !== e.pointerId || won) return;
      const c = cellAt(s.point(e));
      if (c < 0) return;
      // A fast swipe skips blocks: walk toward the finger one block at a time.
      for (let guard = 0; guard < 20; guard++) {
        const head = path[path.length - 1];
        if (head === c || won) break;
        const dx = (c % puzzle.w) - (head % puzzle.w), dy = Math.floor(c / puzzle.w) - Math.floor(head / puzzle.w);
        const steps = [dx && head + Math.sign(dx), dy && head + Math.sign(dy) * puzzle.w].filter(Boolean);
        if (Math.abs(dy) > Math.abs(dx)) steps.reverse();
        if (!steps.some(go)) break;
      }
      changed();
    });
    const release = (e) => { if (drag === e.pointerId) drag = null; };
    s.canvas.addEventListener('pointerup', release);
    s.canvas.addEventListener('pointercancel', release);

    function hint() {
      if (won) return;
      const h = findHint(puzzle, path);
      if (h.keep < path.length) {
        path = path.slice(0, h.keep);
        app.toast(t('The end of the line had to go back'), 2000);
      }
      tip = h.rest.slice(0, 4);
      tipT = 0;
      app.sfx('select');
      changed();
    }

    function win() {
      won = true;
      winT = 0;
      tip = [];
      app.sfx('win');
      app.haptic(40);
      maxLevel = Math.max(maxLevel, level + 1);
      app.store.set('fill.max', maxLevel);
      bar.set(level, maxLevel);
      timer = setTimeout(async () => {
        const v = await app.modal({
          title: t('Level {n} done!', { n: level }),
          html: `<p style="text-align:center">${t('One line, {n} blocks.', { n: path.length })}</p>`,
          buttons: [{ label: t('Replay'), value: 'replay' }, { label: t('Next level'), value: 'next', primary: true }],
          dismissable: false,
        });
        if (destroyed) return;
        loadLevel(v === 'replay' ? level : level + 1);
      }, 1100);
    }

    // ---------- drawing ----------
    const mid = (c) => [L.x + (c % puzzle.w + 0.5) * L.cell, L.y + (Math.floor(c / puzzle.w) + 0.5) * L.cell];

    function draw() {
      s.begin();
      if (!puzzle || !L.cell) return;
      const { ctx } = s;
      const { cell } = L;
      const [block, stroke] = PAIRS[(level - 1) % PAIRS.length];
      const on = new Map(path.map((c, i) => [c, i]));
      const g = cell * 0.05;
      for (const c of puzzle.cells) {
        const [x, y] = mid(c);
        let k = 1;
        if (won && on.has(c)) {
          const w = winT * 1.6 - (on.get(c) / path.length) * 0.8;
          if (w > 0 && w < 0.5) k = 1 + 0.14 * Math.sin((w / 0.5) * Math.PI);
        }
        const half = (cell / 2 - g) * k;
        rrect(ctx, x - half, y - half, half * 2, half * 2, cell * 0.16);
        ctx.fillStyle = on.has(c) ? block : '#59616c';
        ctx.fill();
      }
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const trace = (list, color, width) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        list.forEach((c, i) => { const [x, y] = mid(c); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
        ctx.stroke();
      };
      if (tip.length) {
        ctx.globalAlpha = 0.55 + 0.35 * Math.sin(tipT * 6);
        ctx.setLineDash([cell * 0.02, cell * 0.25]);
        trace([path[path.length - 1], ...tip], '#ffffff', cell * 0.13);
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }
      if (path.length > 1) trace(path, stroke, cell * 0.36);
      const dot = (c, r, color) => { const [x, y] = mid(c); ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); };
      dot(path[0], cell * 0.32, stroke);
      dot(path[0], cell * 0.17, 'rgba(0,0,0,0.55)');
      if (path.length > 1 && !won) dot(path[path.length - 1], cell * 0.1, 'rgba(255,255,255,0.85)');

      ctx.fillStyle = won ? '#3ecf8e' : '#9ba2b9';
      ctx.font = '600 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(won ? t('Solved!') : t('Blocks {a} of {b}', { a: path.length, b: puzzle.cells.length }), s.w / 2, L.y + cell * puzzle.h + 22);
    }

    const ticker = loop((dt) => {
      if (destroyed) return false;
      if (won) winT += dt;
      if (tip.length && (tipT += dt) > 6) tip = [];
      draw();
      return (won && winT < 1.1) || tip.length > 0;
    });

    loadLevel(level, app.store.get('fill.save', null));

    return {
      destroy() {
        destroyed = true;
        clearTimeout(timer);
        ticker.stop();
        s.destroy();
      },
    };
  },
};
