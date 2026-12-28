import { t, addHebrew } from '../core/i18n.js';
import he from '../i18n/he/match3.js';
import { mountMatch3 } from '../core/match3screen.js';

addHebrew(he);

export default {
  id: 'candyswap',
  added: '2026-12-27',
  get title() { return t('Candy Swap'); },
  icon: `<svg viewBox="0 0 64 64"><rect x="6" y="6" width="52" height="52" rx="14" fill="#5a2a6b"/>
    <path d="M22 32c-13-8-8-18 0-12 8-6 13 4 0 12z" fill="#e8303f" stroke="#8d1420" stroke-width="1.500"/>
    <circle cx="43" cy="23" r="9" fill="#ff8a1f" stroke="#a34f00" stroke-width="1.500"/><circle cx="43" cy="23" r="3" fill="#5a2a6b"/>
    <path d="M13 50c0-18 18-18 18 0z" fill="#2fb944" stroke="#14691f" stroke-width="1.500"/>
    <circle cx="43" cy="43" r="9" fill="#2f7bf0" stroke="#123f8a" stroke-width="1.500"/><path d="M36 40c5 5 9 5 14 0M36 46c5 5 9 5 14 0" fill="none" stroke="#fff" stroke-width="2.400" stroke-linecap="round"/></svg>`,
  info: (store) => t('Level {n}', { n: store.get('candy.level', 1) }),
  get help() {
    return t('<ul><li><b>Swipe</b> a sweet to swap it with its neighbour. Three or more of a kind in a line disappear.</li><li>The top of the screen shows what to do and how many moves you have.</li><li><b>Four</b> in a line make a sweet that clears a whole row or column. An <b>L or T</b> makes one that clears the sweets around it. <b>Five</b> in a line make a rainbow sweet: swap it with any colour to clear that colour.</li><li>Swap two of these special sweets for a bigger effect.</li><li>Clear a sweet on <b>jelly</b> to remove the jelly. Match next to <b>frosting</b> to break it. Bring <b>cherries</b> down to the arrows.</li><li>There is no timer. If the moves run out, you can take five more.</li></ul>');
  },
  mount: (root, app) => mountMatch3(root, app, { theme: 'candy', look: { board: '#4a2558', cell: '#542c64', edge: '#7d4a92' } }),
};
