// The screen shared by Solitaire and FreeCell: table, undo, hint, automatic finish, saving, win.
//
// spec: key (storage prefix), felt (color), deal() → new game, restore(json) → game | null,
//   layout, view(game, L), lift(game, pile, i) → cards | null, tapMove(game, pile, i) → move | null,
//   refuse(game, pile, i) → why a tap did nothing (optional), options(body) for the New game
//   dialog, wonText(game), title(game)
import { t } from './i18n.js';
import { el, ICONS } from './ui.js';
import { cardTable } from './cardtable.js';

export function patience(root, app, spec) {
  let game = null;
  let line = null;               // the rest of a winning line that a hint found
  let busy = false;              // the automatic finish is running, or a hint is being worked out
  let won = false;
  let destroyed = false;
  let timers = [];

  const stage = el('div', 'stage felt');
  stage.style.background = spec.felt;
  const finishBtn = el('button', 'pill primary felt-btn', t('Finish'));
  finishBtn.addEventListener('click', () => { app.sfx('tap'); finish(); });
  root.append(stage);
  const hintBtn = app.action(ICONS.hint, t('Hint'), hint);
  const undoBtn = app.action(ICONS.undo, t('Undo'), undo);
  app.action(ICONS.plus, t('New game'), newDialog);

  const table = cardTable(stage, {
    layout: spec.layout,
    view: (L) => spec.view(game, L),
    touch: () => busy || won,
    lift: (pile, i) => spec.lift(game, pile, i),
    canDrop: (from, n, to) => game.canMove(from, to, n),
    drop: (from, n, to) => play([from, to, n]),
    tap(pile, i) {
      const m = spec.tapMove(game, pile, i);
      if (m) { play(m); return; }
      const cards = i >= 0 ? spec.lift(game, pile, i) : null;
      app.sfx('bump');
      if (cards) table.shake(cards);
      const why = spec.refuse?.(game, pile, i);
      if (why) app.toast(why, 2200);
    },
  });
  stage.append(finishBtn);

  function later(fn, ms) {
    const id = setTimeout(() => { timers = timers.filter((x) => x !== id); if (!destroyed) fn(); }, ms);
    timers.push(id);
  }

  const save = () => app.store.set(spec.key + '.save', game.toJSON());

  function refresh() {
    undoBtn.disabled = busy || won || !game.moves.length;
    hintBtn.disabled = busy || won;
    finishBtn.style.display = !busy && !won && game.canFinish() ? '' : 'none';
    app.setTitle(spec.title(game));
  }

  // Keeps the found line while the player follows it.
  function follow(m) {
    if (line && String(line[0].slice(0, 3)) === String(m.slice(0, 3))) line.shift();
    else line = null;
  }

  function play(m) {
    if (busy || won || !game.play(m)) { table.sync(); return; }
    follow(m);
    table.noGlow();
    app.sfx(m[1]?.[0] === 'f' ? 'pop' : 'move');
    app.haptic(8);
    step();
  }

  // After every move: send safe cards up one by one, then see where the game stands.
  function step() {
    table.sync();
    if (game.playSafe?.()) {
      follow(game.moves[game.moves.length - 1]);
      busy = true;
      refresh();
      later(() => { busy = false; app.sfx('pop'); step(); }, 110);
      return;
    }
    save();
    if (game.won()) { win(); return; }
    refresh();
    if (game.anyMove && !game.anyMove()) later(stuck, 400);
  }

  function undo() {
    if (busy || won || !game.undo()) return;
    line = null;
    table.noGlow();
    table.sync();
    save();
    refresh();
  }

  function finish() {
    if (busy || won) return;
    busy = true;
    table.noGlow();
    refresh();
    (function next() {
      const m = game.finishMove();
      if (!m || !game.play(m)) { busy = false; table.sync(); step(); return; }
      if (m[0] !== 'd') app.sfx('move');
      table.sync();
      if (game.won()) { busy = false; step(); return; }
      later(next, m[0] === 'd' ? 45 : 75);
    })();
  }

  function hint() {
    if (busy || won) return;
    if (line?.length) { showMove(line[0]); return; }
    busy = true;
    refresh();
    app.toast(t('Looking for a good move…'), 1500);
    // Let the message appear before the search holds the screen.
    later(() => {
      try { line = game.solve({ nodes: 40000, ms: 1500 }); } catch (err) { console.error(err); line = null; }
      busy = false;
      refresh();
      if (line?.length) { app.toast(t('Hint: move the glowing card'), 1800); showMove(line[0]); return; }
      const m = game.usefulMove?.();
      if (m) showMove(m);
      app.toast(t('No sure way to win found from here. Undo may help.'), 3000);
    }, 60);
  }

  function showMove(m) {
    app.sfx('select');
    if (m[0] === 'd') { table.glow([], ['s']); return; }
    const size = spec.size(game, m[0]);
    table.glow(spec.lift(game, m[0], size - m[2]) || [], [m[1]]);
  }

  async function stuck() {
    if (won || busy) return;
    app.sfx('bump');
    const v = await app.modal({
      title: t('No more moves'),
      html: `<p style="text-align:center">${t('No card can move. Undo a few moves or start this deal again.')}</p>`,
      buttons: [{ label: t('Start again'), value: 'again' }, { label: t('Undo'), value: 'undo', primary: true }],
    });
    if (destroyed) return;
    if (v === 'undo') undo();
    else if (v === 'again') again();
  }

  function win() {
    won = true;
    refresh();
    app.store.set(spec.key + '.wins', app.store.get(spec.key + '.wins', 0) + 1);
    app.store.del(spec.key + '.save');
    app.sfx('win');
    app.haptic(40);
    later(async () => {
      const v = await app.modal({
        title: t('You win!'),
        html: `<p style="text-align:center">${spec.wonText(game)}</p><p style="text-align:center">${t('Games won: {n}', { n: app.store.get(spec.key + '.wins', 1) })}</p>`,
        buttons: [{ label: t('Close'), value: false }, { label: t('New game'), value: true, primary: true }],
      });
      if (!destroyed && v) start(spec.deal());
    }, 700);
  }

  function start(g, animate = true) {
    timers.forEach(clearTimeout);
    timers = [];
    game = g;
    line = null;
    busy = false;
    won = false;
    if (animate) {
      table.gather(table.size.w / 2, table.size.h);
      table.sync(true, { stagger: 0.012, time: 0.26 });
      app.sfx('rotate');
    } else table.sync(false);
    save();
    refresh();
  }

  function again() {
    const j = game.toJSON();
    start(spec.restore({ ...j, moves: [] }));
  }

  async function newDialog() {
    const v = await app.modal({
      title: t('New game'),
      html: spec.optionsHtml?.() || `<p style="text-align:center">${t('Deal new cards, or play this deal again from the start?')}</p>`,
      buttons: [{ label: t('Same cards'), value: 'again' }, { label: t('New deal'), value: 'new', primary: true }],
      onOpen: spec.onOptions,
    });
    if (destroyed || !v) return;
    if (v === 'again') again();
    else start(spec.deal());
  }

  // A saved game comes back as it was; anything unreadable gives a new deal.
  const saved = spec.restore(app.store.get(spec.key + '.save', null));
  game = saved || spec.deal();
  save();
  refresh();

  return {
    destroy() {
      destroyed = true;
      timers.forEach(clearTimeout);
      table.destroy();
    },
  };
}

// Card places down a column: closer together when the column is long.
export function fanColumn(n, faceDown, y, bottom, ch, downStep, upStep) {
  const want = (n > faceDown ? faceDown * downStep + (n - 1 - faceDown) * upStep : (n - 1) * downStep);
  const k = Math.min(1, Math.max(0.1, (bottom - y - ch) / Math.max(1, want)));
  const out = [];
  for (let i = 0; i < n; i++) { out.push(y); y += (i < faceDown ? downStep : upStep) * k; }
  return out;
}
