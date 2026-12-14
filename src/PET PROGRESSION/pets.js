// Pets: PLACEHOLDER art drawn in code (3 pets x 6 stages). Choice is saved on this device until the backend phase.
import { PET_STAGES, SPOT_POINTS } from '../config.js';
import { getSession } from '../ACCOUNT SETTINGS/auth.js';

export const PETS = { pawikan: 'Pawikan', maya: 'Maya', alimango: 'Alimango' };
const key = () => `cataquest.pet.${getSession()?.username ?? '_'}`;
export const getPet = () => { try { return localStorage.getItem(key()); } catch { return null; } };
export function setPet(id) {
  try { localStorage.setItem(key(), id); } catch { /* storage blocked */ }
  document.dispatchEvent(new CustomEvent('cataquest:pet'));
}

export const stageOf = (pts) => PET_STAGES.reduce((i, s, j) => (pts >= s.at ? j : i), 0);
/** Stage info and progress toward the next stage. */
export function growth(pts) {
  const i = stageOf(pts), cur = PET_STAGES[i], next = PET_STAGES[i + 1];
  return { i, name: cur.name, next: next?.name, toGo: next ? next.at - pts : 0, pct: next ? Math.round(((pts - cur.at) / (next.at - cur.at)) * 100) : 100 };
}

const O = 'stroke="#3d2411" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
const SPERM = `<path d="M50 62C38 74 64 80 50 94" fill="none" stroke="#3d2411" stroke-width="9" stroke-linecap="round"/><path d="M50 62C38 74 64 80 50 94" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/>
<ellipse cx="50" cy="40" rx="19" ry="23" fill="#fff" ${O}/><circle cx="43" cy="38" r="3.2" fill="#3d2411"/><circle cx="57" cy="38" r="3.2" fill="#3d2411"/><path d="M44 48q6 5 12 0" fill="none" stroke="#3d2411" stroke-width="2.6" stroke-linecap="round"/>`;
const SPOT = { pawikan: '#3f8a2a', maya: '#dca63c', alimango: '#d9383a' };
const egg = (k) => `<ellipse cx="50" cy="58" rx="27" ry="34" fill="#fff3d6" ${O}/><circle cx="42" cy="48" r="5" fill="${SPOT[k]}"/><circle cx="58" cy="62" r="6" fill="${SPOT[k]}"/><circle cx="46" cy="74" r="4" fill="${SPOT[k]}"/>`;
const BODY = {
  pawikan: `<ellipse cx="32" cy="76" rx="10" ry="6" fill="#8fd16a" ${O}/><ellipse cx="68" cy="76" rx="10" ry="6" fill="#8fd16a" ${O}/><circle cx="84" cy="52" r="12" fill="#8fd16a" ${O}/>
    <ellipse cx="50" cy="58" rx="32" ry="24" fill="#3f8a2a" ${O}/><path d="M30 58h40M40 40v36M60 40v36" stroke="#2b6420" stroke-width="2.5" fill="none"/><circle cx="88" cy="49" r="2.6" fill="#3d2411"/>`,
  maya: `<path d="M42 82v9M58 82v9" stroke="#dca63c" stroke-width="3.5" stroke-linecap="round"/><circle cx="50" cy="56" r="27" fill="#d9a35a" ${O}/><ellipse cx="44" cy="62" rx="14" ry="10" fill="#a8742f" ${O}/>
    <path d="M74 50L89 55L74 60Z" fill="#dca63c" ${O}/><circle cx="64" cy="48" r="3.4" fill="#3d2411"/>`,
  alimango: `<path d="M26 56L12 66M28 64L16 76M74 56L88 66M72 64L84 76" stroke="#d9383a" stroke-width="4.5" stroke-linecap="round"/><path d="M34 44L20 36M66 44L80 36" stroke="#3d2411" stroke-width="3"/>
    <circle cx="17" cy="32" r="10" fill="#d9383a" ${O}/><circle cx="83" cy="32" r="10" fill="#d9383a" ${O}/><ellipse cx="50" cy="60" rx="28" ry="20" fill="#d9383a" ${O}/>
    <circle cx="41" cy="40" r="5" fill="#fff" ${O}/><circle cx="59" cy="40" r="5" fill="#fff" ${O}/><circle cx="41" cy="40" r="2" fill="#3d2411"/><circle cx="59" cy="40" r="2" fill="#3d2411"/>`
};
const CROWN = `<path d="M38 22L41 9L50 17L59 9L62 22Z" fill="#dca63c" ${O}/><path d="M10 30l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#ffe7a6" ${O}/><path d="M88 14l2.5 5.5 5.5 2.5-5.5 2.5-2.5 5.5-2.5-5.5-5.5-2.5 5.5-2.5z" fill="#ffe7a6" ${O}/>`;

