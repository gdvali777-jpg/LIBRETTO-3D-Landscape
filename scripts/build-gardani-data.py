#!/usr/bin/env python3
"""Build public/data/apartments.json and the single-tower footprint from the
catalog export and the biograpi.ge floor drawings. Read-only inputs. No product
or deal ids are written."""
import csv, json, math, re
from pathlib import Path

ROOT = Path('/workspace')
CSV = Path('/home/ubuntu/.cursor/projects/workspace/uploads/gardani_inventory_2026-12-01_1657_22f7.csv')
HYDRATED = Path('/tmp/sitedata/block_ka_hydrated.json')
APT_DIR = Path('/tmp/sitedata')
L13 = {13, 14, 25, 26, 36, 37}

ORIENT = {
    'ჩრდილოეთი': 'N',
    'ჩრდილო-აღმოსავლეთი': 'NE',
    'სამხრეთ-აღმოსავლეთი': 'SE',
    'სამხრეთ აღმოსავლეთი': 'SE',
    'სამხრეთი': 'S',
    'სამხრეთ-დასავლეთი': 'SW',
    'ჩრდილო-დასავლეთი': 'NW',
    'აღმოსავლეთი': 'E',
    'დასავლეთი': 'W',
}
KIND = {
    'ფრიზი': ('studio', 0),
    'რიზალიტი': ('1br', 1),
    'კაპიტელი': ('2br', 2),
}
NAME = {
    'ფრიზი': {'ka': 'ფრიზი', 'en': 'Frizi', 'ru': 'Фризи'},
    'რიზალიტი': {'ka': 'რიზალიტი', 'en': 'Rizaliti', 'ru': 'Ризалити'},
    'კაპიტელი': {'ka': 'კაპიტელი', 'en': 'Kapiteli', 'ru': 'Капители'},
}
STREET = {
    'გიორგი წულაიას ქუჩა': {'ka': 'გიორგი წულაიას ქუჩა', 'en': 'Giorgi Tsulaia St', 'ru': 'ул. Гиоргия Цулая'},
    'იოსებ ნონეშვილის ქუჩა': {'ka': 'იოსებ ნონეშვილის ქუჩა', 'en': 'Ioseb Noneshvili St', 'ru': 'ул. Иосеба Нонешвили'},
    'იოსებ ნონეშვილის და გობრონიძის ქუჩა': {'ka': 'იოსებ ნონეშვილის და გობრონიძის ქუჩა', 'en': 'Noneshvili and Gobronidze St', 'ru': 'ул. Нонешвили и Гобронидзе'},
    'გობრონიძის ქუჩა': {'ka': 'გობრონიძის ქუჩა', 'en': 'Gobronidze St', 'ru': 'ул. Гобронидзе'},
}
STATUS = {'free': 'available', 'reserved': 'reserved', 'sold': 'sold', 'queue': 'queue', 'nfs': 'nfs'}


def tokens(d):
    return re.findall(r'[MmLlHhVvCcSsZz]|[-+]?(?:\d*\.\d+|\d+)(?:[eE][-+]?\d+)?', d)


