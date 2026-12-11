import { addLangs } from './i18n-rtl.js';
// Libretto by Biograpi Living. Measurements and wording for the site live in this file.
// Counts and heights are from the info card (14_Info-Card) and the SA sheet (13_SA EXL).
// The ground floor is commercial (label only). There is no unit inventory for it.

export const PROJECT = {
  id: 'libretto',
  commitMeta: 'libretto-commit',
  storage: {
    lang: 'libretto-lang',
    overview: 'libretto-overview',
    chunk: 'libretto-chunk-reload',
  },
  siteUrl: 'https://libretto.biograpi.ge/',
  name: { ka: 'ლიბრეტო', en: 'Libretto', ru: 'Либретто' },
  brandLine: { ka: 'ბიოგრაფი ლივინგ', en: 'Biograpi Living', ru: 'Биографи Ливинг' },
  // One residential building. The id is the site block code.
  block: { id: 'LB' },
  geometry: {
    aboveGround: 15,
    belowGround: 2,
    structuralHeightM: 56,
    residentialFrom: 2,
    residentialTo: 15,
    apartmentsPerFloor: 7,
    // Floor levels follow the drone shots (11_Drone View by Floor to Floor): floor 2 at
    // 5.00 m, then 3.40 m a floor up to floor 15 at 49.20 m, roof 53.70 m. Ceiling 3.0 m (info card).
    floorToFloorM: 3.4,
    firstResidentialElevationM: 5.0,
    ceilingM: 3.0,
    podiumTopM: 5.0,
  },
  podium: {
    commercialM2: 605.1,
    commercial: 'ground',
  },
  // Floor plates from the sales floor PDFs.
  plates: { T1: [2], T2: [5, 9, 11, 13, 15], T3: [8, 10, 12, 14], T4: [3, 7], T5: [4, 6] },
  map: {
    lat: 41.7083441,
    lng: 44.7755257,
    // The info card link points to a station in Gldani, so the site uses a search for the address.
    google: 'https://www.google.com/maps/search/?api=1&query=41.7083441,44.7755257',
  },
  address: {
    ka: 'ზაქარია ფალიაშვილის ქ. N11, ვაკე, თბილისი',
    en: 'Zakaria Paliashvili Str. N11, Vake, Tbilisi',
    ru: 'ул. Закария Палиашвили N11, Ваке, Тбилиси',
  },
  contact: {
    phone: '0322 500 505',
    tel: 'tel:+995322500505',
    whatsappPhone: '577 35 35 81',
    whatsapp: 'https://api.whatsapp.com/send?phone=995577353581',
  },
  // The lead form stays the existing stub. Nothing is posted until a URL is set on purpose.
  lead: { url: '' },
};

export function floorElevation(floor) {
  const g = PROJECT.geometry;
  if (floor >= g.residentialFrom && floor <= g.residentialTo) {
    return Math.round((g.firstResidentialElevationM + (floor - g.residentialFrom) * g.floorToFloorM) * 100) / 100;
  }
  if (floor === 1) return 0;
  return null;
}

export function floorTop(floor) {
  const g = PROJECT.geometry;
  const base = floorElevation(floor);
  if (base == null) return null;
  if (floor < g.residentialTo) return floorElevation(floor + 1);
  return Math.round((base + g.ceilingM) * 100) / 100;
}

export function plateOf(floor) {
  const f = Number(floor);
  return Object.keys(PROJECT.plates).find((k) => PROJECT.plates[k].includes(f)) || null;
}

addLangs(PROJECT);
