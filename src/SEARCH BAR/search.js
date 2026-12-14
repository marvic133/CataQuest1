import { MUNICIPALITIES, norm, createHighlighter } from './boundaries.js';

const KEY = 'cataquest.recent';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
const save = (a) => { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch { /* storage blocked */ } };
const ICON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>';
const plural = (n) => `${n} tourist spot${n === 1 ? '' : 's'}`;
const mk = (tag, props = {}) => Object.assign(document.createElement(tag), props);

/** Floating search icon -> expanding bar with live suggestions, recent searches and municipality view. */
export function initSearch(panel, h) {
  const hl = createHighlighter(h);
  panel.insertAdjacentHTML('beforeend', `
    <div class="search"><button class="s-btn" type="button" aria-label="Search" aria-expanded="false">${ICON}</button>
      <input type="search" aria-label="Search spots or municipalities" placeholder="Search spots or municipalities" autocomplete="off">
      <button class="s-x" type="button" aria-label="Clear search">✕</button></div>
    <ul class="s-list" hidden></ul><section class="muni-panel" aria-live="polite" hidden></section>`);
  const $ = (s) => panel.querySelector(s);
  const bar = $('.search'), input = $('.search input'), list = $('.s-list'), pnl = $('.muni-panel');
  const inMuni = (m) => h.spots.filter((s) => s.municipality === m);

  const spotItem = (s) => s && { t: 's', v: s.id, label: s.name, sub: s.municipality };
  const muniItem = (m) => ({ t: 'm', v: m, label: `${m} – ${plural(inMuni(m).length)}`, sub: 'Municipality' });
  const suggest = (q) => q
    ? [...h.spots.filter((s) => norm(s.name).includes(q)).map(spotItem), ...MUNICIPALITIES.filter((m) => norm(m).includes(q)).map(muniItem)]
    : load().map((r) => (r.t === 's' ? spotItem(h.spots.find((s) => s.id === r.v)) : muniItem(r.v))).filter(Boolean);

  const render = () => {
    const q = norm(input.value.trim()), rs = suggest(q);
    list.replaceChildren(...(q || !rs.length ? [] : [mk('li', { className: 'hdr', textContent: 'Recent searches' })]),
      ...rs.map((r) => {
        const b = mk('button', { type: 'button', onclick: () => pick(r) });
        b.append(r.label, mk('small', { textContent: r.sub }));
        const li = mk('li'); li.append(b); return li;
      }));
    list.hidden = !rs.length;
  };

  const setOpen = (o) => {
    bar.classList.toggle('open', o);
    $('.s-btn').setAttribute('aria-expanded', o);
    if (o) { input.focus(); render(); } else list.hidden = true;
  };
  const closeMuni = () => { pnl.hidden = true; hl.clear(); };

  const openMuni = async (m) => {
    h.deselect();
    const ss = inMuni(m), note = mk('p', { className: 'note' }), ul = mk('ul');
    for (const s of ss) {
      const b = mk('button', { type: 'button', textContent: s.name, onclick: () => { closeMuni(); h.select(s.id); } });
      const li = mk('li'); li.append(b); ul.append(li);
    }
    pnl.replaceChildren(mk('h3', { textContent: `${m} – ${plural(ss.length)}` }), ul, note, mk('button', { className: 'link-btn', type: 'button', textContent: 'Close', onclick: closeMuni }));
    pnl.hidden = false;
    if (!(await hl.show(m))) {
      note.textContent = 'The outline couldn’t load right now.';
      if (ss.length) {
        const xs = ss.map((s) => s.lng), ys = ss.map((s) => s.lat);
        h.map.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], { padding: 60, maxZoom: 13 });
      }
    }
  };

  const pick = (r) => {
    save([{ t: r.t, v: r.v }, ...load().filter((x) => !(x.t === r.t && x.v === r.v))].slice(0, 5));
    setOpen(false); input.value = '';
    if (r.t === 's') { closeMuni(); h.select(r.v); } else openMuni(r.v);
  };

  let t;
  input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(render, 150); }); // debounced
  $('.s-btn').addEventListener('click', () => setOpen(!bar.classList.contains('open')));
  $('.s-x').addEventListener('click', () => { input.value = ''; closeMuni(); render(); input.focus(); });
  document.addEventListener('cataquest:spot-selected', closeMuni);
}
