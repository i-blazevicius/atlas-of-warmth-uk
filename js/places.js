// Places that opened or closed between two Ordnance Survey releases (data/os-places.json, tools/build_os_places.py), drawn
// as clustered dots by the same layer as the vacant and derelict sites. The Community Spaces controls call update() with the
// chosen window and types; nothing is fetched until the first time the dots are switched on.
import { createPointLayer } from './sites.js';

export function createPlaces(map, deps, cfg, sitesCfg) {
  const { esc } = deps;
  const full = { ...sitesCfg, ...cfg };
  let data = null, loading = null, last = null, timer = 0, on = false;
  const empty = { type: 'FeatureCollection', features: [] };

  const card = (p) => `<div class="site-card"><b>${esc(p.n || 'Unnamed place')}</b><p>${esc(p.t)}</p>`
    + `<div><span>${p.s === 'o' ? 'Opened' : 'Closed'}</span> ${esc(p.w)}</div></div>`;
  const layer = createPointLayer(map, { ...deps, cfg: full }, {
    id: 'place', what: 'places', name: 'The places', card, stroke: cfg.outline,
    dot: ['match', ['get', 's'], 'o', cfg.opened, cfg.closed],
    load: async () => { await fetchData(); return { points: build() }; },
  });
  // The layer takes its first points from build(), so keep `last` ready before it is switched on.
  function fetchData() {
    loading ??= fetch(cfg.file).then((r) => { if (!r.ok) throw new Error(`${cfg.file} answered ${r.status}`); return r.json(); }).then((d) => { data = d; });
    return loading;
  }
  function build() {
    if (!data || !last) return empty;
    const w = data.windows.indexOf(last.win), shift = 2 * w;
    if (w < 0) return empty;
    const cats = data.categories.map((id) => last.types.has(id)), names = data.categories.map((id) => last.label(id));
    const when = `between ${last.from} and ${last.to}`;
    const features = [];
    for (const [lon, lat, ci, flags, name] of data.rows) {
      const f = (flags >> shift) & 3;
      if (!f || !cats[ci]) continue;
      features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] }, properties: { n: name, t: names[ci], s: f === 1 ? 'o' : 'c', w: when } });
    }
    return { type: 'FeatureCollection', features };
  }
  // args: { on, win (window id), from, to (texts), types (Set of category ids), label(id) }
  function update(args) {
    const was = on;
    on = !!args.on;
    last = args;
    if (!on) { if (was) layer.set(false); return; }
    clearTimeout(timer);
    timer = setTimeout(async () => {
      try { await fetchData(); } catch (e) { deps.problem(`The places could not be loaded (${e.message}).`); return; }
      if (!on) return;
      const fc = build();
      layer.set(true);
      layer.setPoints(fc);
    }, was ? 250 : 0);
  }
  return { update, hit: (pt) => layer.hit(pt) };
}
