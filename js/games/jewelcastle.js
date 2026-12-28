import { t, addHebrew } from '../core/i18n.js';
import he from '../i18n/he/match3.js';
import { mountMatch3 } from '../core/match3screen.js';

addHebrew(he);

export default {
  id: 'jewelcastle',
  added: '2026-12-27',
  get title() { return t('Jewel Castle'); },
  icon: `<svg viewBox="0 0 64 64"><rect x="6" y="6" width="52" height="52" rx="14" fill="#1d2550"/>
    <path d="M12 54V32h5v4h4v-4h5v5h12v-5h5v4h4v-4h5v22z" fill="#48549a"/><path d="M28 54V47a4 4 0 0 1 8 0v7z" fill="#ffcf3f"/>
    <path d="M32 9l11 9-11 15-11-15z" fill="#2878ee"/><path d="M32 9l5 9-5 15-5-15z" fill="#8fc0ff"/><path d="M21 18h22" stroke="#fff" stroke-width="1.200" opacity=".7"/></svg>`,
  info: (store) => t('Level {n}', { n: store.get('jewel.level', 1) }),
  get help() {
    return t('<ul><li><b>Swipe</b> a jewel to swap it with its neighbour. Three or more of a kind in a line disappear.</li><li>Clear the jewels on every <b>gold tile</b> to finish the level.</li><li>There is no timer and no limit on moves. Fewer moves earn more stars.</li><li><b>Four</b> in a line clear a row or column. An <b>L</b> clears the jewels around it, a <b>T</b> clears both diagonals, and <b>five</b> in a line make a rainbow jewel that clears a colour.</li><li>Match a <b>locked</b> jewel to free it. Match next to a <b>stone</b> to break it. Bring <b>keys</b> down to the arrows.</li></ul>');
  },
  mount: (root, app) => mountMatch3(root, app, { theme: 'jewel', look: { board: '#1c2347', cell: '#222a55', edge: '#4a579c' } }),
};
