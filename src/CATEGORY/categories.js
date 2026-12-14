import { state } from '../state.js';

const CATEGORIES = ['Beach','Cave & Historical Park','Church','Cliffs & Viewpoint','Eco-Park & Boardwalk','Lagoon','Lighthouse','Museum','River Eco-Park','Waterfall'];
const ICON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18"/></svg>';

/** Top-right category filter button + dropdown panel. Only the selected category's spots are shown. */
export function initCategories(panel, h) {
  let selected = null; // null = all
  const btn = document.createElement('button');
  btn.className = 'cat-btn';
  btn.type = 'button';
  btn.setAttribute('aria-label','Filter spots by category');
  btn.innerHTML = ICON;
  panel.append(btn);

  const list = document.createElement('ul');
  list.className = 'cat-list';
  list.hidden = true;
  panel.append(list);

  const apply = () => {
    const f = !selected ? null : ['==', ['get','category'], selected];
    h.setCategoryFilter(f);
  };

  const render = () => {
    list.replaceChildren();
    const all = document.createElement('li');
    const allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.textContent = 'All categories';
    allBtn.classList.toggle('on', !selected);
    allBtn.onclick = () => { selected = null; apply(); render(); };
    all.append(allBtn);
    list.append(all);
    for (const c of CATEGORIES) {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = c;
      b.classList.toggle('on', selected === c);
      b.onclick = () => { selected = c; apply(); render(); };
      li.append(b);
      list.append(li);
    }
  };
  render();

  btn.addEventListener('click', (e) => { e.stopPropagation(); list.hidden = !list.hidden; });
  document.addEventListener('click', (e) => { if (!list.contains(e.target) && e.target !== btn) list.hidden = true; });
}
