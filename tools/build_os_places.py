"""Ordnance Survey Points of Interest as one compact file for the map: data/os-places.json.

Reads source/os_poi_points.csv (one row per place per OS release: release, category, classname, name, ref_no, lad_code, lon, lat).
Opened and closed places follow the same rule as the council figures in data/community-spaces.csv (see source/map/categories_os.json, notes; the points agree with those totals closely for
pubs and libraries and to within a few per cent for most other categories, but not exactly, as their matching details are not recorded):
a place is new to a window (or gone from it) when it is in one release and not the other AND no place of the same category lies within 100 m
in the other release (about 20% of OS reference numbers change between releases while the place stays, so plain reference numbers overstate churn).

Also data/os-places-unchanged.json (same shape, one bit per window = unchanged in that window).
Output: { releases, categories, windows, rows }, one row per place (reference number within a category) that opens or closes in at least one window:
[lon, lat, category index, flags, name]; `flags` holds two bits per window, in the order of `windows` (1 = opened, 2 = closed).

    python3 tools/build_os_places.py
"""
import json, os
import numpy as np, pandas as pd
from pyproj import Transformer
from scipy.spatial import cKDTree

d = pd.read_csv('source/os_poi_points.csv', dtype={'ref_no': str, 'release': str})
releases = sorted(d.release.unique())
order = json.load(open('source/map/categories_os.json'))['layers'][0]['categories']
group = {c: c for c in order}                       # "same class" = same category (matching within the wider class groups fits the council figures worse)
cats = sorted(d.category.unique(), key=order.index)
x, y = Transformer.from_crs(4326, 27700, always_xy=True).transform(d.lon.values, d.lat.values)
d['x'], d['y'] = x, y
d['grp'] = d.category.map(group)
windows = [f'{a}_{b}' for i, a in enumerate(releases) for b in releases[i + 1:]]

flags = {}            # (ref_no, category) -> int
def flag(key, bits): flags[key] = flags.get(key, 0) | bits
for g in sorted(set(group.values())):
    members = [c for c in cats if group[c] == g]
    per = {r: d[(d.grp == g) & (d.release == r)] for r in releases}
    tree = {r: cKDTree(per[r][['x', 'y']].values) for r in releases}
    refs = {r: set(zip(per[r].ref_no, per[r].category)) for r in releases}
    for wi, w in enumerate(windows):
        a, b = w.split('_')
        for src, other, bit in ((b, a, 1), (a, b, 2)):          # in `src` only: opened (src is the later release) or closed
            p = per[src]
            new = p[[(r, c) not in refs[other] for r, c in zip(p.ref_no, p.category)]]
            if len(new):
                dist, _ = tree[other].query(new[['x', 'y']].values)
                for ref, c in zip(new.ref_no.values[dist > 100], new.category.values[dist > 100]): flag((ref, c), bit << (2 * wi))

last = d.sort_values('release').groupby(['ref_no', 'category'], sort=False).tail(1)
last = last[[(r, c) in flags for r, c in zip(last.ref_no, last.category)]]
ci = {c: i for i, c in enumerate(cats)}
rows = [[round(r.lon, 5), round(r.lat, 5), ci[r.category], flags[(r.ref_no, r.category)], '' if pd.isna(r['name']) else str(r['name'])[:60]] for _, r in last.iterrows()]
rows.sort(key=lambda r: (r[2], r[0]))
json.dump({'releases': releases, 'categories': cats, 'windows': windows, 'rows': rows}, open('data/os-places.json', 'w'), separators=(',', ':'), ensure_ascii=False)
print(len(rows), 'places that open or close in some window,', os.path.getsize('data/os-places.json') // 1000, 'kB')

# Unchanged places, in a second file that the page fetches only when "unchanged" is ticked: for each window, the places of the later
# release that did not open (they were in the earlier release, by reference number or within 100 m). One bit per window.
unch = {}
for wi, w in enumerate(windows):
    later = w.split('_')[1]
    sub = d[d.release == later]
    for ref, c in zip(sub.ref_no.values, sub.category.values):
        if not (flags.get((ref, c), 0) >> (2 * wi)) & 1: unch[(ref, c)] = unch.get((ref, c), 0) | (1 << wi)
every = d.sort_values('release').groupby(['ref_no', 'category'], sort=False).tail(1)
every = every[[(r, c) in unch for r, c in zip(every.ref_no, every.category)]]
urows = [[round(r.lon, 5), round(r.lat, 5), ci[r.category], unch[(r.ref_no, r.category)], '' if pd.isna(r['name']) else str(r['name'])[:50]] for _, r in every.iterrows()]
urows.sort(key=lambda r: (r[2], r[0]))
json.dump({'windows': windows, 'categories': cats, 'rows': urows}, open('data/os-places-unchanged.json', 'w'), separators=(',', ':'), ensure_ascii=False)
print(len(urows), 'unchanged places,', os.path.getsize('data/os-places-unchanged.json') // 1000, 'kB')

# Check against the council figures on the map.
cs = pd.read_csv('data/community-spaces.csv'); cs = cs[cs.layer == 'os']
bad = 0; err = {}
for wi, w in enumerate(windows):
    for c in cats:
        mine = [(r[3] >> (2 * wi)) & 3 for r in rows if cats[r[2]] == c]
        t = cs[(cs.window == w) & (cs.category == c)]
        want = (int(t.gains.sum()), int(t.losses.sum())), (mine.count(1), mine.count(2))
        err.setdefault(c, []).append(sum(abs(p - q) for p, q in zip(*want)) / max(1, sum(want[0])))
        if want[0] != want[1]:
            bad += 1
            if bad < 8: print('differs', w, c, 'council figures', want[0], 'points', want[1])

print('windows x categories that differ from the council figures:', bad, 'of', len(windows) * len(cats))
print('mean gap to the council figures, as a share of them:', {c.split('.')[1]: round(float(np.mean(v)), 3) for c, v in err.items()})
