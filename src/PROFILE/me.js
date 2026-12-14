import { getSession, changeUsername, changePassword, logOut } from '../ACCOUNT SETTINGS/auth.js';
import { progress, markVisited } from '../ACHIEVEMENTS/points.js';
import { PETS, getPet, growth, petSvg, openPetPicker } from '../PET PROGRESSION/pets.js';
import { fetchLeaderboard } from '../RANKINGS/leaderboard.js';
import { avatar } from '../RANKINGS/ranking.js';
import { esc } from '../state.js';
import { openSignupSheet } from '../SIGN UP/signup-sheet.js';
import { openForm } from '../ACCOUNT SETTINGS/settings.js';
import { THEMES, getTheme, applyTheme } from '../THEME/theme.js';

const MILESTONES = [[1, 'First Catch'], [5, 'Explorer'], [10, 'Adventurer'], [20, 'Island Hopper'], [30, 'Master of Catanduanes']];

const themes = () => `<h3>Theme</h3><div class="swatches" role="radiogroup" aria-label="Theme">${Object.entries(THEMES).map(([id, t]) =>
  `<button class="sw" type="button" role="radio" data-t="${id}" aria-checked="${id === getTheme()}" aria-label="${t.name}" title="${t.name}" style="--c:${t.c};--s:${t.s}"></button>`).join('')}</div>`;

/** Me tab: profile, pet progress, stamps, visited list, theme and account settings. Guests see a sign-up card. */
export function initMe(panel, root, getSpots) {
  const signedIn = (s) => {
    const p = progress(), spots = getSpots(), got = Object.keys(p.captured), kind = getPet(), g = growth(p.points);
    const seen = (p.visited ?? []).map((id) => spots.find((x) => x.id === id)).filter(Boolean);
    return `<header class="me-head">${avatar(s.username, 'big')}<div><h2>${esc(s.username)}</h2>
        <p>Rank <b class="me-rank">…</b> · <b>${p.points.toLocaleString()}</b> points</p></div></header>
      ${kind ? `<div class="card pet-card"><div class="pet-art">${petSvg(kind, g.i)}</div><div><b>${esc(g.name)}</b> · ${esc(PETS[kind])}
          <div class="meter"><i style="width:${g.pct}%"></i></div><small>${g.next ? `${g.toGo.toLocaleString()} points to ${esc(g.next)}` : 'Max form reached!'}</small></div></div>`
        : '<div class="card"><p><b>Choose your pet</b></p><button class="btn" data-a="pet" type="button">Choose</button></div>'}
      <h3>Stamps <small>${got.length} / ${spots.length}</small></h3>
      <div class="badges">${MILESTONES.map(([n, name]) => `<span class="badge${got.length >= n ? '' : ' off'}">${name}</span>`).join('')}</div>
      <div class="stamps">${spots.map((x, i) => (p.captured[x.id]
        ? `<div class="stamp got" style="--r:${((i * 7) % 11) - 5}deg">${esc(x.name)}</div>` : '<div class="stamp" aria-label="Not captured yet">?</div>')).join('')}</div>
      <h3>Visited <small>${seen.length}</small></h3>
      ${seen.length ? `<ul class="vis">${seen.map((x) => `<li>${esc(x.name)} <small>${esc(x.municipality)}</small></li>`).join('')}</ul>` : '<p class="note">Spots you open on the map show up here.</p>'}
      ${themes()}
      <h3>Account</h3><div class="acct">
        <button class="btn" data-a="user" type="button">Change username</button><button class="btn" data-a="pass" type="button">Change password</button>
        <button class="btn" data-a="switch" type="button">Switch account</button><button class="btn" data-a="out" type="button">Log out</button></div>`;
  };

  const render = () => {
    const s = getSession();
    panel.innerHTML = s ? signedIn(s)
      : `<h2>Me</h2><div class="card"><p><b>Sign up to save your progress</b></p><button class="btn" data-a="signup" type="button">Sign Up</button></div>${themes()}`;
    if (s) fetchLeaderboard().then((d) => { const el = panel.querySelector('.me-rank'); if (el && d.me) el.textContent = `#${d.me.rank}`; });
  };

  panel.addEventListener('click', (e) => {
    const sw = e.target.closest('.sw');
    if (sw) {
      applyTheme(sw.dataset.t);
      panel.querySelectorAll('.sw').forEach((b) => b.setAttribute('aria-checked', b === sw));
      return;
    }
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'signup') openSignupSheet(root, { onDone: () => {} });
    else if (a === 'pet') openPetPicker(root);
    else if (a === 'user') openForm(root, 'Change username', [['username', 'New username', 'text', 'username']], (d) => changeUsername(d.username));
    else if (a === 'pass') openForm(root, 'Change password', [['current', 'Current password', 'password', 'current-password'], ['next', 'New password', 'password', 'new-password']], (d) => changePassword(d.current, d.next));
    else if (a === 'switch') { logOut(); openSignupSheet(root, { onDone: () => {} }); }
    else if (a === 'out') logOut();
  });
  for (const ev of ['cataquest:session', 'cataquest:points', 'cataquest:pet']) document.addEventListener(ev, render);
  document.addEventListener('cataquest:spot-selected', (e) => { if (getSession()) markVisited(e.detail.id); });
  render();
  return { refresh: render };
}
