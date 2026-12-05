# Libretto by Biograpi Living

Interactive 3D site for Libretto, one residential building in Vake, Tbilisi, at Zakaria Paliashvili St 11.

- Block `LB`
- Floors 2–15 are residential, 94 apartments (7 on most floors, 6 on floors 3, 4, 6 and 7)
- Ground floor commercial (605.1 m²) and two parking levels (25 spaces) are labels only
- Languages: Georgian, English, and Russian

The site is meant for [https://libretto.biograpi.ge/](https://libretto.biograpi.ge/). `public/CNAME` is that domain.

Built from the Gardani site ([GARDANI-3D-Landscape](https://github.com/gdvali777-jpg/GARDANI-3D-Landscape) at `7ac280d`), which itself came from the Hisni site.

Sales phone: 0322 500 505 (`tel:+995322500505`). WhatsApp: [https://api.whatsapp.com/send?phone=995577353581](https://api.whatsapp.com/send?phone=995577353581).

## Run locally

```bash
npm ci
npm run dev
```

Vite uses `base: '/'`. Open [http://localhost:5173/](http://localhost:5173/).

## Deploy

Pushes to `main`, and manual runs from the Actions tab, build the site and upload `dist/` to GitHub Pages (`.github/workflows/pages.yml`). On the repository, **Settings → Pages → Source** is **GitHub Actions**.

## Data

Every input is read-only and comes from three places:

| Output | Script | Source |
| --- | --- | --- |
| `public/data/apartments.json` | `scripts/build-libretto-data.py` | Bitrix catalog section LIBRETTO (102), exported 2 Dec 2026 08:25, plus the floor drawings of biograpi.ge `/ka/lb/apartments` |
| `public/data/context.json` | `scripts/prep-libretto-context.py` | OpenStreetMap extract, 720 m around the Paliashvili 11 plot (`docs/MASTER-PLAN.md`) |
| `public/data/isometry-floors.json` | `scripts/prep-libretto-isometry.py` | biograpi.ge block drawing |
| renders, lobby, plans, drone, video, sales PDFs | `scripts/prep-libretto-media.py` | SharePoint Design Development / 09. Libretto / 10. Marketing & Sales |

Prices are stored only for available apartments. No client names, product ids or deal ids are written. `scripts/refresh-inventory.mjs` reads Bitrix24 catalog section LIBRETTO (102) with the repository secret `BITRIX_WEBHOOK_URL` (list/get only; it never creates a webhook) and, when status, price or area changed, opens a pull request that contains only `public/data/apartments.json`. The workflow runs at 10:00 and 22:00 Asia/Tbilisi, Monday to Saturday.

What is approximate:

- Apartment outlines come from the public floor drawings, which are an axonometric view. They are projected back onto plan axes and fitted to the plot. They show where each apartment is, not its surveyed shape.
- Floor levels follow the drone shots (floor 2 at 5.00 m, 3.40 m per floor).
- The info card's Google Maps link opens a station in Gldani, so the site uses the Paliashvili 11 plot from OSM instead.

## UI

Explorer: building, then floor, then apartment. The apartment card shows the 2D/3D plan, area, type, side, status, a price only when the apartment is available, the drone photos from that floor (north and south), and the official floor and apartment PDFs. The project panel has the lobby renders, the exterior film, renders and the building facts. The 360° button opens the Kuula two-bedroom interior.

The landing still is the C1 street render. Floors are cut along the three vertical facade edges (`frame.edges` in `render-frames.json`) so the bands follow the perspective.

Deep links include `?view=block&tower=LB`, `?view=floor&tower=LB&floor=9`, `?apt=LB-09-046`, `?lang=ka|en|ru`, `?view=3d`, and `?light=night`.

## Tests

```bash
npm run test:data
npx playwright test --config=playwright.smoke.config.js
```

Smoke viewports are desktop 1440×900, 768×1024, 390×844, and 360×800. `tests/ui` is the older suite inherited from Hisni and is not the PR gate.

## Fonts

Effra and Ping Gel are self-hosted in `public/fonts/`.
