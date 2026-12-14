// PLACEHOLDER store: captures, attempts and points live on this device until the backend phase,
// where the server verifies them and the client can no longer edit them.
import { getSession } from '../ACCOUNT SETTINGS/auth.js';
import { SPOT_POINTS } from '../config.js';

const key = () => `cataquest.progress.${getSession()?.username ?? '_'}`;
const day = () => new Date().toISOString().slice(0, 10);
const blank = () => ({ points: 0, captured: {}, fails: {}, visited: [] });
export const progress = () => { try { return JSON.parse(localStorage.getItem(key())) || blank(); } catch { return blank(); } };
const write = (p) => { try { localStorage.setItem(key(), JSON.stringify(p)); } catch { /* storage blocked */ } };

export const hasCaptured = (id) => id in progress().captured;
export const failsToday = (id) => progress().fails[id]?.[day()] ?? 0;
export function recordFail(id) {
  const p = progress();
  p.fails[id] = { [day()]: failsToday(id) + 1 };
  write(p);
}
/** One reward per spot per account. Returns the updated progress. */
export function award(spot, similarity) {
  const p = progress();
  const isTest = spot.test || spot.id?.startsWith('test-');
  if (!isTest && spot.id in p.captured) return p;
  p.captured[spot.id] = { at: Date.now(), similarity };
  p.points += SPOT_POINTS;
  write(p);
  document.dispatchEvent(new CustomEvent('cataquest:points', { detail: p }));
  return p;
}

export function markVisited(id) {
  const p = progress();
  p.visited ??= [];
  if (!p.visited.includes(id)) { p.visited.push(id); write(p); }
}
