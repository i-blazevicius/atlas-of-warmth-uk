"""Empty homes and vacant or derelict sites per council: data/empty-derelict.csv, and the site points and outlines for the map.

Council figures (England, Scotland, Wales; rates use the councils' 2021 Census households, data/households.csv through data/area-council.csv):
  lte YYYY    long-term empty homes (empty 6 months or more), per 1,000 households, 2013 to 2025
                England: Live Table 615 "All long-term vacants" (council tax base, October); Scotland: "Empty Properties (6 months +)" (September),
                where a council with 0 is treated as having no figure (early zeros are returns that could not tell empty homes from second homes)
  wce YYYY    Wales only: dwellings exempt from Council Tax as "C - Empty and unfurnished" (a short-term exemption, not the same as long-term empty)
  sites       vacant and derelict sites per 10,000 households: Scotland's Vacant and Derelict Land Register (2025), England's brownfield land registers
  The count columns ('lte count YYYY', 'wce count YYYY', 'sites count', 'sites ha') carry the numbers behind each rate.

Map layers: data/sites-points.geojson (one point per site, clustered in the page) and data/sites-outlines.geojson (Scottish site outlines).

    python3 tools/build_empty.py
"""
import json, re, sys
import numpy as np, pandas as pd, geopandas as gpd
sys.path.insert(0, 'tools')
from merged_councils import MERGED

YEARS = list(range(2013, 2026))
councils = pd.read_csv('data/councils.csv', dtype=str)
name_of, current = dict(zip(councils.code, councils.name)), set(councils.code)
hh = pd.read_csv('data/households.csv', dtype={'code': str})
ac = pd.read_csv('data/area-council.csv', dtype=str)
households = hh.merge(ac, on='code').groupby('council').households.sum()
out = pd.DataFrame(index=sorted(c for c in current if c[0] in 'ESW'))
out.index.name = 'code'
out['name'] = [name_of[c] for c in out.index]
out['nation'] = [c[0] for c in out.index]
out['households'] = [int(households.get(c, 0)) for c in out.index]
canon = lambda s: re.sub(r'[^a-z]', '', s.lower().replace('&', 'and').replace('city of', '').replace(', city of', ''))

def add(kind, year, counts, per):
    """counts: Series by council code (one nation at a time: later calls fill in the other councils); rate per `per` households."""
    ck, rk = (f'{kind} count {year}', f'{kind} {year}') if year else (f'{kind} count', kind)
    c = counts.reindex(out.index)
    out[ck] = c if ck not in out else out[ck].combine_first(c)
    out[rk] = (out[ck] / out.households * per).where(out.households > 0).round(2)

# ── England: Live Table 615, long-term vacants ──
e = pd.read_excel('source/empty/england_table_615.ods', sheet_name='All_long_term_vacants', header=2, dtype=object)
e = e[e['ONS code'].astype(str).str.match(r'^E0[6789]')]
for col in e.columns[2:]:
    pass
datecols = [c for c in e.columns if re.match(r'\d\d/\d\d/\d{4}', str(c))]
print('England codes:', len(e), '| years:', [str(c)[-4:] for c in datecols][-3:])
for y in YEARS:
    col = next(c for c in datecols if str(c).endswith(str(y)))
    v = pd.to_numeric(e.set_index('ONS code')[col], errors='coerce')     # [x] and [z] become NaN
    own = v[v.index.isin(current)]
    old = v[~v.index.isin(current)].dropna()
    merged = old.groupby(old.index.map(lambda c: MERGED.get(c, c))).sum(min_count=1)
    merged = merged[merged.index.isin(current)]
    total = own.dropna().combine_first(merged)
    unplaced = [c for c in old.index if MERGED.get(c, c) not in current]
    if y in (2013, 2025): print(y, 'England councils with a figure:', total.index.isin(out.index).sum(), '| old codes not placed:', unplaced[:8])
    add('lte', y, total, 1000)

# ── Scotland: empty properties (6 months +) ──
s = pd.read_excel('source/empty/scotland_empty.xlsx', sheet_name='Empty Properties (6 months +)', header=3)
s = s[s['Local Authority'].notna() & (s['Local Authority'] != 'Scotland')]
scot = {canon(n): c for c, n in name_of.items() if c[0] == 'S'}
s['code'] = s['Local Authority'].map(lambda n: scot.get(canon(str(n))))
print('Scottish rows not matched:', s[s.code.isna()]['Local Authority'].tolist())
s = s.dropna(subset=['code']).set_index('code')
s.columns = [int(float(c)) if re.match(r'^\d{4}(\.0)?$', str(c)) else c for c in s.columns]
for y in YEARS:
    v = pd.to_numeric(s[y], errors='coerce').where(lambda x: x > 0)
    add('lte', y, v, 1000)

# ── Wales: exempt as empty and unfurnished (class C) ──
w = pd.read_csv('source/empty/wales_exempt.csv')
w = w[w['Exemption class'].str.startswith('C -')]
for y in YEARS:
    v = w[w.Year == f'{y}-{str(y + 1)[2:]}'].set_index('Authority_reference')['Data values']
    add('wce', y, pd.to_numeric(v, errors='coerce'), 1000)
print('Wales councils with a figure in 2025:', out['wce 2025'].notna().sum())

