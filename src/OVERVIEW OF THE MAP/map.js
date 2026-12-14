import { BOUNDS, MIN_ZOOM, STYLE_URL, MAPLIBRE, TEST_SPOTS } from '../config.js';
import { initLocation } from '../LIVE LOCATION/location.js';

// Red pin with a white dot, as on the splash artwork. One path drives the map image and the bounce marker.
const PIN_D = 'M32 80 L10.93 41.5 A24 24 0 1 1 53.07 41.5 Z';
export const PIN_SVG = `<svg viewBox="0 0 64 84" width="32" height="42" aria-hidden="true"><path d="${PIN_D}" fill="#d9383a" stroke="#7a1414" stroke-width="4" stroke-linejoin="round"/><circle cx="32" cy="30" r="9" fill="#fff"/></svg>`;

function pinImage() {
  const g = Object.assign(document.createElement('canvas'), { width: 64, height: 84 }).getContext('2d');
  const p = new Path2D(PIN_D);
  g.fillStyle = '#d9383a'; g.fill(p);
  g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = '#7a1414'; g.stroke(p);
  g.fillStyle = '#fff'; g.beginPath(); g.arc(32, 30, 9, 0, Math.PI * 2); g.fill();
  return g.getImageData(0, 0, 64, 84);
}

// Lazy-loaded: the map library only downloads when the Explore tab is built.
const loadLib = () => new Promise((resolve, reject) => {
  if (window.maplibregl) return resolve(window.maplibregl);
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: MAPLIBRE.css }));
  document.head.append(Object.assign(document.createElement('script'), { src: MAPLIBRE.js, onload: () => resolve(window.maplibregl), onerror: reject }));
});

let baseFilter = null; // category filter set by categories.js
let selectedId = null;

const refreshPinsFilter = () => {
  const m = window._map;
  if (!m || !m.getLayer('pins')) return;
  let f = baseFilter;
  if (selectedId) f = f ? ['all', f, ['!=', ['get', 'id'], selectedId]] : ['!=', ['get', 'id'], selectedId];
  m.setFilter('pins', f === null ? ['all'] : f);
};
const setCategoryFilter = (f) => { baseFilter = f; refreshPinsFilter(); };

function showError(panel, retry) {
  const card = Object.assign(document.createElement('div'), { className: 'card' });
  card.innerHTML = '<p><b>The map couldn’t load.</b> Check your internet connection and try again.</p>';
  card.append(Object.assign(document.createElement('button'), { className: 'btn', type: 'button', textContent: 'Try again', onclick: () => { card.remove(); retry(); } }));
  panel.append(card);
}

/** Builds the Catanduanes map inside `panel`. Returns the map handle, or null if it failed. */
export async function initMap(panel) {
  panel.classList.add('map-panel');
  let maplibregl, spots;
  try {
    maplibregl = await loadLib();
    spots = await (await fetch(new URL('../../data/spots.json', import.meta.url))).json();
    if (TEST_SPOTS) spots = [...spots, ...await (await fetch(new URL('../../data/test-spots.json', import.meta.url))).json()];
  } catch { showError(panel, () => initMap(panel)); return null; }

  const byId = new Map(spots.map((s) => [s.id, s]));
  const lngs = spots.map((s) => s.lng), lats = spots.map((s) => s.lat);
  const host = Object.assign(document.createElement('div'), { className: 'map' });
  panel.append(host);

  const map = new maplibregl.Map({
    container: host, style: STYLE_URL,
    bounds: [[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]],
    fitBoundsOptions: { padding: 40 },
    maxBounds: BOUNDS, minZoom: MIN_ZOOM, maxZoom: 18,
    dragRotate: false, pitchWithRotate: false
  });
  // Must be in scope for refreshPinsFilter
  window._map = map;
  map.touchZoomRotate.disableRotation();

  let marker = null;
  const deselect = () => {
    if (!marker) return;
    marker.remove(); marker = null; selectedId = null;
    refreshPinsFilter();
    map.easeTo({ padding: { bottom: 0 }, duration: 300 });
    document.dispatchEvent(new CustomEvent('cataquest:spot-deselected'));
  };
  const select = (id) => {
    const s = byId.get(id);
    marker?.remove(); selectedId = id;
    // MapLibre positions this outer element with a transform, so only the inner one may animate.
    const el = Object.assign(document.createElement('div'), { innerHTML: `<div class="pin-bounce">${PIN_SVG}</div>` });
    marker = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([s.lng, s.lat]).addTo(map);
    refreshPinsFilter();
    map.easeTo({ center: [s.lng, s.lat], duration: 400 }); // keep map position; sheet overlays instead of pushing
    document.dispatchEvent(new CustomEvent('cataquest:spot-selected', { detail: s }));
  };

  map.on('load', () => {
    map.addImage('pin', pinImage(), { pixelRatio: 2 });
    map.addSource('spots', {
      type: 'geojson', cluster: false,
      data: { type: 'FeatureCollection', features: spots.map((s) => ({ type: 'Feature', properties: { id: s.id, category: s.category }, geometry: { type: 'Point', coordinates: [s.lng, s.lat] } })) }
    });
    map.addLayer({ id: 'pins', type: 'symbol', source: 'spots', filter: ['all'],
      layout: { 'icon-image': 'pin', 'icon-anchor': 'bottom', 'icon-allow-overlap': true, 'icon-size': 0.7 } });
    refreshPinsFilter();

    map.on('click', 'pins', (e) => select(e.features[0].properties.id));
    map.on('click', (e) => { if (!map.queryRenderedFeatures(e.point, { layers: ['pins'] }).length) deselect(); });
    for (const l of ['pins', 'clusters']) {
      map.on('mouseenter', l, () => { map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', l, () => { map.getCanvas().style.cursor = ''; });
    }
  });

  const locate = initLocation(map, maplibregl, panel);
  const ready = new Promise((r) => map.once('load', r));
  return { map, spots, ready, select, deselect, locate, setCategoryFilter, resize: () => map.resize() };
}
