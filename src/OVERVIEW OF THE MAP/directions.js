// Free FOSSGIS OSRM demo server: reasonable non-commercial use, max 1 request/second, no uptime
// guarantee, attribution required (shown in the spot sheet). Driving also stands in for motorcycle/tricycle.
const BASE = 'https://routing.openstreetmap.de';
const PROFILE = { driving: 'routed-car', walking: 'routed-foot' };
const EMPTY = { type: 'FeatureCollection', features: [] };

export function createDirections(h) {
  const { map } = h;
  let seq = 0, ctl = null;

  const draw = async (geometry, fit) => {
    await h.ready;
    if (!map.getSource('route')) {
      map.addSource('route', { type: 'geojson', data: EMPTY });
      const base = { type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' } };
      map.addLayer({ ...base, id: 'route-casing', paint: { 'line-color': '#fff', 'line-width': 9 } }, 'pins');
      map.addLayer({ ...base, id: 'route-line', paint: { 'line-color': '#2a7fd0', 'line-width': 5 } }, 'pins');
    }
    map.getSource('route').setData(geometry);
    if (fit) {
      const xs = geometry.coordinates.map((p) => p[0]), ys = geometry.coordinates.map((p) => p[1]);
      map.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]],
        { padding: { top: 70, left: 40, right: 40, bottom: Math.round(map.getContainer().clientHeight * 0.5) }, maxZoom: 15, duration: 600 });
    }
  };

  return {
    /** Returns { distance (m), duration (s) } or null if it failed or was replaced by a newer request. */
    async route(from, to, mode, fit) {
      const mine = ++seq;
      ctl?.abort();
      ctl = new AbortController();
      try {
        const res = await fetch(`${BASE}/${PROFILE[mode]}/route/v1/driving/${from.join(',')};${to.join(',')}?overview=full&geometries=geojson`, { signal: ctl.signal });
        const r = (await res.json()).routes?.[0];
        if (mine !== seq || !r) return null;
        await draw(r.geometry, fit);
        return { distance: r.distance, duration: r.duration };
      } catch { return null; }
    },
    clear() {
      seq++; ctl?.abort();
      try { map.getSource('route')?.setData(EMPTY); } catch { /* style not ready yet: nothing drawn */ }
    }
  };
}