def parse_path(d, samples=5):
    parts = tokens(d)
    i = 0
    cx = cy = 0.0
    sx = sy = 0.0
    cmd = None
    pts = []
    last_c = None
    prev_curve = False

    def num():
        nonlocal i
        v = float(parts[i]); i += 1
        return v

    def add(x, y):
        if not pts or abs(pts[-1][0] - x) > 1e-6 or abs(pts[-1][1] - y) > 1e-6:
            pts.append((x, y))

    def bezier(p0, p1, p2, p3):
        for s in range(1, samples + 1):
            t = s / samples
            u = 1 - t
            x = u**3 * p0[0] + 3 * u**2 * t * p1[0] + 3 * u * t**2 * p2[0] + t**3 * p3[0]
            y = u**3 * p0[1] + 3 * u**2 * t * p1[1] + 3 * u * t**2 * p2[1] + t**3 * p3[1]
            add(x, y)

    while i < len(parts):
        if re.match(r'[A-Za-z]', parts[i]):
            cmd = parts[i]; i += 1
        if cmd in ('M', 'm'):
            x, y = num(), num()
            if cmd == 'm':
                x += cx; y += cy
            cx, cy = x, y
            sx, sy = x, y
            add(cx, cy)
            cmd = 'L' if cmd == 'M' else 'l'
            continue
        if cmd in ('L', 'l'):
            x, y = num(), num()
            if cmd == 'l':
                x += cx; y += cy
            cx, cy = x, y
            add(cx, cy)
        elif cmd in ('H', 'h'):
            x = num()
            cx = x if cmd == 'H' else cx + x
            add(cx, cy)
        elif cmd in ('V', 'v'):
            y = num()
            cy = y if cmd == 'V' else cy + y
            add(cx, cy)
        elif cmd in ('C', 'c'):
            x1, y1, x2, y2, x, y = num(), num(), num(), num(), num(), num()
            if cmd == 'c':
                x1 += cx; y1 += cy; x2 += cx; y2 += cy; x += cx; y += cy
            bezier((cx, cy), (x1, y1), (x2, y2), (x, y))
            last_c = (x2, y2)
            cx, cy = x, y
        elif cmd in ('S', 's'):
            x2, y2, x, y = num(), num(), num(), num()
            if cmd == 's':
                x2 += cx; y2 += cy; x += cx; y += cy
            if last_c and prev_curve:
                x1, y1 = 2 * cx - last_c[0], 2 * cy - last_c[1]
            else:
                x1, y1 = cx, cy
            bezier((cx, cy), (x1, y1), (x2, y2), (x, y))
            last_c = (x2, y2)
            cx, cy = x, y
        elif cmd in ('Z', 'z'):
            cx, cy = sx, sy
            add(cx, cy)
        else:
            raise SystemExit(f'unsupported path command {cmd}')
        prev_curve = cmd in ('C', 'c', 'S', 's')
        if cmd not in ('C', 'c', 'S', 's'):
            last_c = None
    if len(pts) > 1 and pts[0] == pts[-1]:
        pts = pts[:-1]
    return pts


def shoelace(pts):
    a = 0.0
    for i, (x, y) in enumerate(pts):
        x2, y2 = pts[(i + 1) % len(pts)]
        a += x * y2 - x2 * y
    return a / 2


def centroid(pts):
    a = shoelace(pts)
    if abs(a) < 1e-9:
        return (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))
    cx = cy = 0.0
    for i, (x, y) in enumerate(pts):
        x2, y2 = pts[(i + 1) % len(pts)]
        c = x * y2 - x2 * y
        cx += (x + x2) * c
        cy += (y + y2) * c
    return (cx / (6 * a), cy / (6 * a))


def hull(points):
    pts = sorted(set((round(x, 4), round(y, 4)) for x, y in points))
    if len(pts) < 3:
        return pts

    def cross(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])

    lower = []
    for p in pts:
        while len(lower) >= 2 and cross(lower[-2], lower[-1], p) <= 0:
            lower.pop()
        lower.append(p)
    upper = []
    for p in reversed(pts):
        while len(upper) >= 2 and cross(upper[-2], upper[-1], p) <= 0:
            upper.pop()
        upper.append(p)
    return lower[:-1] + upper[:-1]


def layout_code_for_page(path):
    html = path.read_text(errors='ignore')
    m = re.search(r'id="__NUXT_DATA__"[^>]*>(.*?)</script>', html, re.S)
    data = json.loads(m.group(1))
    codes = [s for s in data if isinstance(s, str) and re.fullmatch(r'6[4-7]\d', s)]
    if len(set(codes)) != 1:
        raise SystemExit(f'{path.name}: layout codes {codes}')
    return int(codes[0])


