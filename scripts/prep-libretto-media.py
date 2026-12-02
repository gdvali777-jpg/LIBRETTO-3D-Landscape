#!/usr/bin/env python3
"""Turn the Libretto Marketing & Sales files into web images under public/.

Usage: python3 scripts/prep-libretto-media.py <folder with the downloaded files>

The folder holds the SharePoint files flattened as Libretto__<path with / as __>.
Only resized WebP copies are written to the repo. Originals stay on SharePoint.
"""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image

Image.MAX_IMAGE_PIXELS = None
ROOT = Path(__file__).resolve().parents[1]
PUB = ROOT / 'public'
SRC = Path(sys.argv[1])
NAME_EN = {'ალეგრო': 'allegro', 'დოლჩე': 'dolce', 'არია': 'aria', 'რომანსი': 'romance', 'აკაპელა': 'acappella',
           'პრიმა': 'prima', 'დაისი': 'daisi', 'კავატინა': 'cavatina'}


def src(rel):
    p = SRC / ('Libretto__' + rel.replace('/', '__'))
    return p if p.exists() else None


def webp(im, out, max_w, max_h=None, q=80):
    im = im.convert('RGB')
    im.thumbnail((max_w, max_h or max_w * 4), Image.LANCZOS)
    out.parent.mkdir(parents=True, exist_ok=True)
    im.save(out, 'WEBP', quality=q, method=6)
    return im.size


def renders():
    out = PUB / 'renders'
    sizes = {}
    # Hero: C1 (day) and C1_Night share one camera, so the floor bands fit both.
    for key, rel in (('hero', '08_Exterior Renders/C1.jpg'), ('hero-night', '08_Exterior Renders/C1_Night.jpg')):
        im = Image.open(src(rel))
        sizes[key] = webp(im, out / f'{key}.webp', 1600, 2000, 82)
        webp(im, out / f'{key}-1280.webp', 1024, 1280, 80)
        webp(im, out / f'{key}-thumb.webp', 320, 400, 70)
    for key, rel in (('ext-01', '08_Exterior Renders/C4.jpg'), ('ext-02', '08_Exterior Renders/C7.jpg'),
                     ('ext-03', '08_Exterior Renders/C5.jpg'), ('ext-04', '09_Exterior Photomontage/LBRT_MONT_2.jpg'),
                     ('ext-05', '08_Exterior Renders/C3_Night.jpg')):
        im = Image.open(src(rel))
        sizes[key] = webp(im, out / f'{key}.webp', 1600, 1600, 80)
        webp(im, out / f'{key}-960.webp', 960, 960, 78)
        webp(im, out / f'{key}-thumb.webp', 360, 360, 70)
    return sizes


def lobby():
    shots = []
    for i in range(5):
        p = src(f'07_Lobby & Hallway/Lobby/{i}.png')
        if not p:
            continue
        w, h = webp(Image.open(p), PUB / 'lobby' / f'{i + 1:02d}.webp', 1600, 2134, 80)
        shots.append({'file': f'lobby/{i + 1:02d}.webp', 'n': str(i + 1), 'w': w, 'h': h})
    return shots


def plans():
    """3D plan PNGs and 2D plan PDFs per plate and apartment name."""
    found = {}
    for t in range(1, 6):
        for ka, en in NAME_EN.items():
            p3 = src(f'02_Floor and Apartment Plans 3D/Type {t}/{ka}.png')
            if p3:
                webp(Image.open(p3), PUB / 'plans' / '3d' / f'T{t}-{en}.webp', 1400, 1400, 80)
                found.setdefault(f'T{t}', {}).setdefault(ka, {})['plan_3d'] = f'plans/3d/T{t}-{en}.webp'
            folder = 'Level 2 (type 1)' if t == 1 else f'Typical Level (type {t})'
            p2 = src(f'01_Floor and Apartment Plans 2D/{folder}/{ka}.pdf')
            if p2:
                with tempfile.TemporaryDirectory() as tmp:
                    subprocess.run(['pdftoppm', '-png', '-r', '110', '-singlefile', str(p2), f'{tmp}/p'], check=True)
                    webp(Image.open(f'{tmp}/p.png'), PUB / 'plans' / '2d' / f'T{t}-{en}.webp', 1100, 1500, 82)
                found.setdefault(f'T{t}', {}).setdefault(ka, {})['plan_2d'] = f'plans/2d/T{t}-{en}.webp'
    return found


