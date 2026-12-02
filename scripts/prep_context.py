# Builds the OpenStreetMap layers in public/data/context.json.
# Same rules as the Hisni prep: 720 m radius, heights from OSM or a type estimate,
# roads, green, water, rail, trees, pitches, ODbL attribution and the OSM timestamp.
# The Gardani tower footprint already in the file is kept and is not drawn again.
import json
import math
import hashlib
import urllib.parse
import urllib.request
from pathlib import Path

from shapely.geometry import Polygon

ROOT = Path(__file__).resolve().parents[1]
CTX = ROOT / 'public' / 'data' / 'context.json'
# Pin from the Gardani Maps link (maps.app.goo.gl/Jhi3RBRzhC81izEPA), on Aleksi Gobronidze Street.
LAT0, LON0 = 41.78911, 44.81861
R = 720
QUERY = f'''[out:json][timeout:180];
(
  way(around:{R},{LAT0},{LON0})["building"];
  way(around:{R},{LAT0},{LON0})["highway"];
  way(around:{R},{LAT0},{LON0})["leisure"];
  way(around:{R},{LAT0},{LON0})["landuse"];
  way(around:{R},{LAT0},{LON0})["natural"];
  way(around:{R},{LAT0},{LON0})["waterway"];
  way(around:{R},{LAT0},{LON0})["railway"];
  node(around:{R},{LAT0},{LON0})["natural"="tree"];
);
(._;>;);
out body;
'''


def fetch_overpass():
    req = urllib.request.Request(
        'https://overpass.openstreetmap.fr/api/interpreter',
        data=urllib.parse.urlencode({'data': QUERY}).encode(),
        headers={'User-Agent': 'GardaniContext/1.0'},
    )
    with urllib.request.urlopen(req, timeout=200) as res:
        return json.load(res)


def main():
    d = fetch_overpass()
    els = d['elements']
    ts = d['osm3s']['timestamp_osm_base']
    nodes = {e['id']: e for e in els if e['type'] == 'node'}
    kx = 111320 * math.cos(math.radians(LAT0))
    ky = 110574

    def xy(n):
        return ((n['lon'] - LON0) * kx, (n['lat'] - LAT0) * ky)

    def pts(w):
        return [xy(nodes[n]) for n in w['nodes'] if n in nodes]

    existing = json.loads(CTX.read_text())
    tower = existing['towers'][0]['poly']
    # Scene poly is x east, z south. The prep space is x east, y north.
    tower_poly = Polygon([(x, -z) for x, z in tower]).buffer(2)

    def on_tower(p):
        if len(p) < 3:
            return False
        try:
            shape = Polygon(p)
            if not shape.is_valid:
                shape = shape.buffer(0)
            return bool(tower_poly.intersects(shape))
        except Exception:
            return False

    def rnd(p):
        return [v for a in p for v in (round(a[0], 1), round(-a[1], 1))]

    def ccw_scene(flat):
        """Store building rings counter-clockwise in scene x/z so roofs face up."""
        pts = list(zip(flat[0::2], flat[1::2]))
        area = 0.0
        for i, (x, z) in enumerate(pts):
            x2, z2 = pts[(i + 1) % len(pts)]
            area += x * z2 - x2 * z
        if area < 0:
            pts.reverse()
            return [v for x, z in pts for v in (x, z)]
        return flat

    def hsh(i):
        return int(hashlib.md5(str(i).encode()).hexdigest()[:6], 16) / 0xffffff

    def height(t, i):
        try:
            if 'height' in t:
                return float(str(t['height']).split()[0].replace(',', '.'))
        except ValueError:
            pass
        try:
            if 'building:levels' in t:
                return float(t['building:levels']) * 3.2 + 1
        except ValueError:
            pass
        b = t.get('building', 'yes')
        base = {
            'detached': 2, 'house': 2, 'garage': 1, 'garages': 1, 'shed': 1, 'roof': 1,
            'kiosk': 1, 'apartments': 5, 'industrial': 2, 'school': 3, 'retail': 2,
            'commercial': 3, 'hotel': 4, 'construction': 3, 'ruins': 1,
        }.get(b, 2.5)
        return round(base * 3.1 * (0.85 + 0.3 * hsh(i)) + 1, 1)

    out = {
        'meta': {
            'source': '© OpenStreetMap contributors (ODbL)',
            'osm_timestamp': ts,
            'origin': [LAT0, LON0],
            'radius_m': R,
            'note': 'Heights from OSM height/building:levels where present, otherwise estimated by building type (illustrative). The Gardani tower footprint is left out so it does not sit on the model.',
        },
        'buildings': [], 'roads': {}, 'green': [], 'water': [], 'rail': [], 'trees': [], 'pitches': [],
        'site': existing['site'],
        'towers': existing['towers'],
    }
    roadw = {
        'trunk': 16, 'trunk_link': 8, 'primary': 14, 'primary_link': 8, 'secondary': 11,
        'secondary_link': 7, 'tertiary': 9, 'tertiary_link': 6, 'residential': 6.5,
        'unclassified': 6, 'living_street': 5, 'service': 4, 'pedestrian': 5, 'footway': 2,
        'path': 1.6, 'steps': 2, 'track': 3, 'construction': 6,
    }
    nb = 0
    skipped = 0
    for e in els:
        if e['type'] != 'way':
            continue
        t = e.get('tags', {})
        p = pts(e)
        if len(p) < 2:
            continue
        cx = sum(a for a, b in p) / len(p)
        cy = sum(b for a, b in p) / len(p)
        if math.hypot(cx, cy) > R:
            continue
        if 'building' in t and len(p) >= 4:
            if t.get('building') in ('roof',):
                continue
            ring = p[:-1] if p[0] == p[-1] else p
            if on_tower(ring):
                skipped += 1
                continue
            out['buildings'].append({'h': height(t, e['id']), 'p': ccw_scene(rnd(ring))})
            nb += 1
        elif 'highway' in t and t['highway'] in roadw:
            out['roads'].setdefault(t['highway'], []).append(rnd(p))
        elif t.get('leisure') in ('park', 'garden', 'playground') or t.get('landuse') in ('grass', 'forest', 'recreation_ground', 'meadow', 'village_green') or t.get('natural') in ('wood', 'scrub', 'grassland'):
            if len(p) >= 4:
                out['green'].append(rnd(p[:-1] if p[0] == p[-1] else p))
        elif t.get('leisure') in ('pitch', 'sports_centre', 'stadium', 'track') and len(p) >= 4:
            out['pitches'].append(rnd(p[:-1] if p[0] == p[-1] else p))
        elif t.get('natural') == 'water' or t.get('waterway'):
            out['water'].append(rnd(p))
        elif t.get('railway') in ('subway', 'rail', 'tram') and t.get('tunnel') != 'yes':
            out['rail'].append(rnd(p))
    for e in els:
        if e['type'] == 'node' and e.get('tags', {}).get('natural') == 'tree':
            x, y = xy(e)
            if math.hypot(x, y) < R:
                out['trees'].append([round(x, 1), round(-y, 1)])
    CTX.write_text(json.dumps(out, separators=(',', ':'), ensure_ascii=False))
    print('buildings', nb, 'skipped_tower', skipped, 'roads', {k: len(v) for k, v in out['roads'].items()},
          'green', len(out['green']), 'trees', len(out['trees']), 'rail', len(out['rail']),
          'water', len(out['water']), 'pitches', len(out['pitches']), 'bytes', CTX.stat().st_size)


if __name__ == '__main__':
    main()
