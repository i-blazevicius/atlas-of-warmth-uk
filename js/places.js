// Places that opened or closed between two Ordnance Survey releases (data/os-places.json, tools/build_os_places.py), drawn
// as clustered dots by the same layer as the vacant and derelict sites. The Community Spaces controls call update() with the
// chosen window and types; nothing is fetched until the first time the dots are switched on.
import { createPointLayer } from './sites.js';

export function createPlaces(map, deps, cfg, sitesCfg) {
  const { esc } = deps;
  const full = { ...sitesCfg, ...cfg };
  let data = null, undata = null, last = null, timer = 0, on = false, loading = null, unLoading = null;
  const empty = { type: 'FeatureCollection', features: [] };
  const fetchJson = (url) => fetch(url).then((r) => { if (!r.ok) throw new Error(`${url} answered ${r.status}`); return r.json(); });

  const card = (p) => `<div class="site-card"><b>${esc(p.n || 'Unnamed place')}</b><p>${esc(p.t)}</p>`
    + `<div><span>${{ o: 'Opened', c: 'Closed', u: 'Unchanged' }[p.s]}</span> ${esc(p.w)}</div></div>`;
  const make = (id, dot, load) => createPointLayer(map, { ...deps, cfg: { ...full, radius: id === 'place' ? full.radius : full.radius - 1 } }, {
    id, what: 'places', name: 'The places', card, stroke: cfg.outline, dot, load: async () => { await load(); return { points: empty }; },
  });
  const changed = make('place', ['match', ['get', 's'], 'o', cfg.opened, cfg.closed], () => (loading ??= fetchJson(cfg.file).then((d) => { data = d; })));
  const unchanged = make('place-same', cfg.unchanged, () => (unLoading ??= fetchJson(cfg.unchangedFile).then((d) => { undata = d; })));

  function features(src, pick) {
    const w = src.windows.indexOf(last.win);
    if (w < 0) return [];
    const ok = src.categories.map((id) => last.types.has(id)), names = src.categories.map((id) => last.label(id));
    const when = `between ${last.from} and ${last.to}`, out = [];
    for (const [lon, lat, ci, flags, name] of src.rows) {
      if (!ok[ci]) continue;
      const s = pick(flags, w);
      if (s) out.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] }, properties: { n: name, t: names[ci], s, w: when } });
    }
    return out;
  }
  const fc = (f) => ({ type: 'FeatureCollection', features: f });
  const fromChanged = () => {
    const k = last.kinds, want = { 1: k.o && 'o', 2: k.c && 'c' };
    return fc(features(data, (flags, w) => want[(flags >> (2 * w)) & 3] || null));
  };
  const fromUnchanged = () => fc(features(undata, (flags, w) => ((flags >> w) & 1 ? 'u' : null)));

  // args: { on, win (window id), from, to (texts), types (Set of category ids), label(id), kinds: { o, c, u } }
  function update(args) {
    last = args;
    const wasOn = on;
    on = !!args.on;
    const wantC = on && (args.kinds.o || args.kinds.c), wantU = on && args.kinds.u;
    if (!on) { clearTimeout(timer); changed.set(false); unchanged.set(false); return; }
    clearTimeout(timer);
    timer = setTimeout(async () => {
      try {
        if (wantC) await (loading ??= fetchJson(cfg.file).then((d) => { data = d; }));
        if (wantU) await (unLoading ??= fetchJson(cfg.unchangedFile).then((d) => { undata = d; }));
      } catch (e) { deps.problem(`The places could not be loaded (${e.message}).`); return; }
      if (!on || last !== args) return;
      changed.set(!!wantC); unchanged.set(!!wantU);
      if (wantC) changed.setPoints(fromChanged());
      if (wantU) unchanged.setPoints(fromUnchanged());
    }, wasOn ? 250 : 0);
  }
  return { update, hit: (pt) => changed.hit(pt) || unchanged.hit(pt) };
}
