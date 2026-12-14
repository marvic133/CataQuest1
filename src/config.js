// West/south and east/north limits of the map, from the brief. Check them on screen.
export const BOUNDS = [[124.0, 13.45], [124.5, 14.15]];
export const MIN_ZOOM = 9.4;
// Free vector tiles, no key. Does not provide search or routing.
export const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
export const MAPLIBRE = {
  js: 'https://unpkg.com/maplibre-gl@5.6.1/dist/maplibre-gl.js',
  css: 'https://unpkg.com/maplibre-gl@5.6.1/dist/maplibre-gl.css'
};
export const SPOT_POINTS = 67000; // same reward for every spot
// Capture challenge. threshold: default 55-65% (never 100%). maxDistanceM: null = no limit (testing).
export const MATCH = { threshold: 60, precheckMin: 15, maxFailedPerDay: 10, maxDistanceM: null };
// Set to the Edge Function URL in the backend phase; empty = on-device check only.
export const BACKEND = { matchUrl: '' };
// TEST ONLY: also load data/test-spots.json (the Virac Airport capture test). Set to false, or delete that file, for the final app.
export const TEST_SPOTS = true;
// PLACEHOLDER growth stages (points needed to reach each). Edit freely.
export const PET_STAGES = [
  { name: 'Sperm', at: 0 }, { name: 'Egg', at: 100000 }, { name: 'Baby', at: 500000 },
  { name: 'Teen', at: 1200000 }, { name: 'Adult', at: 2100000 }, { name: 'Max form', at: 3000000 }
];
// PLACEHOLDER: fill the ranking with clearly labelled sample players until the backend is connected.
export const DEMO_LEADERBOARD = true;
