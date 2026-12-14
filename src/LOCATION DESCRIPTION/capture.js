// Capture challenge: reference + hint -> live camera (no gallery) -> scan -> side-by-side -> result.
import { MATCH, SPOT_POINTS } from '../config.js';
import { judge, snap } from './match.js';
import { award, failsToday, recordFail } from '../ACHIEVEMENTS/points.js';
import { PIN_SVG } from '../OVERVIEW OF THE MAP/map.js';
import { km, esc } from '../state.js';

const COLORS = ['#dca63c', '#d9383a', '#2a7fd0', '#3f8a2a', '#ffe7a6'];
const gpsNow = () => new Promise((ok) => navigator.geolocation
  ? navigator.geolocation.getCurrentPosition((p) => ok([p.coords.longitude, p.coords.latitude]), () => ok(null), { timeout: 4000, maximumAge: 10000 })
  : ok(null));

export function openCapture(root, spot) {
  const cap = Object.assign(document.createElement('div'), { className: 'cap' });
  cap.setAttribute('role', 'dialog');
  cap.setAttribute('aria-modal', 'true');
  cap.setAttribute('aria-label', 'Capture challenge');
  root.append(cap);
  let stream = null;
  const urls = [];
  const stop = () => { stream?.getTracks().forEach((t) => t.stop()); stream = null; };
  const close = () => { stop(); urls.forEach(URL.revokeObjectURL); cap.remove(); };
  const view = (html) => { cap.innerHTML = html; cap.querySelector('[data-focus]')?.focus(); };
  const isTest = spot.test || spot.id?.startsWith('test-');
  const left = () => isTest ? 999 : MATCH.maxFailedPerDay - failsToday(spot.id);
  const REF_KEY = `cataquest.ref.${spot.id}`;
  const getRef = () => { try { return localStorage.getItem(REF_KEY) || spot.referencePhoto; } catch { return spot.referencePhoto; } };
  const setRef = (url) => { try { localStorage.setItem(REF_KEY, url); } catch { /* ignore */ } };
  let ref = esc(getRef());
  const card = (inner) => `<div class="cap-card">${inner}</div>`;
  const closeBtn = '<button class="link-btn" data-a="close" type="button">Close</button>';

  const intro = () => view(left() <= 0
    ? card(`<h2>${esc(spot.name)}</h2><p>You’ve used all ${MATCH.maxFailedPerDay} attempts for this spot today. Come back tomorrow!</p>${closeBtn}`)
    : card(`<h2>${esc(spot.name)}</h2><img class="ref" src="${ref}" alt="Reference photo of the place to find">
      <p>Find this place near the spot and take a live photo of it.</p>
      <p class="note">Photos must be taken live with the camera. Attempts left today: ${left()}</p>
      <button class="btn" data-a="start" data-focus type="button">Start</button>
      ${isTest ? '<label class="link-btn" style="cursor:pointer">Change reference photo<input type="file" accept="image/*" data-a="ref" hidden></label>' : ''}
      <button class="link-btn" data-a="close" type="button">Cancel</button>`));

  const drag = (el) => el.addEventListener('pointerdown', (e) => {
    el.setPointerCapture(e.pointerId);
    const r = el.getBoundingClientRect(), host = cap.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
    const move = (m) => {
      el.style.right = 'auto';
      el.style.left = `${Math.min(host.width - r.width, Math.max(0, m.clientX - dx - host.left))}px`;
      el.style.top = `${Math.min(host.height - r.height, Math.max(0, m.clientY - dy - host.top))}px`;
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', () => el.removeEventListener('pointermove', move), { once: true });
  });

  const camera = async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('unsupported');
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 } }, audio: false });
    } catch (e) {
      return view(card(`<h2>Camera unavailable</h2><p>${e.name === 'NotAllowedError'
        ? 'Camera access is blocked. Allow it in your browser settings, then try again.'
        : 'We couldn’t open the camera. It needs a device camera and a secure page (https or localhost).'}</p>
        <button class="btn" data-a="start" data-focus type="button">Try again</button>${closeBtn}`));
    }
    view(`<video class="cam" autoplay playsinline muted></video>
      <img class="ref-mini" src="${ref}" alt="Reference photo" draggable="false">
      <button class="cap-x link-btn" data-a="close" aria-label="Close camera" type="button">✕</button>
      <button class="shutter" data-a="shoot" data-focus aria-label="Take photo" type="button"></button>`);
    cap.querySelector('video').srcObject = stream;
    drag(cap.querySelector('.ref-mini'));
  };

  const shoot = async () => {
    const photo = await snap(cap.querySelector('video'));
    const mine = URL.createObjectURL(photo);
    urls.push(mine);
    stop();
    view(card(`<div class="scan-box"><img src="${mine}" alt="Your photo"><i class="bar"></i></div><p role="status">Comparing photos…</p>`));
    const gps = await gpsNow(); // logged with the capture; enforced only if MATCH.maxDistanceM is set
    let res;
    try {
      res = MATCH.maxDistanceM != null && !(gps && km(gps, [spot.lng, spot.lat]) * 1000 <= MATCH.maxDistanceM)
        ? { similarity: 0, reason: 'You need to be closer to the spot to take this challenge.' }
        : await judge(spot, photo, gps);
    } catch { res = { error: true }; }
    if (res.error) {
      return view(card(`<h2>Couldn’t check your photo</h2><p>Check your connection and try again. This didn’t use up an attempt.</p>
        <button class="btn" data-a="start" data-focus type="button">Try again</button>${closeBtn}`));
    }
    const pct = Math.round(res.similarity), ok = pct >= MATCH.threshold;
    const pair = `<div class="pair"><figure><img src="${ref}" alt="Reference"><figcaption>Reference</figcaption></figure>
      <figure><img src="${mine}" alt="Your photo"><figcaption>Your photo</figcaption></figure></div>
      <div class="meter" role="img" aria-label="Similarity ${pct} percent"><i style="width:${pct}%"></i></div>
      <p><b>${pct}%</b> similar · needs ${MATCH.threshold}%${res.matchedFeatures?.length ? ` · matched: ${esc(res.matchedFeatures.join(', '))}` : ''}</p>
      ${res.reason ? `<p class="note">${esc(res.reason)}</p>` : ''}`;
    if (ok) {
      const total = award(spot, pct).points; // backend phase: the server awards and returns the total
      const bits = Array.from({ length: 28 }, () => `<i style="left:${Math.random() * 100}%;background:${COLORS[Math.floor(Math.random() * 5)]};animation-delay:${(Math.random() * 2).toFixed(2)}s"></i>`).join('');
      view(`<div class="confetti" aria-hidden="true">${bits}</div>${card(`<div class="pin-bounce">${PIN_SVG}</div>
        <h2>You earned +${SPOT_POINTS.toLocaleString()} points!</h2>${pair}<p>Total: <b>${total.toLocaleString()}</b> points</p>
        ${isTest ? '<button class="btn" data-a="start" type="button">Try again</button>' : ''}
        <button class="btn ${isTest ? 'alt' : ''}" data-a="close" data-focus type="button">Done</button>`)}`);
    } else {
      recordFail(spot.id);
      view(card(`<h2>Not quite yet</h2>${pair}<p>Tip: try the same angle and include any sign or text from the reference photo.</p>
        ${left() > 0 ? `<p class="note">Attempts left today: ${left()}</p><button class="btn" data-a="start" data-focus type="button">Try again</button>` : '<p class="note">No attempts left today for this spot. Come back tomorrow!</p>'}${closeBtn}`));
    }
  };

  cap.addEventListener('change', (e) => {
    const inp = e.target.closest('input[data-a="ref"]');
    if (!inp || !inp.files?.length) return;
    const f = inp.files[0];
    const r = new FileReader();
    r.onload = () => { setRef(r.result); ref = esc(r.result); intro(); };
    r.readAsDataURL(f);
  });
  cap.addEventListener('click', (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'start') camera(); else if (a === 'shoot') shoot(); else if (a === 'close') close();
  });
  intro();
}
