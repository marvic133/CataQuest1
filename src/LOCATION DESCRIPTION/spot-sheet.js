import { state, inBounds, km, esc } from '../state.js';
import { getSession } from '../ACCOUNT SETTINGS/auth.js';
import { openSignupSheet } from '../SIGN UP/signup-sheet.js';
import { createDirections } from '../OVERVIEW OF THE MAP/directions.js';
import { SPOT_POINTS } from '../config.js';
import { hasCaptured } from '../ACHIEVEMENTS/points.js';
import { openCapture } from './capture.js';

const emit = (n) => document.dispatchEvent(new CustomEvent(n));
const CAM = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';

/** Bottom sheet (half <-> full height) opened by tapping a pin or choosing a spot in search. */
export function initSpotSheet(panel, root, h) {
  const dir = createDirections(h);
  const el = Object.assign(document.createElement('section'), { className: 'spot-sheet' });
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Spot details');
  panel.append(el);
  let spot = null, mode = 'driving', route = null, level = 'closed', lastAt = 0, lastFrom = null, failed = false;
  const setLevel = (l) => { level = l; el.className = `spot-sheet ${l}`; el.style.transform = ''; };

  const popup = (title, text, actions) => {
    const scrim = Object.assign(document.createElement('div'), { className: 'scrim' });
    const box = Object.assign(document.createElement('section'), { className: 'sheet' });
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.append(Object.assign(document.createElement('h2'), { textContent: title }), Object.assign(document.createElement('p'), { textContent: text }));
    for (const [label, cls, fn] of actions) box.append(Object.assign(document.createElement('button'), { type: 'button', className: cls, textContent: label, onclick: () => { scrim.remove(); fn?.(); } }));
    scrim.append(box);
    panel.append(scrim);
    box.querySelector('button').focus();
  };
  const camera = () => {
    if (!getSession()) {
      return popup('Sign up to start earning points', 'Guests can browse the map, but only signed-in players earn points.',
        [['Sign Up', 'btn', () => openSignupSheet(root, { onDone: () => {} })], ['Maybe later', 'link-btn']]);
    }
    if (!spot.test && !spot.id?.startsWith('test-') && hasCaptured(spot.id)) return popup('Already captured', 'You already earned the points for this spot.', [['Got it', 'btn']]);
    if (!spot.referencePhoto) return popup('Challenge not ready', 'This spot’s reference photo hasn’t been added yet.', [['Got it', 'btn']]);
    openCapture(root, spot);
  };

  const eta = () => {
    const t = el.querySelector('.eta');
    if (!t || !spot) return;
    t.replaceChildren();
    const to = [spot.lng, spot.lat];
    if (route) t.textContent = `${(route.distance / 1000).toFixed(1)} km · about ${Math.max(1, Math.round(route.duration / 60))} min ${mode === 'walking' ? 'on foot' : 'by road'}`;
    else if (!state.user) t.textContent = 'Turn on location to see distance and directions.';
    else if (!inBounds(state.user)) {
      t.textContent = 'This spot is on Catanduanes, and you’re outside the island. ';
      t.append(Object.assign(document.createElement('button'), { className: 'link-btn', type: 'button', textContent: 'Preview location', onclick: () => h.map.flyTo({ center: to, zoom: 14 }) }));
    } else t.textContent = failed ? 'Couldn’t load directions. Check your connection and try again.' : `About ${km(state.user, to).toFixed(1)} km away`;
  };

  const go = async (fit = false) => {
    const s = spot;
    if (!s) return;
    if (!state.user || !inBounds(state.user)) { route = null; dir.clear(); return eta(); }
    lastAt = Date.now(); lastFrom = state.user; failed = false;
    const r = await dir.route(state.user, [s.lng, s.lat], mode, fit);
    if (s !== spot) return;
    route = r; failed = !r; eta();
  };

  const render = () => {
    const n = spot.photos.length;
    el.innerHTML = `<div class="grab" aria-hidden="true"><i></i></div>
      <button class="x link-btn" type="button" aria-label="Close">✕</button>
      <h2 class="hd">${esc(spot.name)}</h2>
      <div class="body">
        <div class="car">${n ? spot.photos.map((u) => `<img src="${esc(u)}" loading="lazy" alt="${esc(spot.name)}">`).join('') : '<div class="ph">Photos coming soon</div>'}</div>
        ${n > 1 ? `<div class="dots">${spot.photos.map((_, i) => `<i${i ? '' : ' class="on"'}></i>`).join('')}</div>` : ''}
        <p><span class="tag">${esc(spot.category)}</span> ${esc(spot.municipality)} · <b>+${SPOT_POINTS.toLocaleString()} pts</b></p>
        <p>${esc(spot.description)}</p>
        <p>Estimated budget: <b>${esc(spot.budget)}</b><small>Covers all expenses for one day</small></p>
        <p class="eta" role="status"></p>
        <div class="row"><button class="btn" data-a="dir" type="button">Directions</button>
          <button class="btn alt" data-a="cam" type="button" aria-label="Capture challenge">${CAM}</button></div>
        <div class="modes" role="group" aria-label="Travel mode">
          <button data-m="driving" aria-pressed="true" type="button">Drive</button><button data-m="walking" aria-pressed="false" type="button">Walk</button></div>
      </div>`;
    const car = el.querySelector('.car'), dots = el.querySelectorAll('.dots i');
    if (dots.length) car.addEventListener('scroll', () => {
      const i = Math.round(car.scrollLeft / car.clientWidth);
      dots.forEach((d, j) => d.classList.toggle('on', j === i));
    }, { passive: true });
    eta();
  };

  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.classList.contains('x')) emit('cataquest:spot-close');
    else if (b.dataset.a === 'cam') camera();
    else if (b.dataset.a === 'dir') { if (state.user) { go(false); setLevel('peek'); } else h.locate(); }
    else if (b.dataset.m) {
      mode = b.dataset.m;
      el.querySelectorAll('[data-m]').forEach((x) => x.setAttribute('aria-pressed', x === b));
      go(true);
    }
  });

  // Drag the handle or title between full / half / peek (name only). Only the X button closes the sheet,
  // so the selected spot and its route stay on the map while you check directions.
  const ORDER = ['peek', 'half', 'full'], PEEK = 100;
  el.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.grab, .hd')) return;
    const full = el.offsetHeight, at = { full: 0, half: full * 0.46, peek: full - PEEK };
    const y0 = e.clientY;
    let dy = 0;
    el.style.transition = 'none';
    el.setPointerCapture(e.pointerId);
    const move = (m) => { dy = m.clientY - y0; el.style.transform = `translateY(${Math.min(full - PEEK, Math.max(0, at[level] + dy))}px)`; };
    const up = () => {
      el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
      el.style.transition = '';
      const i = ORDER.indexOf(level);
      if (dy < -40) setLevel(ORDER[Math.min(2, i + 1)]);
      else if (dy > 40) setLevel(ORDER[Math.max(0, i - 1)]);
      else if (Math.abs(dy) < 8 && level === 'peek') setLevel('half'); // tap the name to bring it back up
      else setLevel(level);
    };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  });

  document.addEventListener('cataquest:spot-selected', (e) => {
    spot = e.detail; route = null; failed = false;
    dir.clear(); render(); setLevel('half'); go(true);
  });
  document.addEventListener('cataquest:spot-deselected', () => { setLevel('closed'); dir.clear(); spot = null; route = null; });
  // Re-route as the user moves, throttled to save battery and the free server.
  document.addEventListener('cataquest:location', () => {
    if (!spot) return;
    const now = Date.now();
    if (now - lastAt > 5000 && (!route || (now - lastAt > 20000 && km(lastFrom, state.user) > 0.06))) go(!route);
  });
}