def floor_drawings():
    doc = json.loads(HYDRATED.read_text())
    floors = doc['pinia']['page']['pageData']['blocks'][0]['data']['data_bindings'][0]['binding']['data']
    out = {}
    for floor in floors:
        svg = floor['drawing']['svg']
        paths = re.findall(r'data-uuid="([^"]+)"[^>]*d="([^"]+)"|d="([^"]+)"[^>]*data-uuid="([^"]+)"', svg)
        # paths in this export are d= then data-uuid on the same tag. Parse tags.
        tags = re.findall(r'<path\b([^>]*)/?>', svg)
        items = []
        for tag in tags:
            uuid = re.search(r'data-uuid="([^"]+)"', tag)
            d = re.search(r'\sd="([^"]+)"', tag)
            if not uuid or not d:
                continue
            poly = floor['drawing']['polygons'].get(uuid.group(1))
            if not poly:
                continue
            items.append({
                'uuid': uuid.group(1),
                'pts': parse_path(d.group(1)),
                'resource_id': str(poly.get('resource_id')),
            })
        out[int(floor['number'])] = items
    return out


def main():
    rows = list(csv.DictReader(CSV.open(encoding='utf-8')))
    if len(rows) != 495:
        raise SystemExit(f'expected 495 rows, got {len(rows)}')
    drawings = floor_drawings()
    # resource id -> layout code, from the saved floor 5 and floor 13 pages
    resource_code = {}
    for page in sorted(APT_DIR.glob('apt_7*.html')):
        rid = page.stem.split('_', 1)[1]
        resource_code[rid] = layout_code_for_page(page)

    def plate_of(floor):
        return 'L13' if floor in L13 else 'L5'

    # Map each plate's polygons to position 1..15 via the layout code on floor 5 / 13.
    outlines_px = {}
    for sample_floor, base in ((5, 648), (13, 663)):
        items = drawings[sample_floor]
        if len(items) != 15:
            raise SystemExit(f'floor {sample_floor} has {len(items)} polygons')
        for item in items:
            code = resource_code.get(item['resource_id'])
            if code is None:
                raise SystemExit(f'missing page for resource {item["resource_id"]}')
            position = code - base
            if not 1 <= position <= 15:
                raise SystemExit(f'code {code} is not on plate of floor {sample_floor}')
            outlines_px[(plate_of(sample_floor), position)] = item['pts']

    # Scale floor 5 so the polygon areas match the catalog areas of that floor.
    floor5 = [r for r in rows if int(r['floor']) == 5]
    area_m2 = sum(float(r['area_sqm']) for r in floor5)
    area_px = 0.0
    for pos in range(1, 16):
        area_px += abs(shoelace(outlines_px[('L5', pos)]))
    metres_per_px = math.sqrt(area_m2 / area_px)

    def to_local(plate):
        polys = {pos: [(x * metres_per_px, y * metres_per_px) for x, y in outlines_px[(plate, pos)]] for pos in range(1, 16)}
        # North-facing units should sit toward -Z. SVG y grows downward.
        centers = {pos: centroid(polys[pos]) for pos in polys}
        origin = (
            sum(c[0] for c in centers.values()) / 15,
            sum(c[1] for c in centers.values()) / 15,
        )
        # Orientation of position from the catalog rows of the sample floor.
        sample_floor = 5 if plate == 'L5' else 13
        orient_by_pos = {}
        for r in rows:
            if int(r['floor']) != sample_floor:
                continue
            pos = (int(r['apartment_no']) - 1) % 15 + 1
            orient_by_pos[pos] = ORIENT[r['orientation']]
        north = [pos for pos, o in orient_by_pos.items() if o == 'N']
        vx = sum(centers[p][0] - origin[0] for p in north) / len(north)
        vy = sum(centers[p][1] - origin[1] for p in north) / len(north)
        # Current direction of north units in (x east, z = svg y). Target north is -Z, so (0, -1).
        ang = math.atan2(vy, vx)
        target = math.atan2(-1, 0)
        rot = target - ang
        ca, sa = math.cos(rot), math.sin(rot)

        def rot_pt(x, y):
            x -= origin[0]; y -= origin[1]
            return (x * ca - y * sa, x * sa + y * ca)

        return {pos: [rot_pt(x, y) for x, y in poly] for pos, poly in polys.items()}

    local = {'L5': to_local('L5'), 'L13': to_local('L13')}

    def slot_for(poly):
        c = centroid(poly)
        # angle around the plate, 0 at +X, increasing toward +Z, as a 0..1 fraction
        ang = math.atan2(c[1], c[0])
        if ang < 0:
            ang += math.tau
        return ang / math.tau

    types = []
    for plate, base in (('L5', 648), ('L13', 663)):
        sample_floor = 5 if plate == 'L5' else 13
        for pos in range(1, 16):
            row = next(r for r in rows if int(r['floor']) == sample_floor and (int(r['apartment_no']) - 1) % 15 + 1 == pos)
            kind, beds = KIND[row['name']]
            poly = local[plate][pos]
            mid = slot_for(poly)
            span = 1 / 15
            types.append({
                'key': f'{plate}-{pos:02d}',
                'type_no': pos,
                'plate': plate,
                'layout_code': base + pos,
                'kind': kind,
                'bedrooms': beds,
                'name': NAME[row['name']],
                'area_m2': float(row['area_sqm']),
                'area_note': f'typical area on floor {sample_floor}; other floors differ and are stored on each apartment',
                'orientation': ORIENT[row['orientation']],
                'slot': {'from': round((mid - span / 2) % 1, 4), 'to': round((mid + span / 2) % 1, 4)},
                'outline': [[round(x, 2), round(z, 2)] for x, z in poly],
                'plan_2d': None,
                'plan_3d': None,
                'plans_unknown': True,
            })

    apartments = []
    for r in rows:
        floor = int(r['floor'])
        number = int(r['apartment_no'])
        pos = (number - 1) % 15 + 1
        expected_floor_start = 15 * (floor - 5) + 1
        if not expected_floor_start <= number <= expected_floor_start + 14:
            raise SystemExit(f'numbering mismatch {number} on floor {floor}')
        plate = plate_of(floor)
        code = int(r['layout_type_code'])
        expected_code = (663 if plate == 'L13' else 648) + pos
        if code != expected_code:
            raise SystemExit(f'layout code {code} != {expected_code} for apartment {number}')
        if r['name'] not in KIND or r['orientation'] not in ORIENT or r['view'] not in STREET:
            raise SystemExit(f'unknown field on apartment {number}: {r["name"]} {r["orientation"]} {r["view"]}')
        status = STATUS.get(r['status'])
        if not status:
            raise SystemExit(f'unknown status {r["status"]}')
        price = r['price_usd'].strip()
        ppm = r['price_per_m2_usd'].strip()
        if status == 'available':
            if not price or not ppm:
                raise SystemExit(f'available without price: {number}')
        elif price or ppm:
            raise SystemExit(f'price on non-available apartment {number}')
        apt = {
            'id': f'GD-{floor:02d}-{number:03d}',
            'block': 'GD',
            'floor': floor,
            'number': str(number),
            'position': pos,
            'type_key': f'{plate}-{pos:02d}',
            'layout_code': code,
            'area_m2': float(r['area_sqm']),
            'living_m2': float(r['living_sqm']),
            'balcony_m2': float(r['summer_area_sqm']),
            'status': status,
            'orientation': ORIENT[r['orientation']],
            'street_view': STREET[r['view']],
            'slot': next(t['slot'] for t in types if t['key'] == f'{plate}-{pos:02d}'),
            'source': 'catalog-2026-12-01',
        }
        if status == 'available':
            apt['price_usd'] = float(price)
            apt['price_per_m2_usd'] = float(ppm)
        apartments.append(apt)

    # Tower shaft: convex hull of the L5 plate, which is the majority floor.
    hull_pts = hull([p for poly in local['L5'].values() for p in poly])
    # y in the local tuples is z.
    doc = {
        'schema_version': 2,
        'meta': {
            'project': 'Gardani by Biograpi Living',
            'updated': '2026-12-01',
            'floor_height_m': 3.3,
            'floor_5_elevation_m': 12.55,
            'residential_floors': [5, 37],
            'apartments_per_floor': 15,
            'notes': [
                '495 apartments, 15 on each residential floor. The brochure text that says 14 per floor is not used.',
                'Status and list price are the catalog snapshot of 2026-12-01 16:57 Asia/Tbilisi. Prices are stored only for available apartments.',
                'Kind comes from the apartment name: ფრიზი studio, რიზალიტი one bedroom, კაპიტელი two bedrooms.',
                'L5 layout codes 649–663 are floors 5–12, 15–24 and 27–35. L13 codes 664–678 are floors 13, 14, 25, 26, 36 and 37.',
                'Outlines are the floor-plan polygons from the public floor drawings, scaled so floor 5 matches that floor’s catalog areas, and rotated so the north-facing apartments point north. This is not a surveyed BIM footprint.',
                'No catalog product ids and no deal ids are included.',
            ],
            'unknown': [
                'Official English and Russian type names beyond the transliterations Frizi, Rizaliti and Kapiteli.',
                'Surveyed parcel polygon and the exact podium outline.',
                '2D and 3D plan files are not in this data file yet.',
            ],
            'site_snapshot': {
                'date': '2026-12-01',
                'time': '16:57',
                'note': 'Status and available list price from the catalog snapshot. Sold, reserved and queue prices are omitted.',
            },
        },
        'blocks': [{
            'id': 'GD',
            'name': 'გარდანი',
            'floors': 37,
            'residential_floors': [5, 37],
            'has_data': True,
            'source': 'catalog-2026-12-01',
            'snapshot': '2026-12-01',
            'site_code': 'gd',
            'apartments_per_floor': 15,
        }],
        'types': types,
        'apartments': apartments,
    }
    out = ROOT / 'public/data/apartments.json'
    out.write_text(json.dumps(doc, ensure_ascii=False, separators=(',', ':')))
    print('apartments', len(apartments), 'types', len(types), 'bytes', out.stat().st_size)
    print('metres/px', round(metres_per_px, 5), 'floor5 m2', round(area_m2, 2))

    # Refresh the plate. OpenStreetMap surroundings belong to scripts/prep_context.py.
    ctx_path = ROOT / 'public/data/context.json'
    ctx = json.loads(ctx_path.read_text())
    xs = [p[0] for p in hull_pts]; zs = [p[1] for p in hull_pts]
    pad = 28
    site = [
        [min(xs) - pad, min(zs) - pad],
        [max(xs) + pad, min(zs) - pad],
        [max(xs) + pad, max(zs) + pad],
        [min(xs) - pad, max(zs) + pad],
    ]
    ctx.setdefault('meta', {})
    ctx['meta']['origin'] = [41.78911, 44.81861]
    ctx['site'] = {
        'boundary': [[round(x, 2), round(z, 2)] for x, z in site],
        'podium': [[round(x, 2), round(z, 2)] for x, z in hull_pts],
        'note': 'Podium outline is the convex hull of the L5 residential plate. It is not a surveyed podium.',
    }
    ctx['towers'] = [{
        'id': 'GD',
        'shape': 'poly',
        'x': 0,
        'z': 0,
        'rot': 0,
        'poly': [[round(x, 2), round(z, 2)] for x, z in hull_pts],
    }]
    ctx_path.write_text(json.dumps(ctx, ensure_ascii=False, separators=(',', ':')))
    print('tower points', len(hull_pts), 'context bytes', ctx_path.stat().st_size)


if __name__ == '__main__':
    main()
