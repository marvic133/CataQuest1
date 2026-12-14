// Municipality outlines: MIT-licensed PSA/PSGC boundaries (faeldon/philippines-json-maps), low resolution,
// fetched once from a free CDN. If they can't load, search still works without the outline.
const DATA = 'https://cdn.jsdelivr.net/gh/faeldon/philippines-json-maps@master/2023/geojson/municities/lowres/municities-provdist-520000000.0.001.json';
export const MUNICIPALITIES = ['Virac', 'San Andres', 'Caramoran', 'Pandan', 'Bagamanoc', 'Panganiban', 'Viga', 'Gigmoto', 'Baras', 'Bato', 'San Miguel'];
export const norm = (s) => String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

let cache = null;
export function loadBoundaries() {
  cache ??= fetch(DATA).then((r) => r.json()).then((fc) => {
    const features = [];
    for (const f of fc.features) {
      // Property names vary by release, so match any text value against our 11 names.
      const vals = Object.values(f.properties || {}).filter((v) => typeof v === 'string').map(norm);
      const cq = MUNICIPALITIES.find((m) => vals.some((v) => v.includes(norm(m))));
      if (cq) features.push({ ...f, properties: { ...f.properties, cq } });
    }
    const x = features[0]?.geometry.coordinates.flat(3)[0];
    if (features.length < 5 || !(Math.abs(x) <= 180)) throw new Error('unexpected boundary data'); // must be lon/lat
    return { type: 'FeatureCollection', features };
  }).catch(() => { cache = null; return null; });
  return cache;
}

export const bboxOf = (f) => {
  const c = f.geometry.coordinates.flat(3);
  let [x0, y0, x1, y1] = [180, 90, -180, -90];
  for (let i = 0; i < c.length; i += 2) { x0 = Math.min(x0, c[i]); x1 = Math.max(x1, c[i]); y0 = Math.min(y0, c[i + 1]); y1 = Math.max(y1, c[i + 1]); }
  return [[x0, y0], [x1, y1]];
};

/** Highlights one municipality (translucent gold + outline) and dims the rest of the island. */
export function createHighlighter(h) {
  const { map } = h;
  const L = ['muni-dim', 'muni-fill', 'muni-line'];
  let added = false;
  return {
    async show(name) {
      const [data] = await Promise.all([loadBoundaries(), h.ready]);
      const f = data?.features.find((x) => x.properties.cq === name);
      if (!f) return false;
      if (!added) {
        map.addSource('munis', { type: 'geojson', data });
        map.addLayer({ id: L[0], type: 'fill', source: 'munis', paint: { 'fill-color': '#3d2411', 'fill-opacity': .28 } }, 'clusters');
        map.addLayer({ id: L[1], type: 'fill', source: 'munis', paint: { 'fill-color': '#dca63c', 'fill-opacity': .4 } }, 'clusters');
        map.addLayer({ id: L[2], type: 'line', source: 'munis', paint: { 'line-color': '#3d2411', 'line-width': 3 } }, 'clusters');
        added = true;
      }
      const is = ['==', ['get', 'cq'], name];
      map.setFilter(L[0], ['!=', ['get', 'cq'], name]); map.setFilter(L[1], is); map.setFilter(L[2], is);
      for (const l of L) map.setLayoutProperty(l, 'visibility', 'visible');
      map.fitBounds(bboxOf(f), { padding: { top: 80, left: 40, right: 40, bottom: Math.round(map.getContainer().clientHeight * 0.4) }, maxZoom: 13 });
      return true;
    },
    clear() { if (added) for (const l of L) map.setLayoutProperty(l, 'visibility', 'none'); }
  };
}
