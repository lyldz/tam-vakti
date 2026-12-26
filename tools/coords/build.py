"""cities.js koordinatlarını GeoNames'ten yeniden üretir. Kaynak/lisans: docs/KOORDINAT-KAYNAGI.md
Kullanım: pip install shapely && python3 tools/coords/build.py <veri-klasörü>
Göç tablosundaki (www/js/location-fix.js) eski kayıtlar korunur, yeni farklar eklenir."""
import json, os, re, sys, subprocess, collections

D = sys.argv[1].rstrip('/') + '/'  # TR.txt, ADM1.geojson, ADM2.geojson klasörü
REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')) + '/'
MOVE_KM = 5  # bundan uzağa taşınan kayıtlar için kayıtlı konum göçü yapılır

def norm(s):
    s = s.replace('İ', 'i').replace('I', 'ı').lower()
    for a, b in zip('çğıöşüâîû', 'cgiosuaiu'):
        s = s.replace(a, b)
    s = re.sub(r'\b(ilcesi|ilce|district)\b', '', s)
    return re.sub(r'[^a-z0-9]', '', s)

cities = json.loads(subprocess.check_output(['node', '-e',
    'process.stdout.write(JSON.stringify(require("%swww/js/cities.js").TURKEY_CITIES))' % REPO]))

def rings(g):
    polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
    return polys

def inring(x, y, r):
    c = False
    j = len(r) - 1
    for i in range(len(r)):
        xi, yi = r[i][:2]; xj, yj = r[j][:2]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            c = not c
        j = i
    return c

from shapely.geometry import shape, Point
from shapely.prepared import prep
PREP = {}
def inside(lat, lon, g):
    p = PREP.get(id(g)) or PREP.setdefault(id(g), prep(shape(g)))
    return p.contains(Point(lon, lat))

adm1 = json.load(open(D + 'ADM1.geojson'))['features']
adm2 = json.load(open(D + 'ADM2.geojson'))['features']
prov = {norm(f['properties']['shapeName']): f['geometry'] for f in adm1}

def bbox(g):
    pts = [pt for p in rings(g) for pt in p[0]]
    xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
    return min(xs), min(ys), max(xs), max(ys)

def rep_point(g):
    best = max(rings(g), key=lambda p: len(p[0]))[0]
    return sum(p[1] for p in best) / len(best), sum(p[0] for p in best) / len(best)

# her ilçe poligonunu ile bağla
by_prov = collections.defaultdict(list)
for f in adm2:
    g = f['geometry']
    lat, lon = rep_point(g)
    pts = [(lat, lon)] + [(p[1], p[0]) for p in max(rings(g), key=lambda p: len(p[0]))[0][::25]]
    score = collections.Counter()
    for a, b in pts:
        for k, pg in prov.items():
            if inside(a, b, pg):
                score[k] += 1
    k = score.most_common(1)[0][0]
    by_prov[k].append((norm(f['properties']['shapeName']), f['properties']['shapeName'], g))

# GeoNames
gn = []
for line in open(D + 'TR.txt', encoding='utf-8'):
    a = line.rstrip('\n').split('\t')
    if a[6] not in ('P', 'A'):
        continue
    gn.append(dict(id=a[0], name=a[1], alts=[a[1], a[2]] + a[3].split(','), lat=float(a[4]), lon=float(a[5]),
                   code=a[7], a1=a[10], a2=a[11], pop=int(a[14] or 0)))

# İl adı -> ADM1 kodu
def gn_in(g, items):
    x0, y0, x1, y1 = bbox(g)
    return [e for e in items if x0 <= e['lon'] <= x1 and y0 <= e['lat'] <= y1 and inside(e['lat'], e['lon'], g)]

pop_places = [e for e in gn if e['code'].startswith('PPL') and e['code'] not in ('PPLH', 'PPLQ', 'PPLW', 'PPLCH')]
rank = {'PPLC': 0, 'PPLA': 0, 'PPLA2': 1, 'PPL': 3, 'PPLA3': 4, 'PPLA4': 5, 'PPLX': 6, 'PPLL': 7}

def names(e):
    return {norm(x) for x in e['alts'] if x}

def pick(places, key, pref_rank=True):
    """ilçe poligonu içindeki yerleşimlerden ilçe merkezi"""
    named = [e for e in places if key in names(e)]
    seats = [e for e in places if e['code'] in ('PPLC', 'PPLA', 'PPLA2')]
    nseat = [e for e in named if e['code'] in ('PPLC', 'PPLA', 'PPLA2')]
    if nseat:
        return max(nseat, key=lambda e: e['pop']), 'adli-merkez'
    if named:
        e = min(named, key=lambda e: (rank.get(e['code'], 9), -e['pop']))
        return e, 'adli-yerlesim'
    if seats:
        return max(seats, key=lambda e: e['pop']), 'merkez'
    return None, None