/** Pet drawing for a stage index (0 sperm, 1 egg, 2 baby ... 5 max form). */
export function petSvg(kind, stage) {
  let inner;
  if (stage === 0) inner = SPERM;
  else if (stage === 1) inner = egg(kind);
  else {
    const s = [0.55, 0.72, 0.88, 1][stage - 2];
    inner = `<g transform="translate(50 92) scale(${s}) translate(-50 -92)">${BODY[kind]}</g>${stage === 5 ? CROWN : ''}`;
  }
  return `<svg viewBox="0 0 100 100" role="img" aria-label="${PETS[kind]}, ${PET_STAGES[stage].name}">${inner}</svg>`;
}

const scrim = (html) => {
  const s = Object.assign(document.createElement('div'), { className: 'scrim top' });
  s.innerHTML = `<section class="sheet" role="dialog" aria-modal="true">${html}</section>`;
  return s;
};

/** Everyone picks a pet after signing up. It starts as a sperm and grows with points. */
export function openPetPicker(root) {
  const s = scrim(`<h2>Choose your pet</h2><p>It starts as a tiny sperm and grows through every stage as you earn points.</p>
    <div class="pets">${Object.keys(PETS).map((k) => `<button class="pet-opt" type="button" data-k="${k}" aria-pressed="false">${petSvg(k, 4)}<span>${PETS[k]}</span></button>`).join('')}</div>
    <button class="btn" type="button" data-ok aria-disabled="true">Start with this pet</button>`);
  root.append(s);
  let pick = null;
  s.addEventListener('click', (e) => {
    const o = e.target.closest('.pet-opt');
    if (o) {
      pick = o.dataset.k;
      s.querySelectorAll('.pet-opt').forEach((b) => b.setAttribute('aria-pressed', b === o));
      s.querySelector('[data-ok]').removeAttribute('aria-disabled');
    } else if (e.target.closest('[data-ok]') && pick) { setPet(pick); s.remove(); }
  });
}

/** Shows a growth animation when new points cross a stage threshold. */
export function watchGrowth(root) {
  document.addEventListener('cataquest:points', (e) => {
    const kind = getPet(), now = stageOf(e.detail.points), before = stageOf(e.detail.points - SPOT_POINTS);
    if (!kind || now <= before) return;
    setTimeout(() => {
      const s = scrim(`<h2>Your pet grew!</h2><div class="grow-art">${petSvg(kind, before)}</div>
        <p>${PETS[kind]} went from <b>${PET_STAGES[before].name}</b> to <b>${PET_STAGES[now].name}</b>!</p><button class="btn" type="button" data-ok>Nice!</button>`);
      root.append(s);
      s.querySelector('[data-ok]').onclick = () => s.remove();
      setTimeout(() => {
        const art = s.querySelector('.grow-art');
        if (art) { art.innerHTML = petSvg(kind, now); art.classList.add('pop'); }
      }, 700);
    }, 900); // after the capture celebration has been seen
  });
}
