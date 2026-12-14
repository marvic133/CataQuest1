import { icons } from './LOCATION PINS/icons.js';
import { initMap } from './OVERVIEW OF THE MAP/map.js';
import { initSpotSheet } from './LOCATION DESCRIPTION/spot-sheet.js';
import { initSearch } from './SEARCH BAR/search.js';
import { initCategories } from './CATEGORY/categories.js';
import { initRanking } from './RANKINGS/ranking.js';
import { initMe } from './PROFILE/me.js';
import { getPet, openPetPicker, watchGrowth } from './PET PROGRESSION/pets.js';
import { getSession } from './ACCOUNT SETTINGS/auth.js';

const TABS = [
  { id: 'explore', label: 'Explore' },
  { id: 'ranking', label: 'Ranking' },
  { id: 'me', label: 'Me' }
];

/** Three-tab shell. Panels stay in the DOM so the map is never re-created. */
export function mountShell(root) {
  const shell = Object.assign(document.createElement('div'), { className: 'shell' });
  shell.innerHTML = `
    <div class="panels">
      ${TABS.map((t) => `<section class="panel" id="p-${t.id}" role="tabpanel" ${t.id === 'explore' ? '' : 'hidden'}></section>`).join('')}
    </div>
    <nav class="nav" role="tablist" aria-label="Main">
      <div class="pill" aria-hidden="true"></div>
      ${TABS.map((t, i) => `<button role="tab" id="t-${t.id}" aria-controls="p-${t.id}" aria-selected="${i === 0}">${icons[t.id]}<span>${t.label}</span></button>`).join('')}
    </nav>`;
  root.append(shell);
  const $ = (s) => shell.querySelector(s);

  let mapHandle = null;
  const me = initMe($('#p-me'), root, () => mapHandle?.spots ?? []);
  const ranking = initRanking($('#p-ranking'), root);
  initMap($('#p-explore')).then((h) => {
    mapHandle = h;
    if (!h) return;
    initSpotSheet($('#p-explore'), root, h);
    initSearch($('#p-explore'), h);
    initCategories($('#p-explore'), h);
    document.addEventListener('cataquest:spot-close', h.deselect);
    me.refresh(); // stamps need the spot names
  });

  watchGrowth(root);
  const pickIfNeeded = () => { if (getSession() && !getPet()) setTimeout(() => openPetPicker(root), 400); };
  pickIfNeeded();
  document.addEventListener('cataquest:session', pickIfNeeded);

  const tabs = [...shell.querySelectorAll('[role=tab]')];
  tabs.forEach((tab, i) => tab.addEventListener('click', () => {
    navigator.vibrate?.(8); // haptic-like feedback where supported
    tabs.forEach((t, j) => {
      t.setAttribute('aria-selected', j === i);
      shell.querySelector(`#${t.getAttribute('aria-controls')}`).hidden = j !== i;
    });
    if (i === 0) mapHandle?.resize(); // the map stays alive while hidden
    if (i === 1) ranking.refresh();
    if (i === 2) me.refresh();
    $('.pill').style.transform = `translateX(${i * 100}%)`;
  }));
}