ALIAS = {'Gökçeada': 'Imbros', 'Adalar': 'Prince Islands', 'Eyüp': 'Eyüpsultan', 'Gediz': 'Gediz Merkez', 'Karakeçili': 'Karakeçeli'}
out = {}
report = collections.defaultdict(list)
for c in cities:
    pk = norm(c['name'])
    pg = prov[pk]
    in_prov = gn_in(pg, pop_places)
    # il merkezi
    cand = [e for e in in_prov if e['code'] in ('PPLA', 'PPLC')]
    if len(cand) != 1:
        report['il-merkezi'].append((c['name'], [(e['name'], e['code']) for e in cand]))
    centre = max(cand, key=lambda e: e['pop'])
    out[(c['name'], None)] = (centre['lat'], centre['lon'], 'il', centre['name'])
    for d in c['districts']:
        if d['name'] == 'Merkez':
            out[(c['name'], 'Merkez')] = (centre['lat'], centre['lon'], 'il', centre['name'])
            continue
        key = norm(d['name'])
        pkey = norm(ALIAS.get(d['name'], d['name']))
        polys = [p for p in by_prov[pk] if p[0] == pkey]
        if len(polys) != 1:
            report['poligon-yok'].append((c['name'], d['name'], len(polys)))
            continue
        g = polys[0][2]
        e, how = pick(gn_in(g, pop_places), key)
        if e is None:
            lat, lon = rep_point(g)
            adm = [x for x in gn if x['code'] == 'ADM2' and norm(ALIAS.get(d['name'], d['name'])) in names(x) and inside(x['lat'], x['lon'], g)]
            assert len(adm) == 1, (c['name'], d['name'], adm)
            out[(c['name'], d['name'])] = (adm[0]['lat'], adm[0]['lon'], 'adm2', adm[0]['name'])
            continue
        out[(c['name'], d['name'])] = (e['lat'], e['lon'], how, e['name'])
    used = {norm(ALIAS.get(d['name'], d['name'])) for d in c['districts']}
    extra = [p[1] for p in by_prov[pk] if p[0] not in used]
    report['dosyada-yok'].append((c['name'], extra))

# --- çıktılar ---
def fix(entry, lat, lon):
    entry['lat'], entry['lon'] = round(lat, 4), round(lon, 4)

import math
def km(a, b, c, d):
    return math.hypot((a - c) * 111.2, (b - d) * 111.2 * math.cos(math.radians(a)))

table = open(REPO + 'www/js/location-fix.js', encoding='utf-8').read()
moved = {json.loads(n): [json.loads(a), json.loads(b)] for n, a, b in re.findall(r'^    (".*?"): \[([-\d.]+), ([-\d.]+)\],$', table, re.M)}
changed = total = 0
for c in cities:
    entries = [(c['name'], c, (c['name'], None))]
    entries += [(c['name'] if d['name'] == 'Merkez' else c['name'] + '/' + d['name'], d, (c['name'], d['name'])) for d in c['districts']]
    for label, entry, key in entries:
        old = (entry['lat'], entry['lon'])
        fix(entry, *out[key][:2])
        total += 1
        changed += old != (entry['lat'], entry['lon'])
        if km(*old, entry['lat'], entry['lon']) > MOVE_KM:
            moved.setdefault(label, list(old))
print('kayıt:', total, 'değişen:', changed, 'göç tablosu:', len(moved))
print('eşleşme:', dict(collections.Counter(v[2] for v in out.values())))
print('dosyada olmayan ilçe:', [(k, x) for k, v in report['dosyada-yok'] for x in v if 'erkez' not in x and x != k])

path = REPO + 'www/js/cities.js'
text = open(path, encoding='utf-8').read()
start = text.index('const TURKEY_CITIES = ') + len('const TURKEY_CITIES = ')
end = text.index('\n];', start) + 2
text = text[:start] + json.dumps(cities, ensure_ascii=False, indent=2) + text[end:]
open(path, 'w', encoding='utf-8').write(text)

path = REPO + 'www/js/location-fix.js'
text = open(path, encoding='utf-8').read()
start = text.index('const OLD = {') + len('const OLD = ')
end = text.index('};', start) + 1
body = '{\n' + ''.join('    %s: [%s, %s],\n' % (json.dumps(k, ensure_ascii=False), v[0], v[1]) for k, v in moved.items()) + '  }'
open(path, 'w', encoding='utf-8').write(text[:start] + body + text[end:])

# test için il sınırları (~1 km sadeleştirilmiş)
fixture = {}
for c in cities:
    g = shape(prov[norm(c['name'])]).simplify(0.01)
    polys = [g] if g.geom_type == 'Polygon' else list(g.geoms)
    fixture[c['name']] = [[[round(x, 3), round(y, 3)] for x, y in p.exterior.coords] for p in polys if p.area > 0.0005]
json.dump({'source': 'geoBoundaries TUR ADM1 (OpenStreetMap), CC BY-SA 2.0, https://www.geoboundaries.org ; sadeleştirildi', 'provinces': fixture},
          open(REPO + 'tools/fixtures/il-sinirlari.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
