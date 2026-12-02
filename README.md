# Gardani by Biograpi Living

Interactive 3D site for Gardani, one residential building in Gldani, Tbilisi, at Alexi Gobronidze St 6.

- Block `GD`
- Floors 5–37 are residential
- 495 apartments, 15 on each of those floors
- Languages: Georgian, English, and Russian

The site is [https://gardani.biograpi.ge/](https://gardani.biograpi.ge/). `public/CNAME` is that domain.

Sales phone: 0322 500 505 (`tel:+995322500505`). WhatsApp: [https://api.whatsapp.com/send?phone=995577353581](https://api.whatsapp.com/send?phone=995577353581).

## Run locally

```bash
npm ci
npm run dev
```

Vite uses `base: '/'`. Open [http://localhost:5173/](http://localhost:5173/).

```bash
npm run build
npm run preview
```

## Deploy

Pushes to `main`, and manual runs from the Actions tab, build the site and upload `dist/` to GitHub Pages (`.github/workflows/pages.yml`).

On the repository, **Settings → Pages → Source** is **GitHub Actions**. Do not point Pages at a branch folder.

## Data

`public/data/apartments.json` is the Gardani catalog snapshot: project Gardani by Biograpi Living, block `GD`, 495 apartments. Prices are stored only for available apartments.

There is no live catalog connection. `scripts/refresh-inventory.mjs`, `npm run refresh:inventory`, and `.github/workflows/refresh-inventory.yml` are manual-only no-ops. The workflow schedule is off. Apartment data updates arrive later as [DATA] pull requests. Do not copy an old backup over `public/data/apartments.json`.

Do not run `scripts/prep_apartments.py`, `prep_bitrix.py`, `prep_context.py`, or `prep_site.py`. They are not the Gardani data path.

## UI

Explorer: building, then floor, then apartment. The apartment card shows the plan, area, type, facing, status, and a price only when the apartment is available. The project panel has the lobby renders, the exterior film, and the block facts.

Deep links include `?view=block&tower=GD`, `?view=floor&tower=GD&floor=16`, `?apt=GD-20-226`, `?lang=ka|en|ru`, `?view=3d`, and `?light=night`.

## Tests

```bash
npm test                 # Playwright UI tests
npm run test:data        # catalog checks and the disabled refresh script
npx playwright test --config=playwright.smoke.config.js
```

Smoke viewports are desktop 1440×900, 768×1024, 390×844, and 360×800.

## Fonts

Effra and Ping Gel are self-hosted in `public/fonts/` and used for the interface.
