"""Mortgage possession actions per council: data/possessions.csv.

Reads source/possessions/LA_CSV.csv (Ministry of Justice, mortgage and landlord possession statistics, local authority CSV:
quarterly counts per council, England and Wales) and writes, for each of three periods (calendar 2011, calendar 2021 and the year to
September 2026 = Q4 2025 + Q1 to Q3 2026), mortgage possession claims and repossessions by county court bailiffs, as a count and as a
rate per 100,000 households.

The old councils of 2011 and 2021 are added up into today's councils (MERGED below: the 2019 to 2023 mergers), then the figures
are divided by the councils' households in the 2021 Census (data/households.csv through data/area-council.csv), for all three
periods. Cases the courts could not place in a council ("Not Identified") are left out of the councils.

    python3 tools/build_possessions.py
"""
import pandas as pd

SRC = 'source/possessions/LA_CSV.csv'
PERIODS = {'2011': lambda d: d.year == 2011,
           '2021': lambda d: d.year == 2021,
           '2026': lambda d: ((d.year == 2025) & (d.quarter == 'Q4')) | ((d.year == 2026) & d.quarter.isin(['Q1', 'Q2', 'Q3']))}
ACTIONS = {'claims': 'Claims', 'repossessions': 'Repossessions'}

from merged_councils import MERGED

councils = pd.read_csv('data/councils.csv', dtype=str)
name_of, current = dict(zip(councils.code, councils.name)), set(councils.code)
hh = pd.read_csv('data/households.csv', dtype={'code': str})
ac = pd.read_csv('data/area-council.csv', dtype=str)
households = hh.merge(ac, on='code').groupby('council').households.sum()

d = pd.read_csv(SRC, dtype={'la_code': str})
d = d[(d.possession_type == 'Mortgage') & d.possession_action.isin(ACTIONS.values())]
d['council'] = d.la_code.map(lambda c: MERGED.get(c, c))
unplaced = d[~d.council.isin(current) & (d.la_code != '1000')]
print('Codes not in today\'s councils:', sorted(unplaced.la_code.unique()))

out = pd.DataFrame(index=sorted(c for c in current if c[0] in 'EW'))
out.index.name = 'code'
out['name'] = [name_of[c] for c in out.index]
out['nation'] = [c[0] for c in out.index]
out['households'] = [int(households.get(c, 0)) for c in out.index]
for p, pick in PERIODS.items():
    for k, action in ACTIONS.items():
        n = d[pick(d) & (d.possession_action == action) & d.council.isin(current)].groupby('council').value.sum()
        out[f'{k} count {p}'] = n.reindex(out.index)
        out[f'{k} {p}'] = (out[f'{k} count {p}'] / out.households * 1e5).where(out.households > 0).round(1)
    # a council that is in the data for the period but has no row for an action had none
    seen = d[pick(d) & d.council.isin(current)].council.unique()
    for k in ACTIONS:
        m = out.index.isin(seen) & out[f'{k} count {p}'].isna()
        out.loc[m, f'{k} count {p}'] = 0
        out.loc[m, f'{k} {p}'] = 0.0
    print(p, 'councils with figures:', out[f'claims {p}'].notna().sum(), '| claims', int(out[f'claims count {p}'].sum()),
          '| not placed in a council:', int(d[pick(d) & (d.possession_action == 'Claims') & ~d.council.isin(current)].value.sum()))
out.to_csv('data/possessions.csv')
print(len(out), 'councils; without figures:', out[out['claims 2026'].isna()].name.tolist())
