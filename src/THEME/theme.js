// c = accent, b = outline, s = surface (used for the swatches). The real colors live in theme.css.
export const THEMES = {
  gold: { name: 'Treasure Gold', c: '#dca63c', b: '#3d2411', s: '#ffe7a6' },
  jungle: { name: 'Jungle Green', c: '#5fae3e', b: '#1f3d1a', s: '#dff0c8' },
  ocean: { name: 'Ocean Blue', c: '#3a9ad9', b: '#0f2e4d', s: '#cfe6fa' },
  coral: { name: 'Sunset Coral', c: '#f0705a', b: '#4a1d1a', s: '#ffd9c9' },
  night: { name: 'Night', c: '#dca63c', b: '#0b1016', s: '#1d2733' }
};
const KEY = 'cataquest.theme';
export const getTheme = () => { try { const t = localStorage.getItem(KEY); return t in THEMES ? t : 'gold'; } catch { return 'gold'; } };
export function applyTheme(id) {
  document.documentElement.dataset.theme = id;
  try { localStorage.setItem(KEY, id); } catch { /* storage blocked */ }
}
