import * as su from '../logic/sudoku.js';
import { t, addHebrew } from '../core/i18n.js';
import he from '../i18n/he/sudoku.js';
import { el, surface, loop, rrect, ICONS } from '../core/ui.js';

addHebrew(he);

const levelName = (lv) => (lv === 'easy' ? t('Easy') : lv === 'hard' ? t('Hard') : lv === 'expert' ? t('Expert') : t('Medium'));
const PENCIL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l1-4.500L16.500 4a2 2 0 0 1 3 3L8 18.800z"/><path d="M14.500 6.500l3 3"/></svg>';
const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>';

export default {
  id: 'sudoku',
  added: '2026-12-27',
  get title() { return t('Sudoku'); },
  icon: `<svg viewBox="0 0 64 64"><rect x="6" y="6" width="52" height="52" rx="14" fill="#199fe8"/><rect x="14" y="14" width="36" height="36" rx="4" fill="#fff"/>
    <path d="M14 26h12V14H18a4 4 0 0 0-4 4zM38 26h12v12H38zM26 38h12v12H26z" fill="#c9f1fd"/><path d="M26 14v36M38 14v36M14 26h36M14 38h36" stroke="#3b4652" stroke-width="2"/>
    <g font-family="system-ui,sans-serif" font-weight="800" font-size="11" text-anchor="middle" fill="#2c3640"><text x="20" y="24">7</text><text x="44" y="24">5</text><text x="32" y="36" fill="#199fe8">3</text><text x="20" y="48">9</text><text x="44" y="48">2</text></g></svg>`,
  info: (store) => t('Puzzles solved: {n}', { n: Object.values(store.get('sudoku.wins', {}) || {}).reduce((a, b) => a + b, 0) }),
  get help() {
    return t('<ul><li>Fill every square so that each <b>row</b>, each <b>column</b> and each <b>3×3 box</b> holds the numbers 1 to 9 once.</li><li>Tap a square, then tap a number.</li><li>Turn on <b>Notes</b> to write small numbers as a reminder.</li><li>A number that repeats in its row, column or box turns red. <b>Check</b> marks every wrong number.</li><li><b>Hint</b> shows a square you can work out and says why. Tap it again to fill the square. No puzzle needs guessing.</li></ul>');
  },

  mount(root, app) {
    let g = null;                  // { level, puzzle, solution, grid, notes, past, done }
    let sel = -1;
    let pencil = false;
    let wrong = new Set();         // marked by Check or a hint
    let tip = null;                // the hint on show: { cell, value, unit } (value 0 = clear it)
    let destroyed = false;
    let winT = -1;
    let timer = 0;

    const say = el('div', 'sdk-say');
    const stage = el('div', 'stage');
    const tools = el('div', 'sdk-tools');
    const pad = el('div', 'sdk-pad');
    root.append(say, stage, tools, pad);

    const hintBtn = app.action(ICONS.hint, t('Hint'), hint);
    const undoBtn = app.action(ICONS.undo, t('Undo'), undo);
    app.action(ICONS.plus, t('New game'), newDialog);

    const tool = (icon, label, fn) => {
      const b = el('button', 'pill', `${icon}<span>${label}</span>`);
      b.addEventListener('click', () => { app.sfx('tap'); fn(); });
      tools.append(b);
      return b;
    };
    const notesBtn = tool(PENCIL, t('Notes'), () => { pencil = !pencil; refresh(); });
    tool(ICONS.backspace, t('Erase'), () => enter(0));
    tool(CHECK, t('Check'), check);
    const keys = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => {
      const b = el('button', 'sdk-key', `<span>${n}</span><small></small>`);
      b.addEventListener('click', () => enter(n));
      pad.append(b);
      return b;
    });

    let L = {};
    const s = surface(stage, () => {
      const sq = Math.max(10, Math.floor((Math.min(s.w, s.h, 620) - 12) / 9));
      L = { sq, x: Math.floor((s.w - sq * 9) / 2), y: Math.floor((s.h - sq * 9) / 2) };
      draw();
    });

    // ---------- state ----------
    const save = () => app.store.set('sudoku.save', g);
    const given = (i) => g.puzzle[i] > 0;

    function restore() {
      const j = app.store.get('sudoku.save', null);
      const grid = (a, max) => Array.isArray(a) && a.length === 81 && a.every((v) => Number.isInteger(v) && v >= 0 && v <= max);
      if (!j || !su.LEVELS.includes(j.level) || !grid(j.puzzle, 9) || !grid(j.solution, 9) || !grid(j.grid, 9) || !grid(j.notes, 511) || !Array.isArray(j.past)) return null;
      return j;
    }

    function start(level) {
      const { puzzle, solution } = su.generate(level);
      g = { level, puzzle, solution, grid: puzzle.slice(), notes: Array(81).fill(0), past: [], done: false };
      app.store.set('sudoku.level', level);
      sel = -1; pencil = false; wrong = new Set(); tip = null; winT = -1;
      clearTimeout(timer);
      save();
      refresh();
    }

    function refresh() {
      const full = g.grid.every(Boolean);
      undoBtn.disabled = g.done || !g.past.length;
      hintBtn.disabled = g.done;
      notesBtn.classList.toggle('on', pencil);
      keys.forEach((b, k) => {
        const left = 9 - g.grid.filter((v) => v === k + 1).length;
        b.lastChild.textContent = left > 0 ? left : '';
        b.classList.toggle('done', left <= 0);
      });
      if (tip) say.textContent = tip.text;
      else if (g.done) say.textContent = t('Solved!');
      else if (wrong.size) say.textContent = t('The marked numbers are wrong.');
      else if (full) say.textContent = t('Something is not right yet. Look for red numbers or tap Check.');
      else say.textContent = t('{level} · {n} squares left', { level: levelName(g.level), n: g.grid.filter((v) => !v).length });
      ticker.kick();
    }

    // Changes some squares and remembers how they were: [cell, number, notes] each.
    function change(edits) {
      g.past.push(edits.map(([i]) => [i, g.grid[i], g.notes[i]]));
      if (g.past.length > 400) g.past.shift();
      for (const [i, v, n] of edits) { g.grid[i] = v; g.notes[i] = n; wrong.delete(i); }
      tip = null;
      save();
      if (su.UNITS.every((u) => new Set(u.map((i) => g.grid[i])).size === 9) && g.grid.every(Boolean)) win();
      refresh();
    }

    function enter(n) {
      if (g.done) return;
      if (sel < 0) { app.toast(t('Tap a square first')); app.sfx('bump'); return; }
      if (given(sel)) { app.toast(t('This number is part of the puzzle')); app.sfx('bump'); return; }
      if (!n) {
        if (g.grid[sel] || g.notes[sel]) change([[sel, 0, 0]]);
        return;
      }
      const bit = 1 << (n - 1);
      if (pencil) {
        if (g.grid[sel]) { app.toast(t('Erase the number first')); app.sfx('bump'); return; }
        app.sfx('key');
        change([[sel, 0, g.notes[sel] ^ bit]]);
        return;
      }
      if (g.grid[sel] === n) { app.sfx('key'); change([[sel, 0, 0]]); return; }
      // A number that is placed leaves the notes around it.
      const near = su.PEERS[sel].filter((i) => g.notes[i] & bit).map((i) => [i, g.grid[i], g.notes[i] & ~bit]);
      app.sfx('place');
      app.haptic(8);
      change([[sel, n, 0], ...near]);
    }

    function undo() {
      if (g.done || !g.past.length) return;
      const back = g.past.pop();
      for (const [i, v, n] of back) { g.grid[i] = v; g.notes[i] = n; }
      sel = back[0][0];
      wrong = new Set();
      tip = null;
      save();
      refresh();
    }

    const mistakes = () => g.grid.map((v, i) => (v && v !== g.solution[i] ? i : -1)).filter((i) => i >= 0);

    function check() {
      if (g.done) return;
      wrong = new Set(mistakes());
      tip = null;
      if (wrong.size) app.sfx('bump');
      else { app.sfx('done'); app.toast(t('No mistakes so far')); }
      refresh();
    }

    function hint() {
      if (g.done) return;
      if (tip) {                                 // second tap: do it
        const { cell, value } = tip;
        sel = cell;
        pencil = false;
        if (value) enter(value); else change([[cell, 0, 0]]);
        return;
      }
      app.sfx('select');
      const bad = mistakes();
      if (bad.length) {
        tip = { cell: bad[0], value: 0, unit: [], text: t('This number is wrong. Tap Hint again to erase it.') };
        wrong = new Set([bad[0]]);
      } else {
        const st = su.nextStep(g.grid);
        // Every puzzle can be reasoned out, so a step always exists; the fallback is a safeguard.
        const cell = st ? st.cell : g.grid.indexOf(0);
        const value = g.solution[cell];
        const why = !st || st.deep ? t('Ruling out numbers in the other squares leaves only {n} here.', { n: value })
          : st.why === 'row' ? t('In this row, {n} fits only here.', { n: value })
          : st.why === 'col' ? t('In this column, {n} fits only here.', { n: value })
          : st.why === 'box' ? t('In this box, {n} fits only here.', { n: value })
          : t('Only {n} fits here: its row, column and box hold all the others.', { n: value });
        const unit = !st || st.deep || st.why === 'only' ? su.PEERS[cell] : su.UNITS[st.why === 'row' ? su.rowOf(cell) : st.why === 'col' ? 9 + su.colOf(cell) : 18 + su.boxOf(cell)];
        tip = { cell, value, unit, text: why + ' ' + t('Tap Hint again to fill it.') };
      }
      sel = tip.cell;
      refresh();
    }

    function win() {
      g.done = true;
      g.past = [];
      sel = -1;
      wrong = new Set();
      const wins = app.store.get('sudoku.wins', {}) || {};
      wins[g.level] = (wins[g.level] || 0) + 1;
      app.store.set('sudoku.wins', wins);
      save();
      app.sfx('win');
      app.haptic(40);
      winT = 0;
      timer = setTimeout(async () => {
        if (destroyed) return;
        const v = await app.modal({
          title: t('Solved!'),
          html: `<p style="text-align:center">${t('Every row, column and box is complete.')}</p><p style="text-align:center">${t('{level} puzzles solved: {n}', { level: levelName(g.level), n: wins[g.level] })}</p>`,
          buttons: [{ label: t('Close'), value: false }, { label: t('New game'), value: true, primary: true }],
        });
        if (v && !destroyed) newDialog();
      }, 1300);
    }

    async function newDialog() {
      let pick = g.level;
      const v = await app.modal({
        title: t('New game'),
        html: `<div class="bt-ans choices">${su.LEVELS.map((lv) => `<button data-l="${lv}" class="bt-choice" style="color:var(--text)${lv === pick ? ';border-color:var(--accent);background:var(--panel2)' : ''}">${levelName(lv)}</button>`).join('')}</div>`,
        buttons: [{ label: t('Cancel'), value: false }],
        onOpen(body, close) {
          body.querySelectorAll('[data-l]').forEach((b) => b.addEventListener('click', () => { app.sfx('tap'); pick = b.dataset.l; close(true); }));
        },
      });
      if (!v || destroyed) return;
      say.textContent = t('Making a puzzle…');
      // Let the message appear first: a hard puzzle can take a moment on an older phone.
      clearTimeout(timer);
      timer = setTimeout(() => { if (!destroyed) start(pick); }, 60);
    }

    // ---------- input ----------
    s.canvas.addEventListener('pointerdown', (e) => {
      if (g.done || !L.sq) return;
      const p = s.point(e);
      const x = Math.floor((p.x - L.x) / L.sq), y = Math.floor((p.y - L.y) / L.sq);
      const i = x < 0 || y < 0 || x > 8 || y > 8 ? -1 : y * 9 + x;
      sel = i;
      tip = null;
      if (i >= 0) app.sfx('tap');
      refresh();
    });
    const onKey = (e) => {
      if (document.querySelector('.modal-backdrop') || e.ctrlKey || e.metaKey || e.altKey) return;
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -9, ArrowDown: 9 }[e.key];
      if (e.key >= '1' && e.key <= '9') enter(+e.key);
      else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') enter(0);
      else if (step) { sel = sel < 0 ? 40 : (sel + step + 81) % 81; tip = null; refresh(); e.preventDefault(); }
    };
    window.addEventListener('keydown', onKey);

    // ---------- drawing ----------
    function draw() {
      s.begin();
      if (!g || !L.sq) return;
      const { ctx } = s;
      const { sq, x: ox, y: oy } = L;
      const size = sq * 9;
      const clash = su.conflicts(g.grid);
      const near = sel >= 0 && !tip ? new Set(su.PEERS[sel]) : new Set(tip?.unit || []);
      const same = sel >= 0 ? g.grid[sel] : 0;
      rrect(ctx, ox - 4, oy - 4, size + 8, size + 8, 8);
      ctx.fillStyle = '#36404b';
      ctx.fill();
      for (let i = 0; i < 81; i++) {
        const x = ox + (i % 9) * sq, y = oy + Math.floor(i / 9) * sq;
        let fill = su.boxOf(i) % 2 ? '#ffffff' : '#e3f6fd';
        if (near.has(i)) fill = '#c3e4f5';
        if (same && g.grid[i] === same) fill = '#8fcdf0';
        if (i === sel) fill = '#ffd766';
        if (tip && i === tip.cell) fill = '#7fe0ac';
        if (wrong.has(i)) fill = '#ffc2c5';
        if (winT >= 0 && winT < 1.6) {
          const d = Math.abs(winT * 11 - ((i % 9) + Math.floor(i / 9)) * 0.8);
          if (d < 1.5) fill = '#ffe27a';
        }
        ctx.fillStyle = fill;
        ctx.fillRect(x, y, sq, sq);
        const v = g.grid[i];
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (v) {
          ctx.fillStyle = clash.has(i) || wrong.has(i) ? '#d3202a' : given(i) ? '#26303a' : '#1273c4';
          ctx.font = `${given(i) ? 700 : 600} ${sq * 0.64}px system-ui, sans-serif`;
          ctx.fillText(String(v), x + sq / 2, y + sq * 0.54);
        } else if (g.notes[i]) {
          ctx.fillStyle = '#4a5866';
          ctx.font = `600 ${sq * 0.27}px system-ui, sans-serif`;
          for (let n = 0; n < 9; n++) {
            if (g.notes[i] & (1 << n)) ctx.fillText(String(n + 1), x + sq * (0.21 + (n % 3) * 0.29), y + sq * (0.22 + Math.floor(n / 3) * 0.29));
          }
        }
      }
      for (let k = 1; k < 9; k++) {
        const thick = k % 3 === 0;
        ctx.fillStyle = thick ? '#36404b' : '#a9c3d2';
        const w = thick ? 3 : 1;
        ctx.fillRect(ox + k * sq - w / 2, oy, w, size);
        ctx.fillRect(ox, oy + k * sq - w / 2, size, w);
      }
    }

    const ticker = loop((dt) => {
      if (destroyed) return false;
      if (winT >= 0) winT += dt;
      draw();
      return winT >= 0 && winT < 1.7;
    });

    const lv = app.store.get('sudoku.level', 'easy');
    g = restore();
    if (g) refresh(); else start(su.LEVELS.includes(lv) ? lv : 'easy');

    return {
      destroy() {
        destroyed = true;
        clearTimeout(timer);
        window.removeEventListener('keydown', onKey);
        ticker.stop();
        s.destroy();
      },
    };
  },
};
