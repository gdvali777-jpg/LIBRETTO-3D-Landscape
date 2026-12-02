#!/usr/bin/env python3
"""Build public/data/apartments.json for Libretto.

Inputs (read-only, passed as arguments):
  1. the Bitrix catalog export of section LIBRETTO (102), tab separated, header row first
  2. the hydrated biograpi.ge page data of /ka/lb/apartments (floor drawings)

Only residential rows (ფართის ტიპი = ბინა) are used. Client names, product ids
and deal ids are never written. Prices are kept only for available apartments.

Usage: python3 scripts/build-libretto-data.py catalog.tsv lb_ka_hydrated.json
"""
import csv
import json
import math
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public' / 'data' / 'apartments.json'
SNAPSHOT = {'date': '2026-12-02', 'time': '08:25'}
BLOCK = 'LB'

STATUS = {
    'თავისუფალი': 'available',
    'დაჯავშნილი': 'reserved',
    'გაყიდული': 'sold',
    'ჯავშნის რიგი': 'queue',
    'NFS': 'nfs',
}
ORIENT = {'ჩრდილოეთი': 'N', 'სამხრეთი': 'S', 'აღმოსავლეთი': 'E', 'დასავლეთი': 'W'}
VIEW = {
    'ფალიაშვილი': {'ka': 'ზაქარია ფალიაშვილის ქუჩა', 'en': 'Zakaria Paliashvili St', 'ru': 'ул. Закария Палиашвили'},
    'უკანა ეზო': {'ka': 'უკანა ეზო', 'en': 'Back yard', 'ru': 'Внутренний двор'},
}
KIND_BY_ROOMS = {'0': ('studio', 0), '1': ('1br', 1), '2': ('2br', 2)}
# Apartment names are musical terms. English and Russian are transliterations.
NAME = {
    'ალეგრო': {'en': 'Allegro', 'ru': 'Аллегро'},
    'დოლჩე': {'en': 'Dolce', 'ru': 'Дольче'},
    'არია': {'en': 'Aria', 'ru': 'Ария'},
    'რომანსი': {'en': 'Romance', 'ru': 'Романс'},
    'აკაპელა': {'en': 'A cappella', 'ru': 'А капелла'},
    'პრიმა': {'en': 'Prima', 'ru': 'Прима'},
    'დაისი': {'en': 'Daisi', 'ru': 'Дайси'},
    'კავატინა': {'en': 'Cavatina', 'ru': 'Каватина'},
}
# Floor plate per residential floor, from the sales floor PDFs (Floor N (Type T)).
PLATE = {2: 'T1', 3: 'T4', 7: 'T4', 4: 'T5', 6: 'T5', 8: 'T3', 10: 'T3', 12: 'T3', 14: 'T3',
         5: 'T2', 9: 'T2', 11: 'T2', 13: 'T2', 15: 'T2'}


def num(s):
    s = (s or '').replace(' ', '').replace(' ', '').replace(',', '.')
    return float(s) if s else None


def tokens(d):
    return re.findall(r'[MmLlHhVvCcSsZz]|[-+]?(?:\d*\.\d+|\d+)(?:[eE][-+]?\d+)?', d)


def parse_path(d, samples=4):
    parts = tokens(d)
    i = 0
    cx = cy = sx = sy = 0.0
    cmd = None
    pts = []
    last_c = None

    def n():
        nonlocal i
        v = float(parts[i]); i += 1
        return v

    def add(x, y):
        if not pts or abs(pts[-1][0] - x) > 1e-6 or abs(pts[-1][1] - y) > 1e-6:
            pts.append((x, y))

    def bez(p0, p1, p2, p3):
        for s in range(1, samples + 1):
            t = s / samples; u = 1 - t
            add(u**3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t**3 * p3[0],
                u**3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t**3 * p3[1])

    while i < len(parts):
        if re.match(r'[A-Za-z]', parts[i]):
            cmd = parts[i]; i += 1
        rel = cmd.islower()
        c = cmd.upper()
        if c == 'M':
            x, y = n(), n()
            if rel: x += cx; y += cy
            cx, cy = sx, sy = x, y
            add(cx, cy)
            cmd = 'l' if rel else 'L'
            continue
        if c == 'L':
            x, y = n(), n()
            if rel: x += cx; y += cy
            cx, cy = x, y; add(cx, cy)
        elif c == 'H':
            x = n(); cx = cx + x if rel else x; add(cx, cy)
        elif c == 'V':
            y = n(); cy = cy + y if rel else y; add(cx, cy)
        elif c == 'C':
            x1, y1, x2, y2, x, y = n(), n(), n(), n(), n(), n()
            if rel: x1 += cx; y1 += cy; x2 += cx; y2 += cy; x += cx; y += cy
            bez((cx, cy), (x1, y1), (x2, y2), (x, y)); last_c = (x2, y2); cx, cy = x, y
        elif c == 'S':
            x2, y2, x, y = n(), n(), n(), n()
            if rel: x2 += cx; y2 += cy; x += cx; y += cy
            x1, y1 = (2 * cx - last_c[0], 2 * cy - last_c[1]) if last_c else (cx, cy)
            bez((cx, cy), (x1, y1), (x2, y2), (x, y)); last_c = (x2, y2); cx, cy = x, y
        elif c == 'Z':
            cx, cy = sx, sy; add(cx, cy)
        else:
            raise SystemExit(f'unsupported path command {cmd}')
        if c not in ('C', 'S'):
            last_c = None
    if len(pts) > 1 and pts[0] == pts[-1]:
        pts = pts[:-1]
    return pts


