import { fetchLeaderboard } from './leaderboard.js';
import { petSvg, stageOf } from '../PET PROGRESSION/pets.js';
import { esc } from '../state.js';
import { getSession } from '../ACCOUNT SETTINGS/auth.js';
import { openSignupSheet } from '../SIGN UP/signup-sheet.js';

const ROW = 60, REFRESH_MS = 45000, MEDAL = ['#dca63c', '#c0c7cf', '#c98a52'];
const hue = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);
export const avatar = (n, big = '') => `<span class="av ${big}" style="background:hsl(${hue(n)} 55% 62%)" aria-hidden="true">${esc(n[0].toUpperCase())}</span>`; // PLACEHOLDER avatar: initial
const pet = (p) => (p.pet ? `<span class="rk-pet">${petSvg(p.pet, stageOf(p.points))}</span>` : '');
const row = (p) => `<div class="rk-row${p.me ? ' mine' : ''}"><b class="rk-n">${p.rank}</b>${avatar(p.username)}<span class="rk-name">${esc(p.username)}</span>${pet(p)}<span class="rk-pts">${p.points.toLocaleString()}</span></div>`;
const podium = (top) => `<div class="podium">${[1, 0, 2].map((i) => top[i] && `<div class="pod pod${i + 1}">${pet(top[i])}${avatar(top[i].username)}<span class="rk-name">${esc(top[i].username)}</span><small>${top[i].points.toLocaleString()}</small><div class="ped" style="background:${MEDAL[i]}">${i + 1}</div></div>`).join('')}</div>`;

/** Top 100 with a podium, a windowed (virtualized) list, pull-to-refresh and a pinned row for the player. */
export function initRanking(panel, root) {
  panel.classList.add('rk-panel');
  panel.innerHTML = `<header class="rk-head"><h2>Ranking</h2><p class="note" hidden></p></header>
    <div class="rk-scroll"><div class="ptr" aria-live="polite"></div><div class="podium-host"></div><div class="vlist"><div class="vwin"></div></div></div>
    <div class="rk-me"></div>`;
  const $ = (s) => panel.querySelector(s);
  const sc = $('.rk-scroll'), vlist = $('.vlist'), vwin = $('.vwin'), ptr = $('.ptr'), note = $('.note');
  let rest = [], busy = false, raf = 0;

  const draw = () => { // render only the rows in view (+ a small buffer)
    const first = Math.max(0, Math.floor((sc.scrollTop - vlist.offsetTop) / ROW) - 3);
    const last = Math.min(rest.length, first + Math.ceil(sc.clientHeight / ROW) + 7);
    vwin.style.transform = `translateY(${first * ROW}px)`;
    vwin.innerHTML = rest.slice(first, last).map(row).join('');
  };
  const load = async () => {
    if (busy) return;
    busy = true;
    try {
      const d = await fetchLeaderboard();
      $('.podium-host').innerHTML = podium(d.top);
      rest = d.top.slice(3);
      vlist.style.height = `${rest.length * ROW}px`;
      draw();
      note.hidden = !d.demo;
      note.textContent = 'Sample leaderboard: real players appear when the backend is connected.';
      $('.rk-me').innerHTML = d.me ? row(d.me)
        : getSession() ? '' : '<div class="rk-row guest"><span class="rk-name">Sign up to join the ranking</span><button class="btn" data-signup type="button">Sign Up</button></div>';
    } catch {
      note.hidden = false;
      note.textContent = 'Couldn’t refresh. Pull down to try again.';
    } finally { busy = false; }
  };

  sc.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); }, { passive: true });
  let y0 = null, dy = 0;
  sc.addEventListener('touchstart', (e) => { y0 = sc.scrollTop === 0 ? e.touches[0].clientY : null; dy = 0; }, { passive: true });
  sc.addEventListener('touchmove', (e) => {
    if (y0 == null) return;
    dy = Math.max(0, e.touches[0].clientY - y0);
    ptr.style.height = `${Math.min(dy / 2, 60)}px`;
    ptr.textContent = dy > 120 ? 'Release to refresh' : 'Pull to refresh';
  }, { passive: true });
  sc.addEventListener('touchend', async () => {
    if (y0 == null) return;
    if (dy > 120) { ptr.textContent = 'Refreshing…'; await load(); }
    ptr.style.height = '0'; ptr.textContent = ''; y0 = null; dy = 0;
  });
  panel.addEventListener('click', (e) => { if (e.target.closest('[data-signup]')) openSignupSheet(root, { onDone: () => {} }); });

  setInterval(() => { if (!panel.hidden) load(); }, REFRESH_MS);
  for (const ev of ['cataquest:points', 'cataquest:pet', 'cataquest:session']) document.addEventListener(ev, load);
  load();
  return { refresh: load };
}
