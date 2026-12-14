import { BOUNDS } from './config.js';
export const state = { user: null }; // [lng, lat], set by the location button
export const inBounds = ([x, y]) => x >= BOUNDS[0][0] && x <= BOUNDS[1][0] && y >= BOUNDS[0][1] && y <= BOUNDS[1][1];
/** Straight-line distance in km. */
export const km = (a, b) => {
  const r = Math.PI / 180;
  return Math.hypot((b[0] - a[0]) * r * Math.cos(((a[1] + b[1]) / 2) * r), (b[1] - a[1]) * r) * 6371;
};
export const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