# ── Sites ──
lad = gpd.read_file('source/LAD_May2026_UK_BGC.gpkg')[['LAD26CD', 'geometry']]
# Scotland: Vacant and Derelict Land Register polygons
sv = gpd.read_file('source/empty/scotland_vdl.gpkg')
sv['ha'] = pd.to_numeric(sv.site_size, errors='coerce')
# England: brownfield land registers (entries still on the register: no end date)
b = pd.read_csv('source/empty/england_brownfield.csv', low_memory=False)
b = b[b['end-date'].isna() & b.point.notna()].copy()
xy = b.point.str.extract(r'POINT\s*\(\s*(-?[\d.]+)\s+(-?[\d.]+)\s*\)').astype(float)
ok = xy[0].notna() & xy[1].notna() & xy[0].between(-9, 2.5) & xy[1].between(49.5, 56)
print('Entries with an unreadable or out-of-range point dropped:', int((~ok).sum()))
b, xy = b[ok].copy(), xy[ok]
b = gpd.GeoDataFrame(b, geometry=gpd.points_from_xy(xy[0], xy[1]), crs=4326)
b = b[b.geometry.notna() & ~b.geometry.is_empty]
bj = gpd.sjoin(b.to_crs(27700), lad, how='left', predicate='within')
print('England brownfield entries:', len(b), '| outside every council:', bj.LAD26CD.isna().sum())
b['council'] = bj.LAD26CD.values
b = b[b.council.fillna('E').str[0] == 'E'].copy()      # England's registers only (a few points fall just across a border)
b['ha'] = pd.to_numeric(b.hectares, errors='coerce')
cnt = pd.concat([sv.groupby('la_s_code').size(), b[b.council.notna()].groupby('council').size()])
ha = pd.concat([sv.groupby('la_s_code').ha.sum(), b[b.council.notna()].groupby('council').ha.sum()])
out['sites count'] = cnt.reindex(out.index)
out['sites ha'] = ha.reindex(out.index).round(1)
out['sites'] = (out['sites count'] / out.households * 1e4).where(out.households > 0).round(2)
print('Councils with sites:', out['sites count'].notna().sum(), '| England', out[out.nation == 'E']['sites count'].notna().sum(), '| Scotland', out[out.nation == 'S']['sites count'].notna().sum())
out.to_csv('data/empty-derelict.csv')

# ── Map layers ──
SC_TYPE = {'Derelict': 'derelict', 'Vacant Land': 'vacant land', 'Vacant Land and Buildings': 'vacant land and buildings'}
def clip(x, n):
    x = '' if pd.isna(x) else str(x).strip()
    return x if len(x) <= n else x[:n - 1] + '…'
feats, outl = [], []
svw = sv.to_crs(4326)
for i, r in svw.iterrows():
    g = r.geometry
    p = sv.geometry[i].representative_point()
    pt = gpd.GeoSeries([p], crs=27700).to_crs(4326).iloc[0]
    props = {'n': clip(r.site_name, 70), 't': SC_TYPE.get(r.site_type, r.site_type), 'h': r.ha, 'a': clip(r.address, 80), 'u': clip(r.previous_use, 40),
             'd': clip(r.development_potential, 60), 'o': clip(r.owner_1, 50), 'p': 1}
    feats.append({'type': 'Feature', 'properties': props, 'geometry': {'type': 'Point', 'coordinates': [round(pt.x, 5), round(pt.y, 5)]}})
sv_simple = sv.copy(); sv_simple['geometry'] = sv.geometry.simplify(2, preserve_topology=True)
sv_simple = sv_simple.to_crs(4326); sv_simple['geometry'] = sv_simple.geometry.set_precision(1e-5)
for i, r in sv_simple.iterrows():
    if r.geometry.is_empty: continue
    outl.append({'type': 'Feature', 'properties': feats[list(sv.index).index(i)]['properties'], 'geometry': json.loads(gpd.GeoSeries([r.geometry]).to_json())['features'][0]['geometry']})
bj_ = b.join(pd.Series(b.council).map(name_of).rename('cn'), rsuffix='_')
PP = {'permissioned': 'planning permission granted', 'not-permissioned': 'no planning permission', 'pending-decision': 'planning decision pending'}
for _, r in b.iterrows():
    props = {'n': clip(r['name'] if pd.notna(r['name']) else r.reference, 70), 't': 'brownfield', 'h': None if pd.isna(r.ha) else round(r.ha, 2), 'a': clip(r['site-address'], 70),
             'd': PP.get(r['planning-permission-status'], clip(r['planning-permission-status'], 40)),
             'o': {'owned-by-a-public-authority': 'public authority', 'not-owned-by-a-public-authority': 'not a public authority'}.get(r['ownership-status'], ''),
             }
    if pd.notna(r['maximum-net-dwellings']): props['m'] = int(r['maximum-net-dwellings'])
    feats.append({'type': 'Feature', 'properties': {k: v for k, v in props.items() if v not in ('', None)}, 'geometry': {'type': 'Point', 'coordinates': [round(r.geometry.x, 5), round(r.geometry.y, 5)]}})
dump = lambda path, fc: open(path, 'w').write(json.dumps({'type': 'FeatureCollection', 'features': fc}, separators=(',', ':'), ensure_ascii=False))
dump('data/sites-points.geojson', feats); dump('data/sites-outlines.geojson', outl)
import os
print('points', len(feats), os.path.getsize('data/sites-points.geojson') // 1000, 'kB | outlines', len(outl), os.path.getsize('data/sites-outlines.geojson') // 1000, 'kB')
