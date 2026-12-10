// ─────────────────────────────────────────────────────────────
//  Settings. Everything you are likely to want to change lives in this file.
//  Fonts and colours of the page and map come from data/styles.json; css/style.css holds the built-in values.
//  If the map stops loading after an edit here, it shows error E1: undo the last change on GitHub.
// ─────────────────────────────────────────────────────────────

export default {

  // Working title (the repository's name). Shown in the control panel and the browser tab.
  title: 'Atlas of Warmth UK',

  // Households per small area (data/households.csv, built by tools/build_households.py): shown in the click panel and used for
  // the household count of a highlighted legend class.
  households: { file: 'data/households.csv' },

  data: {
    styles: 'data/styles.json',
  },

  // Base map under the data: OpenFreeMap (free, no key; attribution is shown automatically, bottom right).
  // Place names are drawn above the data; everything else below it.
  underlay: {
    style: 'https://tiles.openfreemap.org/styles/positron',
    label: 'Base map',
    opacity: 1,                       // starting opacity, 0…1
    labels: true,                     // place names on at start
    labelsMask: 'data/uk-mask.json',  // labels outside this outline are hidden (tools/build_uk_mask.py); remove to show all
    hideRoadNumbers: true,            // road numbers and motorway shields are never drawn; street names stay
  },

  // Boundaries: PMTiles files holding only the shapes and the area code (tools/build_tiles.py).
  // `codes` says which area codes each file holds, so a dataset row finds its shape.
  areas: {
    lsoa: {
      file: 'data/tiles/lsoa-2021-ew.pmtiles',
      layer: 'areas', code: 'code',
      codes: '^[EW]01',
      centroids: 'data/lsoa-2021-ew-centroids.csv',   // one point per area, to move to an area opened by a link
      label: 'LSOA (2021), England and Wales',
    },
    dz: {
      file: 'data/tiles/dz-2011-s.pmtiles',
      layer: 'areas', code: 'code',
      codes: '^S01',
      centroids: 'data/dz-2011-s-centroids.csv',
      label: 'Data zones (2011), Scotland',
    },
    soa: {
      file: 'data/tiles/soa-2001-n.pmtiles',
      layer: 'areas', code: 'code',
      codes: '^95',
      centroids: 'data/soa-2001-n-centroids.csv',
      label: 'Super Output Areas (2001), Northern Ireland',   // built from the 2001 output areas: tools/build_ni_soa.py
    },
    // An optional area set is drawn only for a measure that lists it in its `areas` (the others are drawn for every measure
    // without an `areas` list). `lines: false` leaves out its own boundary lines (the outlines below draw local authorities).
    lad: {
      file: 'data/tiles/lad-2026.pmtiles',
      layer: 'areas', code: 'code',
      codes: '^(E0[6-9]|W06|S12|N09)',
      centroids: 'data/lad-2026-centroids.csv',
      label: 'Local authorities (May 2026)',
      optional: true, lines: false,
    },
  },

  // Administrative outlines over the data (tools/build_outlines.py): only borders between neighbouring areas, no coast.
  // Each has a white casing under it so it reads over dark colours. `width` is [at zoom 5, at zoom 12] in pixels;
  // `from` is the zoom it fades in at.
  outlines: {
    file: 'data/tiles/outlines.pmtiles',
    layers: [
      // The coastline is drawn first (below the borders) but listed first in the menu; it is the outer edge of the four nations.
      { id: 'coast', label: 'Coastline', color: '#3a3a3a', width: [0.35, 1.1], from: 3, on: true, menuFirst: true },
      { id: 'lads', label: 'Local authorities', color: '#3a3a3a', width: [0.35, 1.1], from: 6, on: true },
      { id: 'regions', label: 'Regions (England)', color: '#222222', width: [0.6, 1.8], from: 4, on: true },
      { id: 'nations', label: 'Nations', color: '#111111', width: [1.1, 2.6], from: 3, on: true },
    ],
  },

  // Compare two measures: a 3 × 3 grid. Rows run from the best third of the vertical measure (bottom) to the worst (top),
  // columns from the best third of the horizontal one (left) to the worst (right); the darkest cell is worst on both.
  // A measure's `worse: 'low'` says a low number is the bad end (deprivation deciles and the EPC measures); otherwise high is bad.
  bivariate: {
    colours: [['#64acbe', '#627f8c', '#574249'], ['#b0d5df', '#ad9ea5', '#985356'], ['#e8e8e8', '#e4acac', '#c85a5a']],
  },

  // The four nations, as they appear in the `nation` column of a dataset.
  nations: { E: 'England', W: 'Wales', S: 'Scotland', N: 'Northern Ireland' },

  // Datasets. Columns are found by header text (exact, then "starts with"), never by position.
  // Each measure colours the map by `<id> decile` and shows `<id> rank` on hover in the click panel.
  // `names` gives each nation's own name for the measure; a nation not listed has no value for it.
  datasets: [
    {
      id: 'deprivation',
      label: 'Deprivation',
      file: 'data/deprivation-uk.csv',
      key: 'code', name: 'name', nation: 'nation',
      parent: { code: 'la_code', name: 'la_name' },
      opacity: 0.8,                   // starting opacity, 0…1
      // Areas ranked in each nation, for "rank 120 of 33,755".
      totals: { E: 33755, W: 1917, S: 6976, N: 890 },
      note: 'Deciles are calculated separately for each nation (1 = most deprived 10% of that nation’s areas), from different indicators, so they are not comparable across borders.',
      sources: {
        E: 'English indices of deprivation 2025 (MHCLG), LSOA 2021.',
        W: 'Welsh Index of Multiple Deprivation 2025 (Welsh Government), LSOA 2021.',
        S: 'Scottish Index of Multiple Deprivation 2020v2 (Scottish Government), data zones 2011. Domain deciles derived from the ranks.',
        N: 'Northern Ireland Multiple Deprivation Measure 2017 (NISRA), SOA 2001 (shapes merged from NISRA’s 2001 output areas). Deciles derived from the ranks.',
      },
      licence: 'Data and boundaries under the Open Government Licence v3.0.',
      measures: [
        { id: 'imd', label: 'Overall deprivation',
          names: { E: 'Index of Multiple Deprivation', W: 'Welsh Index of Multiple Deprivation', S: 'Scottish Index of Multiple Deprivation', N: 'Multiple Deprivation Measure' } },
        { id: 'income', label: 'Income', indicators: 'EWSN', names: { E: 'Income', W: 'Income', S: 'Income', N: 'Income' } },
        { id: 'employment', label: 'Employment', indicators: 'EWSN', names: { E: 'Employment', W: 'Employment', S: 'Employment', N: 'Employment' } },
        { id: 'health', label: 'Health', indicators: 'EWSN',
          names: { E: 'Health deprivation and disability', W: 'Health', S: 'Health', N: 'Health deprivation and disability' } },
        { id: 'education', label: 'Education', indicators: 'EWSN',
          names: { E: 'Education, skills and training', W: 'Education', S: 'Education, skills and training', N: 'Education, skills and training' } },
        { id: 'crime', label: 'Crime', indicators: 'EWSN', names: { E: 'Crime', W: 'Community safety', S: 'Crime', N: 'Crime and disorder' } },
        { id: 'access', label: 'Access to services', indicators: 'WSN', names: { W: 'Access to services', S: 'Geographic access to services', N: 'Access to services' } },
        { id: 'housing', label: 'Housing', indicators: 'WS', names: { W: 'Housing', S: 'Housing' } },
        { id: 'barriers', label: 'Barriers to housing and services', indicators: 'E', names: { E: 'Barriers to housing and services' } },
        { id: 'living', label: 'Living environment', indicators: 'EN', names: { E: 'Living environment', N: 'Living environment' } },
        { id: 'physical', label: 'Physical environment', indicators: 'W', names: { W: 'Physical environment' } },
        { id: 'idaci', label: 'Income deprivation affecting children', indicators: 'EN',
          names: { E: 'Income deprivation affecting children (IDACI)', N: 'Children in income-deprived households' } },
        { id: 'idaopi', label: 'Income deprivation affecting older people', indicators: 'EN',
          names: { E: 'Income deprivation affecting older people (IDAOPI)', N: 'Older people in income-deprived households' } },
      ],
      // England's local authorities: rank of average rank, one row per local authority.
      // Indicators behind each domain, read only when a visitor expands a domain in the click panel (tools/build_indicators.py).
      // A measure's `indicators` lists the nations that have them (E, W, S, N).
      indicatorsDir: 'data/indicators/',
      parentRanks: { file: 'data/deprivation-england-lad.csv', key: 'la_code', label: 'local authorities in England' },
    },
    {
      id: 'fuelpoverty', label: 'Fuel poverty',
      file: 'data/fuel-poverty.csv',        // tools/build_fuel_poverty.py
      key: 'code', name: 'name', nation: 'nation',
      parent: { code: 'la_code', name: 'la_name' },
      opacity: 0.8,
      // Measures that are a rate, not a decile: coloured in classes. `breaks` are the class edges in the measure's unit, one list per
      // nation (the same colours, but each nation's own edges: the definitions differ, so areas are only compared within a nation).
      classes: { breaks: { E: [8, 10, 12, 14, 16], S: [26, 29, 32, 35, 38] }, colours: ['#f2f6b4', '#c7e9b4', '#7fcdbb', '#41b6c4', '#2c7fb8', '#253494'], unit: '%' },
      note: 'Share of households in fuel poverty. The definitions differ (England: low income and an energy-inefficient home; Scotland: fuel costs above 10% of income, after housing costs), so each nation has its own class edges: compare areas within a nation only. Wales and Northern Ireland publish no figures for small areas.',
      sources: {
        E: 'Sub-regional fuel poverty in England, 2026 report (2024 data), Department for Energy Security and Net Zero. Modelled from the English Housing Survey.',
        S: 'Scottish House Condition Survey: Local Authority Analysis 2022-2024, Scottish Government. Survey estimates; rounded to whole per cent.',
      },
      licence: 'Open Government Licence v3.0.',
      measures: [
        { id: 'lad', label: 'Local authorities', kind: 'rate', value: 'lad rate', rank: null, areas: ['lad'],
          counts: ['fuel poor households', 'households'], names: { E: 'Households in fuel poverty', S: 'Households in fuel poverty' } },
        // Only for comparing with other measures: every LSOA / data zone takes its local authority's rate (rough, area-level).
        { id: 'ladi', label: 'Local authority rate (shared by its areas)', kind: 'rate', value: 'lad rate inherited', rank: null, areas: ['lsoa', 'dz'],
          compareOnly: true, names: { E: 'Local authority fuel poverty rate', S: 'Local authority fuel poverty rate' } },
        { id: 'lsoa', label: 'LSOAs', kind: 'rate', value: 'lsoa rate', rank: null, areas: ['lsoa', 'dz', 'soa'],
          counts: ['fuel poor households', 'households'], names: { E: 'Households in fuel poverty' },
          caution: 'LSOA figures are modelled estimates: use them to spot general patterns and very high or low areas, not to rank or compare individual LSOAs.' },
      ],
    },
    {
      id: 'epc', label: 'Energy efficiency (EPC)',
      file: 'data/epc.csv',                         // tools/build_epc.py
      key: 'code', name: 'name', nation: 'nation',
      parent: { code: 'la_code', name: 'la_name' },
      opacity: 0.8,
      note: 'Energy performance certificate (EPC) ratings of homes. Only homes with an EPC are counted (certificates are needed when a home is built, sold or let), so coverage is partial. Each nation calculates EPCs a little differently, so it has its own class edges: compare areas within a nation only. England and Wales: LSOAs; Scotland: data zones; Northern Ireland: councils (share of homes with an EPC that are in band C or above, from the 2021 Census).',
      sources: {
        E: 'Energy performance of new and existing dwellings in England and Wales: annual 2026 (live tables LT_1 to LT_3), Ministry of Housing, Communities and Local Government. EPCs lodged April 2016 to March 2026.',
        W: 'Energy performance of new and existing dwellings in England and Wales: annual 2026 (live tables LT_1 to LT_3), Ministry of Housing, Communities and Local Government. EPCs lodged April 2016 to March 2026.',
        S: 'Scottish Energy Performance Certificate Register, domestic EPC data Q4 2016 to Q3 2026, Scottish Government; one current certificate per building, aggregated here by 2011 data zone. Not cleansed by the publisher.',
        N: 'Census 2021 table CT0063, Energy Performance Certificate band by household characteristics, NISRA. Roughly half of households have no EPC.',
      },
      licence: 'Open Government Licence v3.0.',
      measures: [
        { id: 'score', label: 'Median energy rating', kind: 'rate', worse: 'low', value: 'epc score', rank: null, areas: ['lsoa', 'dz', 'soa'],
          counts: ['epc count', 'epc homes'],
          names: { E: 'Median EPC score (higher = more efficient)', W: 'Median EPC score (higher = more efficient)', S: 'Median EPC score (higher = more efficient)' },
          classes: { breaks: { E: [62, 65, 68, 71, 74], W: [62, 65, 68, 71, 74], S: [66, 68, 70, 72, 74] },
                     colours: ['#f2f6c0', '#c5e38f', '#9fd284', '#6fbb78', '#2f9b55', '#006837'] } },
        { id: 'bandc', label: 'Homes in band C or above', kind: 'rate', worse: 'low', value: 'epc band c', rank: null, areas: ['lsoa', 'dz', 'lad'], where: { lad: ['N'] }, unit: '%',
          counts: ['epc count', 'epc homes'],
          names: { E: 'Homes rated band C or above', W: 'Homes rated band C or above', S: 'Homes rated band C or above', N: 'Homes with an EPC rated band C or above' },
          classes: { breaks: { E: [30, 40, 50, 60, 70], W: [30, 40, 50, 60, 70], S: [40, 50, 60, 70, 80], N: [30, 33, 36, 38, 41] },
                     colours: ['#f2f6c0', '#c5e38f', '#9fd284', '#6fbb78', '#2f9b55', '#006837'] } },
        { id: 'co2', label: 'Median CO₂ emissions', kind: 'rate', value: 'epc co2', rank: null, areas: ['lsoa', 'dz', 'soa'], decimals: 1,
          counts: ['epc count', 'epc homes'],
          names: { E: 'Median CO₂ (tonnes a year)', W: 'Median CO₂ (tonnes a year)', S: 'Median CO₂ (tonnes a year)' },
          classes: { breaks: [2.5, 3, 3.5, 4, 4.5], colours: ['#006837', '#2f9b55', '#6fbb78', '#9fd284', '#c5e38f', '#f2f6c0'], unit: ' t' } },
      ],
    },
    // Community Spaces and Communities are worked out from what the visitor ticks (js/community.js), so they have no `measures` here.
    // Community Spaces: change in the number of community spaces per council (tools/build_community_data.py).
    // A source is one layer of data/community-spaces.csv. Sources are kept apart because they overlap (one hall can be in the
    // OpenStreetMap layer and in the charity registers), so their counts are never added together. `windows` limits the
    // from → to pairs offered (leave it out to offer every window in the file): new layers (the Ordnance Survey one,
    // tools/add_os_layer.py) are added by giving them a layer id in the data file and a source here. `unavailable` lists
    // types that cannot be compared from a given start (matched against the start of the window id).
    {
      id: 'spaces', type: 'spaces', label: 'Community Spaces',
      file: 'data/community-spaces.csv', councils: 'data/councils.csv', areaCouncils: 'data/area-council.csv', meta: 'data/community-spaces.json',
      minStart: 3,                          // a percentage needs at least this many at the start
      opacity: 0.8,
      sourceLine: 'Community spaces counted per council; each source is a different record of the same kind of place, so they are not added together.',
      sources: [
        { id: 'cs', label: 'OpenStreetMap', windows: ['2022-2025'],
          note: 'Places mapped by volunteers on OpenStreetMap and checked against Ordnance Survey. Only 2022 to 2025 is shown: over longer periods the count mostly reflects growing map coverage.' },
        { id: 'os', label: 'Ordnance Survey', defaultWindow: '2018-03_2024-12', places: true,
          note: 'Points of interest from Ordnance Survey’s historic releases (March 2015, March 2018, March 2020, March 2022 and December 2024), Great Britain only. A place counts as new or lost only if no point of the same kind lay within 100 m in the other release. Releases are not on 1 January, so windows do not line up exactly with OpenStreetMap’s: read it beside the other sources, not added to them.',
          // Types that cannot be compared from a given start: they are greyed out, left unticked and left out of every figure.
          unavailable: [{
            from: '2015-03', types: ['os.hall', 'os.youth', 'os.community_project', 'os.religious_org'],
            short: 'Not comparable from 2015: the Ordnance Survey recorded far more of these places from 2018, a change in coverage rather than new places.',
            why: 'From 2015 the halls, youth organisations, community networks and projects and religious organisations are switched off: the Ordnance Survey recorded far more of them from 2018 (halls rose from 9,176 to 20,799), a change in coverage rather than new places. Windows from 2015 are of low quality.',
          }] },
        { id: 'char', label: 'Charity registers',
          note: 'Charities picked by name from the registers (a candidate list, not a census). England and Wales: new registrations only, since removed charities have no postcode. Scotland: new and removed. Northern Ireland: new only, and recent rises partly reflect the regulator catching up with existing bodies.' },
        { id: 'biz', label: 'Business counts',
          note: 'Local units from UK Business Counts (Nomis), by council and rounded to 5 at source, so small changes are noise. Net change only.' },
        { id: 'cs_council', label: 'Council-run (London)',
          note: 'Council-run spaces from a Freedom of Information request to London councils (January 2024). Definitions differ by borough and some boroughs did not reply.' },
      ],
    },
    // Communities: census 2011 and 2021 (Scotland 2022) by small area, broad groups only. Broad and detailed groups count the
    // same people, so the detailed groups are never added to them.
    {
      id: 'communities', type: 'communities', label: 'Communities',
      dir: 'data/communities/',
      minStart: 10,                         // a % change needs at least this many people at the start
      opacity: 0.8,
      sourceLine: 'Census 2011 and 2021 (England, Wales and Northern Ireland) and 2022 (Scotland): ONS, NRS and NISRA. 2011 counts are converted to the 2021 areas, and split equally between areas where an old area straddled them.',
      topics: [
        { id: 'ethnic', label: 'Ethnic group' },
        { id: 'religion', label: 'Religion' },
        { id: 'birth', label: 'Country of birth' },
        { id: 'language', label: 'Main language' },
      ],
      topicNotes: {
        ethnic: { S: 'Scotland’s census used its own list of groups, fitted here into the broad groups (“Black” includes African and Caribbean).', N: 'Northern Ireland’s 2021 groups are coarse; 2011 was collapsed to match.' },
        religion: { N: 'Buddhist, Hindu, Jewish, Muslim and Sikh are counted within “other religion” in Northern Ireland in both years, so those groups show no data there (a selection that includes any of them has no data in Northern Ireland). “Religion not stated” fell partly because the 2021 question was answered more often, so read shifts between “no religion” and “not stated” with care.' },
        birth: { N: 'Northern Ireland’s 2011 “other” birthplace group includes non-EU Europe, which 2021 reports separately: read changes in “Europe outside the UK” and “Outside Europe” with care.' },
        language: { S: '2011 asked about the language used at home and 2022 about the main language, so the change is only indicative.' },
      },
    },
    {
      id: 'cni', label: 'Community Needs Index',
      file: 'data/cni.csv',                          // tools/build_community_data.py
      key: 'code', name: 'name', nation: 'nation',
      parent: { code: 'la_code', name: 'la_name' },
      opacity: 0.8,
      // Ranked in each nation, as the index is: "rank 120 of 33,755".
      totals: { E: 33755, W: 410, S: 1279, N: 890 },
      decileLabels: ['highest need 10%', 'lowest need 10%'],
      rankNote: '1 = highest need',
      extras: ['inherited', 'cni area', 'left behind'],
      inheritNote: 'The index is published for a larger area, {area}: this area takes that area’s values.',
      flag: { column: 'left behind', text: 'Flagged as a “left behind” area in the index’s source tables (indicative: the flag is not part of the score).' },
      note: 'Deciles are calculated separately for each nation (1 = the 10% of that nation’s areas with the highest need), so nations are not comparable. The index combines civic assets (places and facilities), connectedness (isolation, transport, broadband) and an active and engaged community (volunteering, participation). Higher need means fewer assets, less connection and less engagement.',
      sources: {
        E: 'Community Needs Index 2023 (OCSI for Local Trust), LSOA 2021; published as open data by the UK Data Service. Tables from the open-source IMD R package (humaniverse).',
        W: 'Community Needs Index 2022 (OCSI), published for MSOAs (2011): each LSOA takes its MSOA’s values.',
        S: 'Community Needs Index 2022 (OCSI), published for intermediate zones (2011): each data zone takes its intermediate zone’s values.',
        N: 'Community Needs Index 2022 (OCSI), SOA 2011.',
      },
      licence: 'Published as open data; the licence terms of each nation’s release should be checked before reuse.',
      measures: [
        { id: 'cni', label: 'Community needs (overall)', names: { E: 'Community Needs Index', W: 'Community Needs Index', S: 'Community Needs Index', N: 'Community Needs Index' } },
        { id: 'civic', label: 'Civic assets', rank: null, names: { E: 'Civic assets', W: 'Civic assets', S: 'Civic assets', N: 'Civic assets' } },
        { id: 'connected', label: 'Connectedness', rank: null, names: { E: 'Connectedness', W: 'Connectedness', S: 'Connectedness', N: 'Connectedness' } },
        { id: 'engaged', label: 'Active and engaged community', rank: null, names: { E: 'Active and engaged community', W: 'Active and engaged community', S: 'Active and engaged community', N: 'Active and engaged community' } },
      ],
    },
    // Mortgage possession actions per council (England and Wales), for three periods; tools/build_possessions.py. Built like Community Spaces (js/community.js).
    {
      id: 'possession', type: 'council', label: 'Mortgage possession',
      file: 'data/possessions.csv', areaCouncils: 'data/area-council.csv',
      opacity: 0.8,
      periods: [{ id: '2011', label: '2011', title: '2011' }, { id: '2021', label: '2021', title: '2021' }, { id: '2026', label: 'Year to September 2026', title: 'Year to September 2026' }],
      kinds: [
        { id: 'claims', label: 'Claims', what: 'Mortgage possession claims', per: 'per 100,000 households', unitWord: 'claims', noData: 'No data (England and Wales only)' },
        { id: 'repossessions', label: 'Repossessions by bailiffs', what: 'Mortgage repossessions by county court bailiffs', per: 'per 100,000 households', unitWord: 'repossessions', noData: 'No data (England and Wales only)' },
      ],
      note: 'Mortgage possession claims are cases where a mortgage lender asks a county court to repossess a home; repossessions are those carried out by court bailiffs. Both are counted per 100,000 households (households from the 2021 Census, for all three periods). Court action is a sign of pressure on a neighbourhood, not a count of lost homes: most claims do not end in a repossession, and homes given up or sold without a bailiff are not counted. The colour classes are worked out afresh for each year and each measure so that every colour is used, so compare colours within one map, and read the numbers (in the click panel) to compare years. 2021 is exceptionally low because the courts’ possession work was restricted in the pandemic. Councils with few households have few cases, so their rates jump about: the click panel shows the counts. Councils merged since 2011 (such as Cumbria, North Yorkshire and Somerset) are added up into today’s councils. Cases the courts could not place in a council (about 2% of claims) are left out, and the Isles of Scilly have no figures. The year to September 2026 is October 2025 to September 2026 and its latest quarter is provisional. Scotland and Northern Ireland have separate courts and are not covered.',
      sourceLine: 'Mortgage and landlord possession statistics, July to September 2026, local authority CSV (Ministry of Justice): county courts of England and Wales. Open Government Licence v3.0.',
    },
    // Empty homes and vacant or derelict sites per council; tools/build_empty.py. The sites themselves are the "Vacant and derelict sites" layer (js/sites.js).
    {
      id: 'empty', type: 'council', label: 'Empty and derelict',
      file: 'data/empty-derelict.csv', areaCouncils: 'data/area-council.csv',
      opacity: 0.8,
      periods: [{ id: '2013', label: '2013' }, { id: '2014', label: '2014' }, { id: '2015', label: '2015' }, { id: '2016', label: '2016' }, { id: '2017', label: '2017' }, { id: '2018', label: '2018' }, { id: '2019', label: '2019' }, { id: '2020', label: '2020' }, { id: '2021', label: '2021' }, { id: '2022', label: '2022' }, { id: '2023', label: '2023' }, { id: '2024', label: '2024' }, { id: '2025', label: '2025' }],
      kinds: [
        { id: 'lte', label: 'Long-term empty homes (6+ months)', what: 'Long-term empty homes', per: 'per 1,000 households', unitWord: 'empty homes', noData: 'No data (England and Scotland only)',
          note: 'Homes empty for six months or more, counted for Council Tax in England (October) and Scotland (September). Scottish councils at zero are shown as having no figure, because early zeros are returns that could not tell empty homes from second homes. Changes in the figures are partly changes in how councils record and check them.' },
        { id: 'wce', label: 'Empty and unfurnished, exempt (Wales)', what: 'Empty and unfurnished homes exempt from Council Tax', per: 'per 1,000 households', unitWord: 'homes', noData: 'No data (Wales only)',
          note: 'Wales is shown by a different measure: the homes exempt from Council Tax as empty and unfurnished (class C). This is a short-term exemption, so it is not the same as long-term empty homes in England and Scotland and the two should not be compared.' },
        { id: 'sites', label: 'Vacant and derelict sites', what: 'Vacant and derelict sites', per: 'per 10,000 households', unitWord: 'sites', area: 'sites ha', noData: 'No data (England and Scotland only)',
          periods: [{ id: '', label: 'Latest registers', title: 'Scotland 2025, England 2024 and 2025' }],
          note: 'The number of sites on the registers: Scotland’s Vacant and Derelict Land Register (2025) and the brownfield land registers published by English councils (previously developed land that the council considers suitable for housing, so not all of it is empty or derelict). Councils that have not published a register show no data. The two registers are kept differently, so Scottish and English figures are not strictly comparable. Wales and Northern Ireland have no equivalent.' },
      ],
      note: 'Counted per 1,000 households (per 10,000 for sites), using households from the 2021 Census for every year. The colour classes are worked out afresh for each choice so that every colour is used, so compare colours within one map and read the numbers (in the click panel) to compare years. Councils merged since 2013 (such as Cumbria, North Yorkshire and Somerset) are added up into today’s councils. Northern Ireland is not covered. The places of the sites can be switched on as a layer at the bottom of the left panel.',
      sourceLine: 'Empty homes: MHCLG Live Table 615 (England), Scottish Government empty properties and second homes statistics, StatsWales dwellings exempt from Council Tax. Sites: Scottish Vacant and Derelict Land Register, MHCLG/planning.data.gov.uk brownfield land registers. Open Government Licence v3.0.',
    },
  ],

  // Places of the Ordnance Survey source that opened or closed between two releases (js/places.js, tools/build_os_places.py).
  places: {
    file: 'data/os-places.json', unchangedFile: 'data/os-places-unchanged.json', opened: '#2166ac', closed: '#0d0c0b', unchanged: '#a8a49b', outline: '#ffffff',
    clusterRadius: 56, clusterMaxZoom: 12, radius: 6, bubble: [26, 52],
    label: 'Show places on the map',
    note: 'Each dot is a place that is in one Ordnance Survey release and not the other, with none of the same type within 100 m in the other release. Blue opened, black closed, grey unchanged (the larger unchanged file loads only when that box is ticked). The counts follow the council figures closely for pubs and libraries and roughly for other types. Northern Ireland is not covered.',
  },
  // Vacant and derelict sites, drawn as clustered dots like the Atlas of Warmth (js/sites.js, tools/build_empty.py).
  sites: {
    label: 'Vacant and derelict sites',
    points: 'data/sites-points.geojson', outlines: 'data/sites-outlines.geojson',
    clusterRadius: 56, clusterMaxZoom: 12,   // how close (pixels) dots must be to merge (bigger than the biggest bubble, so bubbles never overlap); above this zoom they never merge
    outlineZoom: 13,                         // from here the sites that have an outline (Scotland) show it instead of a dot
    maxZoom: 16, radius: 7, dot: '#ffffff', line: '#0d0c0b',
    bubble: [26, 52],                        // smallest and largest bubble (pixels): the size grows with the count, up to the cap
    hint: 'Each dot is a site on the Scottish Vacant and Derelict Land Register or an English council’s brownfield land register. Numbers are groups of sites: click one to zoom in. Zoomed right in, Scottish sites show their outline. Click a dot for details. England’s registers list previously developed land that councils consider suitable for housing, so some sites are in use or have permission. Wales and Northern Ireland have no equivalent register.',
  },

  // Credits for the boundaries, shown with the base map's in the map's attribution (bottom right).
  attribution: 'Boundaries: Office for National Statistics, Scottish Government, NISRA; Open Government Licence v3.0. Fuel poverty: DESNZ, Scottish Government; energy performance: MHCLG, Scottish Government, NISRA; Open Government Licence v3.0. Community spaces: © OpenStreetMap contributors (ODbL); Charity Commission for England and Wales, OSCR and CCNI registers; UK Business Counts (ONS, via Nomis). Census: ONS, NRS, NISRA. Community Needs Index: OCSI. Mortgage possession: Ministry of Justice. Empty homes and sites: MHCLG, Scottish Government, Welsh Government. Open Government Licence v3.0. Contains OS data © Crown copyright and database right 2026.',

  // Starting view: the whole UK. [longitude, latitude], zoom.
  view: {
    center: [-3.2, 55.0],
    zoom: 5.0,
    minZoom: 4,                       // the floor; the map also stops at the data's full extent (below)
    wallSlack: 0.25,                  // how far the extent may be dragged past the window's edge, as a share of the window (0 = flush)
    extent: [[-8.7, 49.8], [1.9, 60.9]],   // [[west, south], [east, north]]: zooming out stops when this just fits
    maxZoom: 15,
  },
};
