// PLACEHOLDER data source. With DEMO_LEADERBOARD on, 119 clearly labelled sample players fill the list so the
// ranking can be tested. The backend phase replaces this with a Supabase query (top 100 + the player's own rank).
import { DEMO_LEADERBOARD } from '../config.js';
import { getSession } from '../ACCOUNT SETTINGS/auth.js';
import { progress } from '../ACHIEVEMENTS/points.js';
import { getPet } from '../PET PROGRESSION/pets.js';

const KINDS = ['pawikan', 'maya', 'alimango'];
const rng = (seed) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;

export async function fetchLeaderboard() {
  const r = rng(7);
  const all = DEMO_LEADERBOARD
    ? Array.from({ length: 119 }, (_, i) => ({ username: `Sample ${String(i + 1).padStart(3, '0')}`, points: Math.round(r() ** 2.2 * 29) * 100000, pet: KINDS[i % 3] }))
    : [];
  const s = getSession();
  if (s) all.push({ username: s.username, points: progress().points, pet: getPet(), me: true });
  all.sort((a, b) => b.points - a.points || a.username.localeCompare(b.username));
  all.forEach((p, i) => { p.rank = i + 1; });
  return { top: all.slice(0, 100), me: all.find((p) => p.me) ?? null, demo: DEMO_LEADERBOARD };
}
