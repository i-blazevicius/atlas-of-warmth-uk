// ─────────────────────────────────────────────────────────────
//  Vacant and derelict sites: a switchable layer of dots over the map, built the way the Atlas of Warmth draws its hearths.
//  Dots merge into numbered bubbles when they crowd (clusters are HTML markers, styled in CSS as .cluster); zoomed in, the Scottish
//  sites that have an outline show it instead of a dot. A click on a dot or an outline opens a small card with what the register says.
//  The data (data/sites-points.geojson, data/sites-outlines.geojson) is fetched the first time the layer is switched on.
// ─────────────────────────────────────────────────────────────
// `spec` says what is drawn: { id, load(): Promise<{ points, outlines? }>, card(properties): html, dot: paint colour (or expression), what: 'sites' }.
// The page can replace the points later with setPoints() (the places layer does, for the years and types chosen).
export function createPointLayer(map, { maplibregl, esc, problem, cfg }, spec) {
  const PID = spec.id, POINTS = PID, OUTLINES = `${PID}-outlines`;
  const UNCLUSTERED = ['!', ['has', 'point_count']];
  const ids = [`${PID}-fill`, `${PID}-line`, `${PID}-dots-far`, `${PID}-dots-near`, `${PID}-hit`];
  let on = false, ready = null, markers = new Map(), shown = new Map(), popup = null, pending = null;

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
        el.setAttribute('aria-label', `${p.point_count} ${spec.what ?? 'sites'}, zoom in`);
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

  // The card opens with one corner pointing at the dot, a fixed distance away, on whichever side has room: below and right of a dot in
  // the top left of the screen, above and left of one in the bottom right, and so on. `at` is the dot (or the click on an outline).
  const GAP = 9;
  const OFFSET = { 'top-left': [GAP, GAP], 'top-right': [-GAP, GAP], 'bottom-left': [GAP, -GAP], 'bottom-right': [-GAP, -GAP] };
  function open(at, p) {
    popup?.remove();
    const pt = map.project(at), box = map.getCanvas();
    const anchor = `${pt.y < box.clientHeight / 2 ? 'top' : 'bottom'}-${pt.x < box.clientWidth / 2 ? 'left' : 'right'}`;
    popup = new maplibregl.Popup({ className: 'site-popup', maxWidth: '280px', closeButton: true, focusAfterOpen: false, anchor, offset: OFFSET })
      .setLngLat(at).setHTML(spec.card(p)).addTo(map);
  }

  async function build() {
    try {
      const { points, outlines } = await spec.load();
      map.addSource(POINTS, { type: 'geojson', data: pending ?? points, cluster: true, clusterRadius: cfg.clusterRadius, clusterMaxZoom: cfg.clusterMaxZoom });
      const dot = { 'circle-color': spec.dot ?? cfg.dot, 'circle-radius': cfg.radius, 'circle-stroke-color': spec.stroke ?? cfg.line, 'circle-stroke-width': 1.5 };
      const hitLayers = [`${PID}-hit`];
      if (outlines) {
        map.addSource(OUTLINES, { type: 'geojson', data: outlines });
        map.addLayer({ id: `${PID}-fill`, type: 'fill', source: OUTLINES, minzoom: cfg.outlineZoom, paint: { 'fill-color': cfg.dot, 'fill-opacity': 0.6 } });
        map.addLayer({ id: `${PID}-line`, type: 'line', source: OUTLINES, minzoom: cfg.outlineZoom, paint: { 'line-color': cfg.line, 'line-width': 1.5 } });
        hitLayers.push(`${PID}-fill`);
      }
      // Below outlineZoom every site is a dot; from there on only the sites without an outline stay dots.
      map.addLayer({ id: `${PID}-dots-far`, type: 'circle', source: POINTS, maxzoom: outlines ? cfg.outlineZoom : 24, filter: UNCLUSTERED, paint: dot });
      if (outlines) map.addLayer({ id: `${PID}-dots-near`, type: 'circle', source: POINTS, minzoom: cfg.outlineZoom, filter: ['all', UNCLUSTERED, ['!', ['has', 'p']]], paint: dot });
      map.addLayer({ id: `${PID}-hit`, type: 'circle', source: POINTS, filter: UNCLUSTERED, paint: { 'circle-radius': cfg.radius + 6, 'circle-color': '#000', 'circle-opacity': 0 } });
      for (const id of hitLayers) {
        map.on('click', id, (e) => { const f = e.features?.[0]; if (f) open(f.geometry.type === 'Point' ? f.geometry.coordinates : e.lngLat, f.properties); });
        map.on('mouseenter', id, () => { map.getCanvas().style.cursor = 'pointer'; });
        map.on('mouseleave', id, () => { map.getCanvas().style.cursor = ''; });
      }
      map.on('render', soon);
      apply();
    } catch (e) { ready = null; problem(`${spec.name ?? 'Vacant and derelict sites'} could not be loaded (${e.message}).`); }
  }
  function apply() {
    for (const id of ids) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
    if (on) soon(); else { clearClusters(); popup?.remove(); }
  }
  return {
    set(v) { on = v; if (v && !ready) ready = build(); else apply(); },
    // Replace the points (a GeoJSON FeatureCollection); the clusters are worked out again.
    setPoints(fc) {
      pending = fc; popup?.remove();
      if (map.getSource(POINTS)) { map.getSource(POINTS).setData(fc); clearClusters(); soon(); }
    },
    // Is there a dot (or outline) of this layer under this screen point? The page then leaves the click to its card.
    hit(point) { return on ? map.queryRenderedFeatures(point, { layers: [`${PID}-hit`, `${PID}-fill`].filter((l) => map.getLayer(l)) }).length > 0 : false; },
  };
}

export function createSites(map, deps, cfg = deps.cfg) {
  const { esc } = deps;
  const row = (k, v) => (v ? `<div><span>${k}</span> ${esc(v)}</div>` : '');
  const card = (p) => {
    const size = p.h != null ? `${Number(p.h).toLocaleString('en-GB', { maximumFractionDigits: 2 })} ha` : '';
    return `<div class="site-card"><b>${esc(p.n || 'Unnamed site')}</b><p>${esc([p.t, size].filter(Boolean).join(' · '))}</p>`
      + row('Address', p.a) + row('Previous use', p.u) + row(p.t === 'brownfield' ? 'Planning' : 'Development', p.d) + row('Owner', p.o)
      + (p.m ? row('Homes allowed', `up to ${p.m}`) : '') + `</div>`;
  };
  const load = async () => {
    const [points, outlines] = await Promise.all([cfg.points, cfg.outlines].map((u) => fetch(u).then((r) => { if (!r.ok) throw new Error(`${u} answered ${r.status}`); return r.json(); })));
    return { points, outlines };
  };
  return createPointLayer(map, deps, { id: 'site', load, card, dot: cfg.dot, what: 'sites' });
}
