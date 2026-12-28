import { t, addHebrew } from '../core/i18n.js';
import he from '../i18n/he/mahjong.js';
import { el } from '../core/ui.js';
import { mountPairs } from './mahjong-pairs.js';
import { mountThrees } from './mahjong-threes.js';
import { mountConnect } from './mahjong-connect.js';

addHebrew(he);

// The ways to play. Each keeps its own level and its own unfinished board under `key`.
const MODES = [
  { id: 'classic', key: 'mj', name: () => t('Classic'), mount: (root, app) => mountPairs(root, app, { set: 'classic', key: 'mj', streaks: false }) },
  { id: 'big', key: 'mjb', name: () => t('Big tiles'), mount: (root, app) => mountPairs(root, app, { set: 'big', key: 'mjb', streaks: true }),
    help: () => t('Large tiles on smaller boards. The rules are the same as in Classic.') },
  { id: 'threes', key: 'mj3', name: () => t('Threes'), mount: mountThrees,
    help: () => t('Tap any uncovered tile to move it to the tray. Three the same disappear. Do not let the tray fill up.') },
  { id: 'connect', key: 'mjc', name: () => t('Connect'), mount: mountConnect,
    help: () => t('Tap two tiles with the same picture. They go when a line with at most two turns can join them without crossing another tile.') },
];
const modeOf = (store) => MODES.find((m) => m.id === store.get('mj.mode', 'classic')) || MODES[0];

export default {
  id: 'mahjong',
  get title() { return t('Mahjong'); },
  icon: `<svg viewBox="0 0 64 64"><rect x="6" y="6" width="52" height="52" rx="14" fill="#232a44"/>
    <rect x="13" y="19" width="24" height="31" rx="5" fill="#2f8a63"/><rect x="13" y="19" width="21" height="28" rx="4.5" fill="#f6efd8"/>
    <g fill="#c62d2d"><circle cx="20" cy="27" r="3"/><circle cx="27" cy="27" r="3"/><circle cx="20" cy="38" r="3"/><circle cx="27" cy="38" r="3"/></g>
    <rect x="27" y="13" width="24" height="31" rx="5" fill="#2f8a63"/><rect x="27" y="13" width="21" height="28" rx="4.5" fill="#fffaf0" stroke="#d8cfae" stroke-width="1"/>
    <g fill="#17803d"><rect x="32" y="18" width="4" height="9" rx="2"/><rect x="39" y="18" width="4" height="9" rx="2"/><rect x="35.5" y="28" width="4" height="9" rx="2" fill="#c62d2d"/></g></svg>`,
  info: (store) => { const m = modeOf(store); return `${m.name()} · ${t('Level {n}', { n: store.get(m.key + '.level', 1) })}`; },
  get help() {
    return t(`<p>There are four ways to play. Choose one at the top.</p><ul><li><b>Classic</b> and <b>Big tiles</b>: tap two free tiles with the same picture. A tile is free when nothing lies on top of it and its left or right side is open. Every flower matches any other flower, and every season any other season.</li><li><b>Threes</b>: collect three tiles of a kind in the tray.</li><li><b>Connect</b>: join two tiles of a kind with a line that turns at most twice.</li></ul><p>There is no timer. Stuck? Use <b>Hint</b>, <b>Undo</b> or <b>Shuffle</b>.</p>`);
  },

  mount(root, app) {
    let inst = null;
    let buttons = [];
    const top = el('div', 'wg-mode mj-modes');
    const seg = el('div', 'seg');
    top.append(seg);
    const body = el('div', 'game-body');
    root.append(top, body);

    // Each way to play adds its own buttons to the top bar, so they go when it goes.
    const modeApp = { ...app, action: (...args) => { const b = app.action(...args); buttons.push(b); return b; } };

    function open(mode) {
      inst?.destroy();
      buttons.forEach((b) => b.remove());
      buttons = [];
      body.replaceChildren();
      app.store.set('mj.mode', mode.id);
      [...seg.children].forEach((b) => b.classList.toggle('on', b.dataset.id === mode.id));
      inst = mode.mount(body, modeApp);
      if (!mode.help || app.store.get('seen:mj:' + mode.id, false)) return;
      app.store.set('seen:mj:' + mode.id, true);
      const p = el('p');
      p.textContent = mode.help();
      app.modal({ title: mode.name(), html: p.outerHTML, buttons: [{ label: t('Play'), value: true, primary: true }] });
    }

    for (const mode of MODES) {
      const b = el('button');
      b.dataset.id = mode.id;
      b.textContent = mode.name();
      b.addEventListener('click', () => {
        if (b.classList.contains('on')) return;
        app.sfx('tap');
        open(mode);
      });
      seg.append(b);
    }
    open(modeOf(app.store));

    return { destroy() { inst?.destroy(); } };
  },
};