def drone():
    """11_Drone View by Floor to Floor: one north and one south photo per floor."""
    import re
    out = {}
    for side, d in (('North', 'N'), ('South', 'S')):
        for p in sorted(SRC.glob(f'Libretto__11_Drone View by Floor to Floor__{side}__*floor*.jpg')):
            m = re.search(r'__(\d+) floor - ([\d.]+)\.jpg$', p.name)
            if not m:
                continue
            floor, height = int(m.group(1)), float(m.group(2))
            rel = f'drone/LB/{floor:02d}-{d}.webp'
            webp(Image.open(p), PUB / rel, 1600, 1600, 74)
            out.setdefault(str(floor), []).append({'dir': d, 'side': '', 'file': rel, 'height_m': height})
    (PUB / 'data' / 'drone-views.json').write_text(json.dumps({'LB': out}, ensure_ascii=False), encoding='utf-8')
    return out


def sales_pdfs():
    """15_Sales: one PDF per floor and per apartment, copied under plain names."""
    import re
    import shutil
    floors, units = {}, {}
    dest = PUB / 'plans' / 'sales'
    dest.mkdir(parents=True, exist_ok=True)
    for p in SRC.glob('Libretto__15_Sales__Floors__Floor *.pdf'):
        n = int(re.search(r'Floor (\d+)', p.name).group(1))
        shutil.copyfile(p, dest / f'floor-{n:02d}.pdf')
        floors[str(n)] = f'plans/sales/floor-{n:02d}.pdf'
    for p in SRC.glob('Libretto__15_Sales__Apartments__Floor *__*.pdf'):
        n = int(re.search(r'__(\d+)-[A-Z]+\.pdf$', p.name).group(1))
        shutil.copyfile(p, dest / f'unit-{n:02d}.pdf')
        units[str(n)] = f'plans/sales/unit-{n:02d}.pdf'
    (PUB / 'data' / 'plan-pdfs.json').write_text(json.dumps({'LB': {'floors': dict(sorted(floors.items(), key=lambda x: int(x[0]))), 'units': dict(sorted(units.items(), key=lambda x: int(x[0])))}}, ensure_ascii=False), encoding='utf-8')
    return {'floors': len(floors), 'units': len(units)}


def video():
    src_mp4 = SRC / 'Libretto__10_Exterior Video__2026.08.05_Libretto-Exterior Video.mp4'
    if not src_mp4.exists():
        return None
    out = PUB / 'video'
    out.mkdir(parents=True, exist_ok=True)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(src_mp4), '-vf', 'scale=1280:-2', '-c:v', 'libx264',
                    '-preset', 'veryfast', '-crf', '28', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', str(out / 'exterior.mp4')], check=True)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-ss', '3', '-i', str(out / 'exterior.mp4'), '-frames:v', '1', str(out / 'poster.png')], check=True)
    webp(Image.open(out / 'poster.png'), out / 'exterior-poster.webp', 1280, 1280, 78)
    (out / 'poster.png').unlink()
    return (out / 'exterior.mp4').stat().st_size


def main():
    report = {'renders': renders(), 'lobby': lobby(), 'plans': plans(), 'drone': drone(), 'sales': sales_pdfs(), 'video': video()}
    (ROOT / 'public' / 'data' / 'media-index.json').write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding='utf-8')
    print(json.dumps({k: (len(v) if isinstance(v, (dict, list)) else v) for k, v in report.items()}))


if __name__ == '__main__':
    main()
