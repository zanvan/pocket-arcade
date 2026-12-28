import * as hx from '../logic/hearts.js';
import { suitOf } from '../logic/cards.js';
import { t, addHebrew } from '../core/i18n.js';
import he from '../i18n/he/hearts.js';
import { el, rrect, ICONS } from '../core/ui.js';
import { cardTable } from '../core/cardtable.js';
import { ASPECT } from '../core/cards.js';

addHebrew(he);

const FELT = '#a33a3f';
const T_THINK = 420, T_TRICK = 1000;      // ms before a computer plays, and a full trick stays up

const nameOf = (p) => [t('You'), t('Ruby'), t('Max'), t('Leo')][p];
const levelName = (lv) => (lv === 'easy' ? t('Easy') : lv === 'hard' ? t('Hard') : t('Medium'));

export default {
  id: 'hearts',
  added: '2026-12-27',
  get title() { return t('Hearts'); },
  icon: `<svg viewBox="0 0 64 64"><rect x="6" y="6" width="52" height="52" rx="14" fill="#f0575a"/>
    <g stroke="#10203f" stroke-width="1.8" fill="#fff"><rect x="15" y="20" width="21" height="30" rx="4" transform="rotate(-16 25 35)"/><rect x="22" y="17" width="21" height="30" rx="4"/><rect x="29" y="20" width="21" height="30" rx="4" transform="rotate(14 39 35)"/></g>
    <path d="M38 46c-2.300-3.200-8.300-5.800-8.300-10.600c0-5.200 6.800-5.700 8.300-.9c1.700-4.700 8.300-3.900 8.300 1.200c0 4.700-6 7.200-8.300 10.300z" fill="#c4161c"/></svg>`,
  info: (store) => t('Games won: {n} of {m}', { n: store.get('hearts.wins', 0), m: store.get('hearts.games', 0) }),
  get help() {
    return t('<ul><li>You play against three computer players. <b>The lowest score wins.</b></li><li>Before most rounds you pass three cards to another player.</li><li>Follow the suit that was led if you can. The highest card of that suit takes the four cards.</li><li>Every heart you take costs 1 point, and the <b>queen of spades</b> costs 13.</li><li>You cannot lead a heart until a heart has been thrown on an earlier trick.</li><li>If one player takes <b>all</b> the hearts and the queen of spades, that player gets 0 and each of the others gets 26.</li></ul>');
  },

  mount(root, app) {
    let g = null;                 // the game (plain data, see logic/hearts.js)
    let picks = [];               // the cards you chose to pass
    let destroyed = false;
    let timer = 0;
    let talking = false;          // a dialog about the round is open

    const stage = el('div', 'stage felt hand');
    stage.style.background = FELT;
    const passBtn = el('button', 'pill primary felt-btn mid');
    passBtn.addEventListener('click', () => { app.sfx('tap'); passCards(); });
    root.append(stage);
    const hintBtn = app.action(ICONS.hint, t('Hint'), hint);
    app.action(ICONS.plus, t('New game'), newDialog);
    const table = cardTable(stage, { layout, view, tap, touch, under });
    stage.append(passBtn);

    // One step waits at a time. While the instructions are open it is held, not lost.
    let pending = null, held = false;
    const run = () => { const fn = pending; pending = null; if (!destroyed) fn?.(); };
    const after = (fn, ms) => { clearTimeout(timer); pending = fn; if (!held) timer = setTimeout(run, ms); };
    const cancel = () => { clearTimeout(timer); pending = null; };
    const save = () => app.store.set('hearts.save', g);
    const myTurn = () => g.phase === 'play' && g.turn === 0 && g.trick.length < 4;

    // ---------- geometry ----------
    function layout(w, h) {
      const cw = Math.floor(Math.min(w * 0.185, (h / ASPECT) / 4.6, 104));
      const ch = cw * ASPECT;
      const rise = ch * 0.17;
      const row = ch * 0.6;
      const handY = h - 10 - ch - row;             // the back row; the front row lies lower
      const bar = 46;                              // your name tag and the message
      const y0 = 58, y1 = handY - rise - bar;      // the middle of the table
      passBtn.style.top = (y0 + y1) / 2 + 'px';
      return { w, h, cw, ch, rise, row, handY, bar, cx: w / 2, cy: (y0 + y1) / 2, y1, k: Math.min(1, (y1 - y0) / (ch * 2.15)) };
    }

    // Where a player's cards come from and where taken tricks go.
    function seat(p, L) {
      return [
        { x: L.cx, y: L.h + 10 }, { x: 30, y: L.cy + 46 }, { x: L.cx, y: 30 }, { x: L.w - 30, y: L.cy + 46 },
      ][p];
    }

    function view(L) {
      const cards = [];
      const { cw, ch } = L;
      g.taken.forEach((list, p) => {
        const at = seat(p, L);
        for (const c of list) cards.push({ c, x: at.x - cw * 0.2, y: at.y - ch * 0.2, s: 0.4, up: true, gone: true });
      });
      // The computers' cards: small backs behind the name tags.
      for (const p of [1, 2, 3]) {
        const s = 0.42;
        g.hands[p].forEach((c, i) => {
          const at = p === 2 ? { x: L.cx + 62 + i * 5, y: 10 } : { x: p === 1 ? 10 : L.w - 10 - cw * s, y: L.cy + 26 + i * 4 };
          cards.push({ c, x: at.x, y: at.y, s, up: false });
        });
      }
      // Your hand: two rows while it is long, so every card shows a wide strip to tap.
      const hand = g.hands[0];
      const back = hand.length > 7 ? Math.ceil(hand.length / 2) : 0;
      const ok = myTurn() ? hx.legal(g, 0) : null;
      hand.forEach((c, i) => {
        const front = i >= back;
        const n = front ? hand.length - back : back;
        const k = front ? i - back : i;
        const step = Math.min(cw + 5, n > 1 ? (L.w - 14 - cw) / (n - 1) : 0);
        const x = (L.w - step * (n - 1) - cw) / 2 + k * step;
        const y = L.handY + (front ? L.row : 0) - (picks.includes(c) ? L.rise : 0);
        cards.push({ c, x, y, up: true, pile: 'hand', i, side: true, dim: !!ok && !ok.includes(c) });
      });
      const s = L.k;
      for (const { p, c } of g.trick) {
        const dx = [0, -0.86, 0, 0.86][p] * cw * s, dy = [0.42, 0, -0.42, 0][p] * ch * s;
        cards.push({ c, x: L.cx + dx - (cw * s) / 2, y: L.cy + dy - (ch * s) / 2, s, up: true });
      }
      return { places: [], cards };
    }

    // ---------- names, points, message ----------
    function under(ctx, L) {
      const now = hx.pointsTaken(g);
      const tag = (p, x, y, w) => {
        const on = g.phase === 'play' && g.trick.length < 4 && g.turn === p;
        rrect(ctx, x, y, w, 40, 11);
        ctx.fillStyle = on ? '#ffd45e' : 'rgba(0,0,0,0.3)';
        ctx.fill();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = on ? '#3a1416' : '#ffffff';
        ctx.font = '700 14.5px system-ui, sans-serif';
        ctx.fillText(nameOf(p), x + w / 2, y + 12.5, w - 8);
        ctx.font = '600 13px system-ui, sans-serif';
        ctx.fillStyle = on ? '#5d2b1c' : 'rgba(255,255,255,0.85)';
        const dir = ctx.direction;
        ctx.direction = 'ltr';
        ctx.fillText(now[p] && g.phase === 'play' ? `${g.total[p]} + ${now[p]}` : String(g.total[p]), x + w / 2, y + 29, w - 8);
        ctx.direction = dir;
      };
      const tw = 78;
      tag(2, L.cx - tw / 2 - 20, 8, tw);
      tag(1, 6, L.cy - 20, tw);
      tag(3, L.w - 6 - tw, L.cy - 20, tw);
      tag(0, 6, L.y1 + 2, tw);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff';
      ctx.font = '700 16px system-ui, sans-serif';
      ctx.fillText(message(), (tw + 12 + L.w) / 2, L.y1 + 22, L.w - tw - 26);
    }

    function message() {
      if (g.phase === 'pass') return t('Choose 3 cards for {name}', { name: nameOf(hx.passBy(g)) });
      if (g.phase !== 'play') return t('Round {n} is over', { n: g.round + 1 });
      if (g.trick.length === 4) return t('Takes the trick: {name}', { name: nameOf(g.turn) });
      if (g.turn) return t('Playing: {name}', { name: nameOf(g.turn) });
      return t('Your turn');
    }

    // ---------- your input ----------
    // A touch while a full trick lies on the table collects it at once.
    function touch() {
      if (g.phase === 'play' && g.trick.length === 4) { collect(); return true; }
      return false;
    }

    function tap(pile, i) {
      if (pile !== 'hand') return;
      const c = g.hands[0][i];
      if (g.phase === 'pass') {
        if (picks.includes(c)) picks = picks.filter((x) => x !== c);
        else if (picks.length < 3) picks.push(c);
        else { app.sfx('bump'); app.toast(t('Three cards are chosen. Tap one to put it back.')); return; }
        app.sfx('select');
        app.haptic(6);
        refresh();
        return;
      }
      if (!myTurn()) return;
      if (!hx.legal(g, 0).includes(c)) {
        app.sfx('bump');
        table.shake([c]);
        app.toast(whyNot(c), 2200);
        return;
      }
      playCard(0, c);
    }

    function whyNot(c) {
      if (!g.trick.length) return g.taken.every((x) => !x.length) ? t('The first card must be the two of clubs') : t('Hearts cannot be led yet');
      const lead = suitOf(g.trick[0].c);
      if (suitOf(c) !== lead && g.hands[0].some((x) => suitOf(x) === lead)) return t('You must follow the suit');
      return t('No hearts or queen of spades on the first trick');
    }

    function passCards() {
      if (g.phase !== 'pass' || picks.length !== 3) return;
      const all = g.hands.map((h, p) => (p ? hx.choosePass(h, g.level) : picks));
      if (!hx.pass(g, all)) return;
      const from = (4 - hx.passBy(g)) % 4;
      picks = [];
      save();
      refresh();
      app.sfx('rotate');
      app.toast(t('Cards from {name}', { name: nameOf(from) }), 2200);
      after(() => { table.glow(all[from]); after(next, 1500); }, 350);
    }

    function hint() {
      if (g.phase === 'pass') {
        picks = hx.choosePass(g.hands[0], 'hard');
        app.sfx('select');
        refresh();
      } else if (myTurn()) {
        app.sfx('select');
        table.glow([hx.chooseCard(g, 0, 'hard')]);
      }
    }

    // ---------- play ----------
    function refresh() {
      passBtn.style.display = g.phase === 'pass' ? '' : 'none';
      passBtn.disabled = picks.length !== 3;
      passBtn.textContent = picks.length === 3 ? t('Pass to {name}', { name: nameOf(hx.passBy(g)) }) : t('{n} of 3 chosen', { n: picks.length });
      hintBtn.disabled = !(g.phase === 'pass' || myTurn());
      table.sync(true, { time: 0.26 });
    }

    function playCard(p, c) {
      if (!hx.play(g, p, c)) return;
      table.noGlow();
      app.sfx(c === hx.QUEEN ? 'drop' : 'move');
      if (!p) app.haptic(8);
      save();
      refresh();
      next();
    }

    function collect() {
      cancel();
      const w = g.turn;
      const pts = g.trick.reduce((n, x) => n + hx.points(x.c), 0);
      hx.collect(g);
      app.sfx(pts && !w ? 'bump' : pts ? 'pop' : 'tap');
      save();
      refresh();
      next();
    }

    // Decides what happens now, from the state alone; so a restored game just carries on.
    function next() {
      cancel();
      if (g.phase === 'scored' || g.phase === 'over') { after(roundOver, 500); return; }
      if (g.phase !== 'play') return;
      if (g.trick.length === 4) after(collect, T_TRICK);
      else if (g.turn) after(() => playCard(g.turn, hx.chooseCard(g, g.turn)), T_THINK);
      else if (g.hands[0].length === 1) after(() => playCard(0, g.hands[0][0]), T_THINK);
    }

    function newRound(fresh) {
      if (fresh) g = fresh; else hx.dealRound(g);
      picks = [];
      save();
      table.gather(table.size.w / 2 - 30, table.size.h * 0.35);
      passBtn.style.display = 'none';
      table.sync(true, { stagger: 0.012, time: 0.3 });
      app.sfx('rotate');
      after(() => {
        refresh();
        if (g.phase === 'play') app.toast(t('No passing in this round'), 1800);
        next();
      }, 950);
    }

    async function roundOver() {
      if (talking) return;
      talking = true;
      const over = g.phase === 'over';
      const best = hx.leaders(g);
      const win = best.includes(0);
      if (over && !g.counted) {
        g.counted = true;
        save();
        app.store.set('hearts.games', app.store.get('hearts.games', 0) + 1);
        if (win) app.store.set('hearts.wins', app.store.get('hearts.wins', 0) + 1);
      }
      app.sfx(over ? (win ? 'win' : 'lose') : 'done');
      const order = [0, 1, 2, 3].sort((a, b) => g.total[a] - g.total[b]);
      const rows = order.map((p) => `<tr class="${best.includes(p) ? 'top' : ''}"><td>${nameOf(p)}</td><td>${g.scores[p]}</td><td>${g.total[p]}</td></tr>`).join('');
      const moon = g.moon >= 0 ? `<p style="text-align:center">${t('All the points in one round: {name}! Everyone else gets 26.', { name: nameOf(g.moon) })}</p>` : '';
      const goal = over ? t('The lowest score wins.') : t('The game ends when someone reaches {n} points.', { n: g.target });
      await app.modal({
        title: !over ? t('Round {n} is over', { n: g.round + 1 }) : win ? t('You win!') : t('Winner: {name}', { name: best.map(nameOf).join(', ') }),
        html: `${moon}<table class="scores"><tr><th></th><th>${t('This round')}</th><th>${t('Total')}</th></tr>${rows}</table><p style="text-align:center;font-size:13px;margin-top:12px">${goal}</p>`,
        buttons: [{ label: over ? t('New game') : t('Next round'), value: true, primary: true }],
        dismissable: false,
      });
      talking = false;
      if (destroyed) return;
      newRound(over ? hx.newGame({ level: g.level, target: g.target }) : null);
    }

    async function newDialog() {
      if (talking) return;
      let { level, target } = g;
      const seg = 'padding:11px 14px;font-size:15.5px';
      const v = await app.modal({
        title: t('New game'),
        html: `<p style="text-align:center">${t('Computer level')}</p>
          <div style="display:flex;justify-content:center;margin-bottom:14px"><div class="seg">${hx.LEVELS.map((lv) => `<button data-l="${lv}" style="${seg}" class="${lv === level ? 'on' : ''}">${levelName(lv)}</button>`).join('')}</div></div>
          <p style="text-align:center">${t('Play until someone reaches')}</p>
          <div style="display:flex;justify-content:center"><div class="seg">${hx.TARGETS.map((n) => `<button data-t="${n}" style="${seg}" class="${n === target ? 'on' : ''}">${t('{n} points', { n })}</button>`).join('')}</div></div>`,
        buttons: [{ label: t('Cancel'), value: false }, { label: t('Play'), value: true, primary: true }],
        onOpen(body) {
          const choose = (attr, set) => body.querySelectorAll(`[data-${attr}]`).forEach((b) => b.addEventListener('click', () => {
            set(b.dataset[attr]);
            body.querySelectorAll(`[data-${attr}]`).forEach((x) => x.classList.toggle('on', x === b));
          }));
          choose('l', (x) => { level = x; });
          choose('t', (x) => { target = +x; });
        },
      });
      if (!v || destroyed || talking) return;
      app.store.set('hearts.opts', { level, target });
      newRound(hx.newGame({ level, target }));
    }

    // ---------- start ----------
    function restore() {
      const j = app.store.get('hearts.save', null);
      const lists = (x) => Array.isArray(x) && x.length === 4 && x.every(Array.isArray);
      if (!j || !lists(j.hands) || !lists(j.taken) || !lists(j.voids) || !lists(j.gave) || !Array.isArray(j.trick) || !Array.isArray(j.total)) return null;
      const all = [...j.hands.flat(), ...j.taken.flat(), ...j.trick.map((x) => x?.c)];
      const whole = all.length === 52 && new Set(all).size === 52 && all.every((c) => Number.isInteger(c) && c >= 0 && c < 52);
      return whole && ['pass', 'play', 'scored', 'over'].includes(j.phase) ? j : null;
    }

    const opts = app.store.get('hearts.opts', null) || {};
    g = restore() || hx.newGame({ level: hx.LEVELS.includes(opts.level) ? opts.level : 'medium', target: hx.TARGETS.includes(opts.target) ? opts.target : 100 });
    save();
    refresh();

    after(next, 700);

    return {
      pause(help) { if (help) { held = true; clearTimeout(timer); } },
      resume() { held = false; if (pending) timer = setTimeout(run, 400); },
      destroy() {
        destroyed = true;
        cancel();
        table.destroy();
      },
    };
  },
};
