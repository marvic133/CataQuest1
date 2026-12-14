// Real-time location: friendly explainer first, then the browser prompt. The map works without it.
import { state } from '../state.js';

const FLAG = 'cataquest.locExplained';
const seen = () => { try { return localStorage.getItem(FLAG); } catch { return null; } };
const remember = () => { try { localStorage.setItem(FLAG, '1'); } catch { /* ignore */ } };

export function initLocation(map, maplibregl, panel) {
  // Native blue dot + accuracy circle + heading; its own button is hidden, ours triggers it.
  const geo = new maplibregl.GeolocateControl({
    positionOptions: { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 },
    trackUserLocation: true, showAccuracyCircle: true, showUserHeading: true
  });
  map.addControl(geo, 'top-right');

  const btn = Object.assign(document.createElement('button'), { className: 'loc-btn', type: 'button' });
  btn.setAttribute('aria-label', 'Show my location');
  btn.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12,2 19,21 12,17 5,21"/></svg>';
  const toast = Object.assign(document.createElement('div'), { className: 'toast', hidden: true });
  toast.setAttribute('role', 'status');
  panel.append(btn, toast);

  const say = (msg, retry) => {
    toast.replaceChildren(Object.assign(document.createElement('span'), { textContent: msg }));
    if (retry) toast.append(Object.assign(document.createElement('button'), { className: 'link-btn', type: 'button', textContent: 'Try again', onclick: start }));
    toast.hidden = false;
  };
  const start = () => {
    toast.hidden = true;
    if (navigator.geolocation) geo.trigger();
    else say('This browser can’t share your location. You can still browse the map.', false);
  };
  geo.on('error', (e) => say(e.code === 1
    ? 'Location is blocked. Allow it in your browser settings, then try again.'
    : 'Can’t find you right now. Check your signal and try again.', true));
  geo.on('geolocate', (e) => {
    toast.hidden = true;
    state.user = [e.coords.longitude, e.coords.latitude];
    document.dispatchEvent(new CustomEvent('cataquest:location'));
  });

  btn.addEventListener('click', () => {
    if (seen()) return start();
    const scrim = Object.assign(document.createElement('div'), { className: 'scrim' });
    scrim.innerHTML = `<section class="sheet" role="dialog" aria-modal="true" aria-labelledby="cq-loc">
      <h2 id="cq-loc">Find yourself on the map</h2>
      <p>CataQuest shows where you are so you can see how close each spot is. Your browser will ask for permission next. You can keep browsing without it.</p>
      <button class="btn" data-ok type="button">Allow location</button>
      <button class="link-btn" data-no type="button">Not now</button></section>`;
    panel.append(scrim);
    scrim.querySelector('[data-ok]').focus();
    const done = (go) => { scrim.remove(); if (go) { remember(); start(); } };
    scrim.querySelector('[data-ok]').onclick = () => done(true);
    scrim.querySelector('[data-no]').onclick = () => done(false);
  });
  return () => btn.click(); // lets other features ask for location
}