def parse_points(s):
    v = [float(x) for x in re.findall(r'[-+]?(?:\d*\.\d+|\d+)', s)]
    return list(zip(v[0::2], v[1::2]))


def area(p):
    return sum(p[i][0] * p[(i + 1) % len(p)][1] - p[(i + 1) % len(p)][0] * p[i][1] for i in range(len(p))) / 2


def centroid(p):
    a = area(p)
    if abs(a) < 1e-9:
        return (sum(x for x, _ in p) / len(p), sum(y for _, y in p) / len(p))
    cx = cy = 0.0
    for i in range(len(p)):
        x, y = p[i]; x2, y2 = p[(i + 1) % len(p)]
        c = x * y2 - x2 * y
        cx += (x + x2) * c; cy += (y + y2) * c
    return (cx / (6 * a), cy / (6 * a))


def hull(points):
    pts = sorted(set((round(x, 3), round(y, 3)) for x, y in points))

    def cross(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lo, up = [], []
    for p in pts:
        while len(lo) >= 2 and cross(lo[-2], lo[-1], p) <= 0: lo.pop()
        lo.append(p)
    for p in reversed(pts):
        while len(up) >= 2 and cross(up[-2], up[-1], p) <= 0: up.pop()
        up.append(p)
    return lo[:-1] + up[:-1]


def main():
    catalog, hydrated = sys.argv[1], sys.argv[2]
    rows = list(csv.reader(open(catalog, encoding='utf-8'), delimiter='\t'))
    H = rows[0]
    col = {h: i for i, h in enumerate(H) if h}
    need = ['დასახელება', 'სტატუსი', 'სართული', 'ბინის ნომერი', 'საცხოვრებელი ფართი (მ2)', 'საზაფხულო ფართი ჯამში',
            'კვ/მ ღირებულება', 'ფასი', 'ფართის ტიპი', 'საერთო ფართი', 'ოთახების რაოდენობა', 'ნუმერაცია', 'ხედი', 'მხარე']
    for k in need:
        if k not in col:
            raise SystemExit(f'missing column {k}')
    g = lambda r, k: (r[col[k]] if col[k] < len(r) else '').strip()
    res = [r for r in rows[1:] if g(r, 'ფართის ტიპი') == 'ბინა']
    if len(res) != 94:
        raise SystemExit(f'expected 94 apartments, got {len(res)}')

    doc = json.load(open(hydrated, encoding='utf-8'))
    page = doc['pinia']['page']
    floors = page['pageData']['blocks'][0]['data']['data_bindings'][0]['binding']['data']
    site_apts = {str(a['id']): a for a in page['apartmentCatalogue']['apartments'] if a['property_type'] == 'ბინა'}

    # Floor polygons in drawing pixels, keyed by (floor, apartment number).
    px = {}
    for f in floors:
        fn = int(f['number'])
        if fn not in PLATE:
            continue
        svg = f['drawing']['svg']
        polys = f['drawing']['polygons']
        found, orphan = {}, []
        for tag, attrs in re.findall(r'<(path|polygon)\b([^>]*)/?>', svg):
            u = re.search(r'data-uuid="([^"]+)"', attrs)
            if not u:
                continue
            if tag == 'path':
                pts = parse_path(re.search(r'\sd="([^"]+)"', attrs).group(1))
            else:
                pts = parse_points(re.search(r'points="([^"]+)"', attrs).group(1))
            rid = str((polys.get(u.group(1)) or {}).get('resource_id') or '')
            a = site_apts.get(rid)
            if a:
                found[int(a['number'])] = pts
            else:
                orphan.append(pts)
        on_floor = sorted(int(g(r, 'ბინის ნომერი')) for r in res if int(g(r, 'სართული')) == fn)
        missing = [n for n in on_floor if n not in found]
        # One polygon on floor 2 has no apartment link on the site. It is the only number left.
        if len(missing) == 1 and len(orphan) == 1:
            found[missing[0]] = orphan[0]
        elif missing:
            raise SystemExit(f'floor {fn}: no polygon for {missing}')
        for k, v in found.items():
            px[(fn, k)] = v

    # The public floor drawings are an axonometric view, not a plan. Plan edges run at
    # about 30 deg (east-west) and 131.5 deg (north-south) in drawing pixels, so each point
    # is split into those two axes. The north-south axis is stretched 1.04 times the
    # east-west one, the extent ratio of the sales floor plan (Floor 9 PDF). The overall
    # scale makes the median polygon area equal the catalog area.
    U = (math.cos(math.radians(30)), math.sin(math.radians(30)))
    V = (math.cos(math.radians(131.5)), math.sin(math.radians(131.5)))
    det = U[0] * V[1] - U[1] * V[0]
    NS_STRETCH = 1.04

    def ab(p):
        x, y = p
        return ((x * V[1] - y * V[0]) / det, (U[0] * y - U[1] * x) / det * NS_STRETCH)

    plan = {k: [ab(p) for p in v] for k, v in px.items()}
    ratios = sorted(num(g(r, 'საერთო ფართი')) / abs(area(plan[(int(g(r, 'სართული')), int(g(r, 'ბინის ნომერი')))])) for r in res)
    mpp = math.sqrt(ratios[len(ratios) // 2])
    # Each floor drawing sits at its own place in the picture, so every floor is
    # centred on its own bounding box before the floors are stacked.
    centre = {}
    for fn in PLATE:
        pts = [p for (f, _), v in plan.items() if f == fn for p in v]
        centre[fn] = ((min(x for x, _ in pts) + max(x for x, _ in pts)) / 2,
                      (min(y for _, y in pts) + max(y for _, y in pts)) / 2)
    plan = {(f, n): [(x - centre[f][0], y - centre[f][1]) for x, y in v] for (f, n), v in plan.items()}
    ox = oy = 0.0
    # +b points south (the back-yard apartments have the smaller b). Daisi is the
    # south-west corner on the sales plan, so x is flipped if it lands east.
    daisi = [centroid(plan[(int(g(r, 'სართული')), int(g(r, 'ბინის ნომერი')))]) for r in res if g(r, 'დასახელება') == 'დაისი']
    flip = -1 if sum(c[0] - ox for c in daisi) > 0 else 1
    rot = 0.0

    # The drawings leave gaps between apartments, so after scaling the floors come out
    # larger than the plot. The outlines are then fitted per axis to the plot on
    # Paliashvili 11 (OSM way 78368412, about 21.4 m east-west by 22.4 m north-south),
    # less a little for the facade. Catalog areas stay on each apartment.
    FIT = (21.0, 22.0)
    ext_x = 2 * max(abs(x) for v in plan.values() for x, _ in v) * mpp
    ext_z = 2 * max(abs(z) for v in plan.values() for _, z in v) * mpp
    fx, fz = FIT[0] / ext_x, FIT[1] / ext_z

    def local(p):
        out = []
        for x, y in p:
            q = (round(flip * (x - ox) * mpp * fx, 2), round((y - oy) * mpp * fz, 2))
            # Drop repeated and near-repeated points: zero-length edges give NaN normals in the scene.
            if not out or abs(out[-1][0] - q[0]) + abs(out[-1][1] - q[1]) > 0.05:
                out.append(q)
        if len(out) > 2 and abs(out[0][0] - out[-1][0]) + abs(out[0][1] - out[-1][1]) <= 0.05:
            out.pop()
        if area(out) < 0:
            out.reverse()
        return out

    def slot(poly, span):
        c = centroid(poly)
        ang = math.atan2(c[1], c[0])
        if ang < 0:
            ang += math.tau
        mid = ang / math.tau
        return {'from': round((mid - span / 2) % 1, 4), 'to': round((mid + span / 2) % 1, 4)}

    media = ROOT / 'public' / 'data' / 'media-index.json'
    plans = json.loads(media.read_text(encoding='utf-8')).get('plans', {}) if media.exists() else {}
    types, seen = [], {}
    apartments = []
    for r in sorted(res, key=lambda r: (int(g(r, 'სართული')), int(g(r, 'ბინის ნომერი')))):
        fn = int(g(r, 'სართული')); no = int(g(r, 'ბინის ნომერი'))
        name = g(r, 'დასახელება')
        if name not in NAME:
            raise SystemExit(f'unknown apartment name {name}')
        rooms = g(r, 'ოთახების რაოდენობა')
        kind, beds = KIND_BY_ROOMS[rooms]
        status = STATUS.get(g(r, 'სტატუსი'))
        if not status:
            raise SystemExit(f'unknown status {g(r, "სტატუსი")} on {no}')
        side = ORIENT[g(r, 'მხარე')]
        view = VIEW[g(r, 'ხედი')]
        plate = PLATE[fn]
        pos = int(g(r, 'ნუმერაცია'))
        poly = local(plan[(fn, no)])
        per_floor = sum(1 for x in res if int(g(x, 'სართული')) == fn)
        sl = slot(poly, 1 / per_floor)
        tkey = f'{plate}-{pos:02d}'
        if tkey not in seen:
            seen[tkey] = True
            types.append({
                'key': tkey, 'type_no': pos, 'plate': plate, 'kind': kind, 'bedrooms': beds,
                'name': {'ka': name, **NAME[name]},
                'area_m2': num(g(r, 'საერთო ფართი')),
                'area_note': f'area on floor {fn}; other floors of this plate may differ and are stored on each apartment',
                'orientation': side, 'slot': sl, 'outline': [list(p) for p in poly],
                'plan_2d': plans.get(plate, {}).get(name, {}).get('plan_2d'),
                'plan_3d': plans.get(plate, {}).get(name, {}).get('plan_3d'),
            })
        apt = {
            'id': f'{BLOCK}-{fn:02d}-{no:03d}', 'block': BLOCK, 'floor': fn, 'number': str(no),
            'position': pos, 'type_key': tkey,
            'area_m2': num(g(r, 'საერთო ფართი')),
            'living_m2': num(g(r, 'საცხოვრებელი ფართი (მ2)')),
            'balcony_m2': num(g(r, 'საზაფხულო ფართი ჯამში')),
            'status': status, 'orientation': side, 'street_view': view,
            'slot': sl, 'outline': [list(p) for p in poly],
            'source': f'catalog-{SNAPSHOT["date"]}',
        }
        if status == 'available':
            price, ppm = num(g(r, 'ფასი')), num(g(r, 'კვ/მ ღირებულება'))
            if not price:
                raise SystemExit(f'available apartment {no} has no price')
            apt['price_usd'] = price
            if ppm:
                apt['price_per_m2_usd'] = ppm
        apartments.append(apt)

    shaft = hull([p for a in apartments for p in a['outline']])
    out = {
        'schema_version': 2,
        'meta': {
            'project': 'Libretto by Biograpi Living',
            'updated': SNAPSHOT['date'],
            'floor_height_m': 3.4,
            'floor_2_elevation_m': 5.0,
            'residential_floors': [2, 15],
            'apartments_per_floor': 7,
            'notes': [
                '94 apartments on floors 2–15: 7 on floors 2, 5 and 8–15, 6 on floors 3, 4, 6 and 7.',
                f'Status and list price are the catalog snapshot of {SNAPSHOT["date"]} {SNAPSHOT["time"]} Asia/Tbilisi. Prices are stored only for available apartments.',
                'Kind comes from the catalog room count: 0 studio, 1 one bedroom, 2 two bedrooms.',
                'Plates T1–T5 follow the sales floor PDFs: T1 floor 2, T2 floors 5, 9, 11, 13, 15, T3 floors 8, 10, 12, 14, T4 floors 3, 7, T5 floors 4, 6.',
                'Outlines are the public biograpi.ge floor-drawing polygons, taken out of their axonometric view onto plan axes and fitted to the Paliashvili 11 plot, with the back-yard apartments to the north. They show where each apartment is, not its surveyed shape.',
                'No catalog product ids, deal ids or client names are included.',
            ],
            'unknown': [
                'Official English and Russian apartment names. The site uses transliterations.',
                'Surveyed floor elevations. The scene uses the drone-shot levels: floor 2 at 5.00 m and 3.40 m floor to floor.',
            ],
            'site_snapshot': {**SNAPSHOT, 'note': 'Status and available list price from the catalog snapshot. Sold, reserved and queue prices are omitted.'},
            'metres_per_unit': round(mpp, 5),
            'axonometric_axes_deg': [30, 131.5],
            'fit_to_plot_m': list(FIT),
        },
        'blocks': [{
            'id': BLOCK, 'name': 'ლიბრეტო', 'floors': 15, 'residential_floors': [2, 15],
            'has_data': True, 'source': f'catalog-{SNAPSHOT["date"]}', 'snapshot': SNAPSHOT['date'],
            'site_code': 'lb', 'apartments_per_floor': 7, 'shaft': [list(p) for p in shaft],
        }],
        'types': types,
        'apartments': apartments,
    }
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    from collections import Counter
    print(len(apartments), 'apartments', Counter(a['status'] for a in apartments), 'scale', round(mpp, 4), 'flip', flip)


if __name__ == '__main__':
    main()
