// ─────────────────────────────────────────────────────────────
//  Vacant and derelict sites: a switchable layer of dots over the map, built the way the Atlas of Warmth draws its hearths.
//  Dots merge into numbered bubbles when they crowd (clusters are HTML markers, styled in CSS as .cluster); zoomed in, the Scottish
//  sites that have an outline show it instead of a dot. A click on a dot or an outline opens a small card with what the register says.
//  The data (data/sites-points.geojson, data/sites-outlines.geojson) is fetched the first time the layer is switched on.
// ─────────────────────────────────────────────────────────────
export function createSites(map, { maplibregl, esc, problem, cfg }) {
  const POINTS = 'sites', OUTLINES = 'site-outlines';
  const UNCLUSTERED = ['!', ['has', 'point_count']];
  const ids = ['site-fill', 'site-line', 'site-dots-far', 'site-dots-near', 'site-hit'];
  let on = false, ready = null, markers = new Map(), shown = new Map(), popup = null;

  // Bubble size grows with the count (square root, so area follows the count) between the smallest and largest size in the config.
  const [minB, maxB] = cfg.bubble ?? [26, 52];
  const sizeOf = (n) => `${Math.round(Math.min(maxB, minB + Math.sqrt(n) * 1.6))}px`;
  function updateClusters() {
    if (!on || !map.getSource(POINTS) || !map.isSourceLoaded(POINTS)) return;
    const next = new Map();
    for (const f of map.querySourceFeatures(POINTS)) {
      const p = f.properties;
      if (!p.cluster || next.has(p.cluster_id)) continue;
      let marker = markers.get(p.cluster_id);
      if (!marker) {
        const el = document.createElement('button');
        el.type = 'button'; el.className = 'cluster';
        el.textContent = p.point_count;
        el.style.setProperty('--size', sizeOf(p.point_count));
        el.setAttribute('aria-label', `${p.point_count} sites, zoom in`);
        const coords = f.geometry.coordinates, id = p.cluster_id;
        el.addEventListener('click', async (e) => {
          e.stopPropagation();
          const zoom = await map.getSource(POINTS).getClusterExpansionZoom(id);
          map.easeTo({ center: coords, zoom: Math.min(zoom + 0.2, cfg.maxZoom ?? 16), duration: 700 });
        });
        marker = new maplibregl.Marker({ element: el, opacityWhenCovered: 0 }).setLngLat(coords);
        markers.set(p.cluster_id, marker);
      }
      next.set(p.cluster_id, marker);
      if (!shown.has(p.cluster_id)) marker.addTo(map);
    }
    for (const [k, m] of shown) if (!next.has(k)) m.remove();
    shown = next;
  }
  const clearClusters = () => { for (const m of shown.values()) m.remove(); shown = new Map(); markers.clear(); };
  let timer = 0;
  const soon = () => { if (!timer) timer = setTimeout(() => { timer = 0; updateClusters(); }, 120); };

  function card(p) {
    const row = (k, v) => (v ? `<div><span>${k}</span> ${esc(v)}</div>` : '');
    const size = p.h != null ? `${Number(p.h).toLocaleString('en-GB', { maximumFractionDigits: 2 })} ha` : '';
    return `<div class="site-card"><b>${esc(p.n || 'Unnamed site')}</b><p>${esc([p.t, size].filter(Boolean).join(' · '))}</p>`
      + row('Address', p.a) + row('Previous use', p.u) + row(p.t === 'brownfield' ? 'Planning' : 'Development', p.d) + row('Owner', p.o)
      + (p.m ? row('Homes allowed', `up to ${p.m}`) : '') + `</div>`;
  }
  // The card opens with one corner pointing at the dot, a fixed distance away, on whichever side has room: below and right of a dot in
  // the top left of the screen, above and left of one in the bottom right, and so on. `at` is the dot (or the click on an outline).
  const GAP = 9;
  const OFFSET = { 'top-left': [GAP, GAP], 'top-right': [-GAP, GAP], 'bottom-left': [GAP, -GAP], 'bottom-right': [-GAP, -GAP] };
  function open(at, p) {
    popup?.remove();
    const pt = map.project(at), box = map.getCanvas();
    const anchor = `${pt.y < box.clientHeight / 2 ? 'top' : 'bottom'}-${pt.x < box.clientWidth / 2 ? 'left' : 'right'}`;
    popup = new maplibregl.Popup({ className: 'site-popup', maxWidth: '280px', closeButton: true, focusAfterOpen: false, anchor, offset: OFFSET })
      .setLngLat(at).setHTML(card(p)).addTo(map);
  }

  async function build() {
    try {
      const [pts, outl] = await Promise.all([cfg.points, cfg.outlines].map((u) => fetch(u).then((r) => { if (!r.ok) throw new Error(`${u} answered ${r.status}`); return r.json(); })));
      map.addSource(POINTS, { type: 'geojson', data: pts, cluster: true, clusterRadius: cfg.clusterRadius, clusterMaxZoom: cfg.clusterMaxZoom });
      map.addSource(OUTLINES, { type: 'geojson', data: outl });
      const dot = { 'circle-color': cfg.dot, 'circle-radius': cfg.radius, 'circle-stroke-color': cfg.line, 'circle-stroke-width': 1.5 };
      map.addLayer({ id: 'site-fill', type: 'fill', source: OUTLINES, minzoom: cfg.outlineZoom, paint: { 'fill-color': cfg.dot, 'fill-opacity': 0.6 } });
      map.addLayer({ id: 'site-line', type: 'line', source: OUTLINES, minzoom: cfg.outlineZoom, paint: { 'line-color': cfg.line, 'line-width': 1.5 } });
      // Below outlineZoom every site is a dot; from there on only the sites without an outline stay dots.
      map.addLayer({ id: 'site-dots-far', type: 'circle', source: POINTS, maxzoom: cfg.outlineZoom, filter: UNCLUSTERED, paint: dot });
      map.addLayer({ id: 'site-dots-near', type: 'circle', source: POINTS, minzoom: cfg.outlineZoom, filter: ['all', UNCLUSTERED, ['!', ['has', 'p']]], paint: dot });
      map.addLayer({ id: 'site-hit', type: 'circle', source: POINTS, filter: UNCLUSTERED, paint: { 'circle-radius': cfg.radius + 6, 'circle-color': '#000', 'circle-opacity': 0 } });
      for (const id of ['site-hit', 'site-fill']) {
        map.on('click', id, (e) => { const f = e.features?.[0]; if (f) open(f.geometry.type === 'Point' ? f.geometry.coordinates : e.lngLat, f.properties); });
        map.on('mouseenter', id, () => { map.getCanvas().style.cursor = 'pointer'; });
        map.on('mouseleave', id, () => { map.getCanvas().style.cursor = ''; });
      }
      map.on('render', soon);
      apply();
    } catch (e) { ready = null; problem(`Vacant and derelict sites could not be loaded (${e.message}).`); }
  }
  function apply() {
    for (const id of ids) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
    if (on) soon(); else { clearClusters(); popup?.remove(); }
  }
  return {
    set(v) { on = v; if (v && !ready) ready = build(); else apply(); },
    // Is there a site (or outline) under this screen point? The page then leaves the click to the site card.
    hit(point) { return on && map.getLayer('site-hit') ? map.queryRenderedFeatures(point, { layers: ['site-hit', 'site-fill'].filter((l) => map.getLayer(l)) }).length > 0 : false; },
  };
}
