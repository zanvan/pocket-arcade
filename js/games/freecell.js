import { FreeCell, randomDeal, runLength, capacity } from '../logic/freecell.js';
import { t, addHebrew } from '../core/i18n.js';
import he from '../i18n/he/freecell.js';
import { patience, fanColumn } from '../core/patience.js';
import { ASPECT } from '../core/cards.js';

addHebrew(he);

const FELT = '#0b5c8e';

export default {
  id: 'freecell',
  added: '2026-12-27',
  get title() { return t('FreeCell'); },
  icon: `<svg viewBox="0 0 64 64"><rect x="6" y="6" width="52" height="52" rx="14" fill="${FELT}"/>
    <g fill="rgba(0,0,0,.25)" stroke="rgba(0,0,0,.4)" stroke-width="1.4"><rect x="11" y="13" width="9.500" height="13.500" rx="2"/><rect x="21.800" y="13" width="9.500" height="13.500" rx="2"/></g>
    <g stroke="#10203f" stroke-width="1.400" fill="#fff"><rect x="32.700" y="13" width="9.500" height="13.500" rx="2"/><rect x="43.500" y="13" width="9.500" height="13.500" rx="2"/>
    <rect x="13" y="31" width="17" height="22" rx="3"/><rect x="34" y="31" width="17" height="22" rx="3"/></g>
    <path d="M37.450 23c-.9-1.200-3-2.100-3-3.700c0-1.900 2.400-2.100 3-.4c.6-1.700 3-1.500 3 .4c0 1.600-2.100 2.500-3 3.700zM48.250 16l2.500 3.700l-2.500 3.700l-2.500-3.700zM42.500 34.500l5 7.500l-5 7.500l-5-7.500z" fill="#c4161c"/>
    <path d="M21.500 34.500c1.600 2.700 6 4.200 6 7.500c0 3-3.900 3.200-5.200 1c.1 2 .8 3.200 1.900 4.300h-5.400c1.100-1.100 1.800-2.300 1.900-4.300c-1.300 2.200-5.200 2-5.200-1c0-3.300 4.400-4.800 6-7.500z" fill="#10203f"/></svg>`,
  info: (store) => t('Games won: {n}', { n: store.get('fc.wins', 0) }),
  get help() {
    return t('<ul><li>Build the four piles at the top right, one for each suit, from ace to king.</li><li>In the columns, put cards in going-down order with <b>red and black taking turns</b>. Any card can go to an empty column.</li><li>The four <b>free cells</b> at the top left hold one card each. The more of them are empty, the more cards you can move together.</li><li><b>Tap</b> a card to move it to a good place, or <b>drag</b> it where you want.</li><li>Every deal can be won. <b>Hint</b> looks for a way to win.</li></ul>');
  },

  mount(root, app) {
    let current = null;
    return patience(root, app, {
      key: 'fc',
      felt: FELT,
      title: (game) => t('FreeCell · deal {n}', { n: game.number }),
      deal: () => (current = new FreeCell(randomDeal(current?.number))),
      restore: (j) => (current = FreeCell.fromJSON(j)),
      wonText: (game) => t('You solved deal number {n}. Well played!', { n: game.number }),

      layout(w, h) {
        const gap = Math.max(2, w * 0.008);
        const cw = Math.floor(Math.min((w - gap * 9) / 8, (h / ASPECT) / 4.8));
        const step = Math.min(cw + gap * 4, (w - gap * 2 - cw) / 7);
        const x0 = (w - step * 7 - cw) / 2;
        const ch = cw * ASPECT;
        return { cw, ch, x: (i) => Math.round(x0 + i * step), top: 10, tab: Math.round(10 + ch + Math.max(14, ch * 0.28)), bottom: h - 10 };
      },

      view(game, L) {
        const { cells, found, tab } = game.state;
        const places = [], cards = [];
        cells.forEach((c, i) => {
          places.push({ pile: 'c' + i, x: L.x(i), y: L.top });
          if (c != null) cards.push({ c, x: L.x(i), y: L.top, up: true, pile: 'c' + i, i: 0 });
        });
        found.forEach((n, f) => {
          places.push({ pile: 'f' + f, x: L.x(4 + f), y: L.top, sign: f });
          for (let r = 0; r < n; r++) cards.push({ c: f * 13 + r, x: L.x(4 + f), y: L.top, up: true, pile: 'f' + f, i: r });
        });
        tab.forEach((col, k) => {
          places.push({ pile: 't' + k, x: L.x(k), y: L.tab });
          const ys = fanColumn(col.length, 0, L.tab, L.bottom, L.ch, 0, L.ch * 0.5);
          col.forEach((c, i) => cards.push({ c, x: L.x(k), y: ys[i], up: true, pile: 't' + k, i }));
        });
        return { places, cards };
      },

      size: (game, pile) => (pile[0] === 't' ? game.state.tab[+pile[1]].length : 1),
      lift(game, pile, i) {
        const s = game.state;
        if (pile[0] === 'c') return s.cells[+pile[1]] == null ? null : [s.cells[+pile[1]]];
        if (pile[0] !== 't') return null;
        const col = s.tab[+pile[1]];
        const n = col.length - i;
        // A run longer than any move allows can still be tapped; the drag just finds no place.
        return n >= 1 && n <= runLength(col) ? col.slice(-n) : null;
      },
      tapMove(game, pile, i) {
        const cards = i >= 0 ? this.lift(game, pile, i) : null;
        const to = cards && game.autoTarget(pile, cards.length);
        return to ? [pile, to, cards.length] : null;
      },
      refuse(game, pile, i) {
        if (pile[0] !== 't' || i < 0) return null;
        const cards = this.lift(game, pile, i);
        if (!cards) return t('Move the cards on top of it first');
        const most = capacity(game.state, null);
        return cards.length > most ? t('With these empty places, {n} cards can move together', { n: most }) : null;
      },
    });
  },
};
