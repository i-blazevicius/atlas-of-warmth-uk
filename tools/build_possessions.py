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

# Old council code -> the council that covers it today. (Recodes of the same area, and areas merged into a larger one.)
MERGED = {
    'E08000016': 'E08000038', 'E08000019': 'E08000039', 'E08000020': 'E08000037',          # Barnsley, Sheffield, Gateshead (recoded)
    'E06000048': 'E06000057',                                                              # Northumberland
    'E07000097': 'E07000242', 'E07000100': 'E07000240', 'E07000101': 'E07000243', 'E07000104': 'E07000241',   # Hertfordshire recodes
    'E07000201': 'E07000245', 'E07000204': 'E07000245', 'E07000205': 'E07000244', 'E07000206': 'E07000244',   # West and East Suffolk
    'E07000190': 'E06000066', 'E07000191': 'E06000066', 'E07000187': 'E06000066', 'E07000188': 'E06000066', 'E07000189': 'E06000066', 'E07000246': 'E06000066',   # Somerset
    'E06000028': 'E06000058', 'E06000029': 'E06000058', 'E07000048': 'E06000058',          # Bournemouth, Christchurch and Poole
    'E07000049': 'E06000059', 'E07000050': 'E06000059', 'E07000051': 'E06000059', 'E07000052': 'E06000059', 'E07000053': 'E06000059',  # Dorset
    'E07000004': 'E06000060', 'E07000005': 'E06000060', 'E07000006': 'E06000060', 'E07000007': 'E06000060',   # Buckinghamshire
    'E07000150': 'E06000061', 'E07000152': 'E06000061', 'E07000153': 'E06000061', 'E07000156': 'E06000061',   # North Northamptonshire
    'E07000151': 'E06000062', 'E07000154': 'E06000062', 'E07000155': 'E06000062',          # West Northamptonshire
    'E07000026': 'E06000063', 'E07000028': 'E06000063', 'E07000029': 'E06000063',          # Cumberland
    'E07000027': 'E06000064', 'E07000030': 'E06000064', 'E07000031': 'E06000064',          # Westmorland and Furness
    'E07000163': 'E06000065', 'E07000164': 'E06000065', 'E07000165': 'E06000065', 'E07000166': 'E06000065',
    'E07000167': 'E06000065', 'E07000168': 'E06000065', 'E07000169': 'E06000065',          # North Yorkshire
}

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
