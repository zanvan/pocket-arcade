import { Solitaire, randomWinnable } from '../logic/solitaire.js';
import { t, addHebrew } from '../core/i18n.js';
import he from '../i18n/he/solitaire.js';
import { patience, fanColumn } from '../core/patience.js';
import { ASPECT } from '../core/cards.js';

addHebrew(he);

const FELT = '#14803c';

export default {
  id: 'solitaire',
  added: '2026-12-27',
  get title() { return t('Solitaire'); },
  icon: `<svg viewBox="0 0 64 64"><rect x="6" y="6" width="52" height="52" rx="14" fill="${FELT}"/>
    <g stroke="#10203f" stroke-width="1.6"><rect x="12" y="15" width="19" height="27" rx="3.5" fill="#2f7fd8"/><rect x="20" y="19" width="19" height="27" rx="3.5" fill="#fff"/><rect x="31" y="23" width="20" height="28" rx="3.5" fill="#fff"/></g>
    <text x="22" y="30" font-family="system-ui,sans-serif" font-weight="800" font-size="10" fill="#10203f">K</text>
    <text x="33.5" y="34" font-family="system-ui,sans-serif" font-weight="800" font-size="11" fill="#c4161c">A</text>
    <path d="M41 48c-1.6-2.1-6-4-6-7.300c0-3.700 4.800-4.200 6-.8c1.200-3.400 6-2.900 6 .8c0 3.300-4.400 5.200-6 7.300z" fill="#c4161c"/></svg>`,
  info: (store) => t('Games won: {n}', { n: store.get('sol.wins', 0) }),
  get help() {
    return t('<ul><li>Build the four piles at the top, one for each suit, from ace to king.</li><li>In the columns, put cards in going-down order with <b>red and black taking turns</b>. Only a king can go to an empty column.</li><li>Tap the pack at the top to turn over new cards.</li><li><b>Tap</b> a card to move it to a good place, or <b>drag</b> it where you want.</li><li>Every deal can be won. <b>Hint</b> looks for a way to win.</li></ul>');
  },

  mount(root, app) {
    let draw = app.store.get('sol.draw', 1) === 3 ? 3 : 1;
    let current = null;
    return patience(root, app, {
      key: 'sol',
      felt: FELT,
      title: () => t('Solitaire'),
      deal: () => (current = new Solitaire(randomWinnable(draw, current?.seed), draw)),
      restore: (j) => (current = Solitaire.fromJSON(j)),
      wonText: () => t('All the cards are home. Well played!'),

      layout(w, h) {
        const gap = Math.max(3, w * 0.012);
        const cw = Math.floor(Math.min((w - gap * 8) / 7, (h / ASPECT) / 4.4));
        const step = Math.min(cw + gap * 4, (w - gap * 2 - cw) / 6);
        const x0 = (w - step * 6 - cw) / 2;
        const ch = cw * ASPECT;
        return { cw, ch, x: (i) => Math.round(x0 + i * step), top: 10, tab: Math.round(10 + ch + Math.max(12, ch * 0.2)), bottom: h - 10 };
      },

      view(game, L) {
        const { stock, waste, found, tab } = game.state;
        const places = [0, 1, 2, 3].map((f) => ({ pile: 'f' + f, x: L.x(f), y: L.top, sign: f }));
        places.push({ pile: 's', x: L.x(6), y: L.top, sign: waste.length || stock.length ? 'turn' : null });
        const cards = [];
        stock.forEach((c, i) => cards.push({ c, x: L.x(6), y: L.top, up: false, pile: 's', i }));
        // The last cards of the waste lie side by side; only the top one can be played.
        const shown = Math.min(game.draw, waste.length);
        const fan = L.cw * 0.42;
        waste.forEach((c, i) => {
          const back = Math.min(shown - 1, waste.length - 1 - i);
          cards.push({ c, x: L.x(5) - back * fan, y: L.top, up: true, pile: 'w', i, side: back > 0 });
        });
        found.forEach((f, k) => f.forEach((c, i) => cards.push({ c, x: L.x(k), y: L.top, up: true, pile: 'f' + k, i })));
        tab.forEach(({ down, up }, k) => {
          places.push({ pile: 't' + k, x: L.x(k), y: L.tab });
          const ys = fanColumn(down.length + up.length, down.length, L.tab, L.bottom, L.ch, L.ch * 0.18, L.ch * 0.48);
          [...down, ...up].forEach((c, i) => cards.push({ c, x: L.x(k), y: ys[i], up: i >= down.length, pile: 't' + k, i }));
        });
        return { places, cards };
      },

      size(game, pile) {
        const s = game.state, n = +pile[1];
        return pile === 'w' ? s.waste.length : pile[0] === 'f' ? s.found[n].length : s.tab[n].down.length + s.tab[n].up.length;
      },
      lift: (game, pile, i) => game.run(pile, i),
      tapMove(game, pile, i) {
        if (pile === 's') return ['d'];
        const cards = i >= 0 ? game.run(pile, i) : null;
        if (!cards || pile[0] === 'f') return null;
        const to = game.autoTarget(pile, cards.length);
        return to && [pile, to, cards.length];
      },

      optionsHtml: () => `<p style="text-align:center">${t('Cards to turn over each time')}</p>
        <div style="display:flex;justify-content:center"><div class="seg">${[1, 3].map((n) => `<button data-n="${n}" style="padding:11px 26px;font-size:17px" class="${n === draw ? 'on' : ''}">${n}</button>`).join('')}</div></div>
        <p style="font-size:13px;margin-top:12px;text-align:center">${t('Three is harder. The choice counts from the next new deal.')}</p>`,
      onOptions(body) {
        body.querySelectorAll('[data-n]').forEach((b) => b.addEventListener('click', () => {
          draw = +b.dataset.n;
          app.store.set('sol.draw', draw);
          body.querySelectorAll('[data-n]').forEach((x) => x.classList.toggle('on', x === b));
        }));
      },
    });
  },
};
