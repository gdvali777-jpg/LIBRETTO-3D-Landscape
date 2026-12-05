#!/usr/bin/env node
/*
 * Refresh apartment status, price and area in public/data/apartments.json
 * from the Bitrix24 product catalog, section LIBRETTO (102).
 *
 * Only `status`, `price_usd`, `price_per_m2_usd`, `area_m2` and the snapshot
 * dates change. Geometry, plans, types and positions are never touched.
 * Prices are stored only for available apartments. Sold, reserved, NFS and
 * queue apartments have no price. Deal ids, product ids and client names are
 * never written. The webhook URL is never printed.
 *
 * Matching is the same as the 2026-12-05 11:55 snapshot: product type ბინა,
 * matched by floor and number, every site apartment exactly once.
 *
 * Sources:
 *   --from-bitrix          read section 102 over Bitrix REST (env BITRIX_WEBHOOK_URL, list/get only)
 *   --from-file <rows.json> rows exported by hand: [{ floor, number, status, price, ppm, area }]
 * Options:
 *   --dry-run              print the changes, write nothing
 *   --date YYYY-MM-DD      snapshot date (default: today in Asia/Tbilisi)
 *   --max-change <0..1>    abort when more than this share of statuses changes at once (default 0.25)
 *
 * The file is written only when every site apartment is matched exactly once,
 * every status is known, and every available apartment has a positive price.
 * Never call Bitrix from the browser and never commit the webhook URL.
 */
import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

export const DATA_FILE = new URL('../public/data/apartments.json', import.meta.url);
export const SECTION_ID = 102; // Bitrix catalog section "LIBRETTO"
export const SECTION_NAME = 'LIBRETTO';
export const APARTMENT_TYPE = 'ბინა';
export const STATUS = {
  'თავისუფალი': 'available', 'დაჯავშნილი': 'reserved', 'გაყიდული': 'sold', 'ჯავშნის რიგი': 'queue', NFS: 'nfs',
  free: 'available', reserved: 'reserved', sold: 'sold', queue: 'queue', nfs: 'nfs',
};
// Bitrix property names (as shown in the catalog) → row field.
export const PROPS = {
  status: 'სტატუსი',
  floor: 'სართული',
  number: 'ბინის ნომერი',
  type: 'ფართის ტიპი',
  ppm: 'კვ/მ ღირებულება',
  area: 'საერთო ფართი',
};

export const aptId = (floor, number) => `LB-${String(floor).padStart(2, '0')}-${String(number).padStart(3, '0')}`;
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tbilisi' }).format(new Date());
export const tbilisiTime = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tbilisi', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());

const round2 = (n) => Math.round(Number(n) * 100) / 100;
const cents = (n) => Math.round(Number(n) * 100);
const sameMoney = (a, b) => (a == null && b == null) || (a != null && b != null && cents(a) === cents(b));
const parseNum = (v) => {
  if (v == null || v === '') return null;
  const n = Number(String(v).replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};
// Whole numbers keep one decimal (4578.0) so a new price matches the file's style.
const numToken = (n) => {
  const r = round2(n);
  return Number.isInteger(r) ? r.toFixed(1) : String(r);
};
const rewriteNote = (note, date, time) => {
  if (typeof note !== 'string') return note;
  if (time) return note.replace(/snapshot of \d{4}-\d{2}-\d{2} \d{2}:\d{2}/, `snapshot of ${date} ${time}`);
  return note.replace(/snapshot of \d{4}-\d{2}-\d{2}/, `snapshot of ${date}`);
};

/** Apply catalog rows to the data document. Returns { doc, changes, errors, meta } and never mutates the input. */
export function applyInventory(input, rows, { date, maxChange = 0.25, now } = {}) {
  const doc = structuredClone(input);
  const errors = [];
  const site = new Map();
  for (const a of doc.apartments) {
    const key = `${Number(a.floor)}|${Number(a.number)}`;
    if (site.has(key)) errors.push(`duplicate on the site: ${a.id}`);
    else site.set(key, a);
  }
  const seen = new Set();
  const updates = [];
  for (const r of rows) {
    const floor = Number(r.floor);
    const number = Number(r.number);
    if (!Number.isInteger(floor) || !Number.isInteger(number)) {
      errors.push(`bad floor/number ${r.floor}/${r.number}`);
      continue;
    }
    const id = aptId(floor, number);
    const key = `${floor}|${number}`;
    if (!site.has(key)) { errors.push(`not on the site: ${id}`); continue; }
    if (seen.has(key)) { errors.push(`duplicate: ${id}`); continue; }
    seen.add(key);
    const status = STATUS[String(r.status).trim()];
    if (!status) { errors.push(`unknown status "${r.status}" for ${id}`); continue; }
    const raw = parseNum(r.price);
    if (status === 'available' && !(raw > 0)) { errors.push(`available without price: ${id}`); continue; }
    const ppm = parseNum(r.ppm);
    const area = parseNum(r.area);
    updates.push({ id, key, status, price: raw, ppm: ppm > 0 ? ppm : null, area: area > 0 ? area : null });
  }
  for (const a of site.values()) if (!seen.has(`${Number(a.floor)}|${Number(a.number)}`)) errors.push(`missing in Bitrix: ${a.id}`);
  if (errors.length) return { doc: input, changes: [], errors, meta: null };

  const changes = [];
  let statusChanges = 0;
  for (const u of updates) {
    const a = site.get(u.key);
    const before = {
      status: a.status,
      price: a.price_usd ?? null,
      ppm: a.price_per_m2_usd ?? null,
      area: a.area_m2 ?? null,
    };
    // Prices are published for available apartments only (sold, reserved, NFS and queue are omitted).
    let price = u.status === 'available' ? round2(u.price) : null;
    let ppm = null;
    if (u.status === 'available') {
      if (u.ppm != null) ppm = round2(u.ppm);
      else if (sameMoney(before.price, price) && before.ppm != null) ppm = before.ppm;
      else ppm = round2(price / a.area_m2);
    }
    const nextArea = u.area != null ? round2(u.area) : before.area;
    const statusChanged = before.status !== u.status;
    const priceChanged = !sameMoney(before.price, price) || !sameMoney(before.ppm, ppm);
    const areaChanged = !sameMoney(before.area, nextArea);
    if (!statusChanged && !priceChanged && !areaChanged) continue;
    a.status = u.status;
    if (price == null) { delete a.price_usd; delete a.price_per_m2_usd; }
    else {
      a.price_usd = price;
      if (ppm == null) delete a.price_per_m2_usd;
      else a.price_per_m2_usd = ppm;
    }
    if (areaChanged) a.area_m2 = nextArea;
    if (statusChanged) statusChanges++;
    const patch = { id: a.id };
    if (statusChanged || priceChanged) {
      patch.status = u.status;
      patch.price_usd = price == null ? null : numToken(price);
      patch.price_per_m2_usd = ppm == null ? null : numToken(ppm);
    }
    if (areaChanged) patch.area_m2 = numToken(nextArea);
    changes.push({
      id: a.id,
      from: before,
      to: { status: u.status, price, ppm, area: nextArea },
      patch,
    });
  }
  if (statusChanges > site.size * maxChange) {
    return {
      doc: input,
      changes,
      errors: [`${statusChanges} of ${site.size} statuses changed at once (limit ${Math.round(maxChange * 100)}%); refusing. Re-run with --max-change if this is expected.`],
      meta: null,
    };
  }
  let meta = null;
  if (changes.length) {
    const d = date || today();
    const time = date ? null : (now || tbilisiTime());
    doc.meta.updated = d;
    if (doc.meta.site_snapshot) {
      doc.meta.site_snapshot.date = d;
      if (time) doc.meta.site_snapshot.time = time;
    }
    let noteIndex = null;
    let note = null;
    if (Array.isArray(doc.meta.notes)) {
      noteIndex = doc.meta.notes.findIndex((n) => typeof n === 'string' && n.includes('snapshot of'));
      if (noteIndex >= 0) {
        note = rewriteNote(doc.meta.notes[noteIndex], d, time);
        doc.meta.notes[noteIndex] = note;
      }
    }
    meta = { updated: d, snapshot_date: d, snapshot_time: time, note, note_index: noteIndex };
  }
  return { doc, changes, errors: [], meta };
}

// ---------- Bitrix REST (read-only) ----------
const propValue = (v) => {
  if (v == null) return '';
  if (Array.isArray(v)) return propValue(v[0]);
  if (typeof v === 'object') return v.value ?? v.VALUE ?? '';
  return v;
};

const enumMap = (values) => {
  const map = {};
  if (!values) return map;
  const list = Array.isArray(values) ? values : Object.values(values);
  for (const v of list) {
    if (v && typeof v === 'object' && v.ID != null) map[String(v.ID)] = v.VALUE ?? v.value ?? '';
  }
  if (!Array.isArray(values)) {
    for (const [k, v] of Object.entries(values)) {
      if (v && typeof v === 'object') map[String(v.ID ?? k)] = v.VALUE ?? v.value ?? map[String(v.ID ?? k)] ?? '';
    }
  }
  return map;
};

const scrub = (message) => String(message || '').replace(/https?:\/\/\S+/g, '<url>');

async function call(base, method, params, fetchImpl) {
  if (!/\.(list|get)$/.test(method)) throw new Error(`method not allowed: ${method}`);
  const url = base.replace(/\/?$/, '/') + method + '.json';
  let res;
  try {
    res = await fetchImpl(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params || {}) });
  } catch (e) {
    throw new Error(`${method}: ${scrub(e.message)}`);
  }
  if (!res.ok) throw new Error(`${method}: HTTP ${res.status}`);
  const json = await res.json();
  if (json.error) throw new Error(scrub(`${method}: ${json.error} ${json.error_description || ''}`.trim()));
  return json;
}

async function listAll(base, method, params, fetchImpl) {
  const rows = [];
  let start = 0;
  for (let guard = 0; guard < 200; guard++) {
    const page = await call(base, method, { ...params, start }, fetchImpl);
    const result = page.result;
    rows.push(...(Array.isArray(result) ? result : Object.values(result || {})));
    if (page.next == null) return rows;
    start = page.next;
  }
  throw new Error(`${method}: too many pages`);
}

/** Read the LIBRETTO catalog section and return apartment rows for applyInventory(). Only list/get methods are called. */
export async function fetchBitrixRows(webhook, { fetchImpl = fetch, sectionId = SECTION_ID } = {}) {
  if (!/^https:\/\/crm\.biograpi\.ge\/rest\//.test(webhook || '')) {
    throw new Error('BITRIX_WEBHOOK_URL must be a https://crm.biograpi.ge/rest/... inbound webhook');
  }
  const sections = await listAll(webhook, 'crm.productsection.list', { select: ['ID', 'NAME'] }, fetchImpl);
  const section = sections.find((s) => String(s.ID) === String(sectionId));
  if (!section) throw new Error(`Bitrix catalog section ${sectionId} not found`);
  if (String(section.NAME || '').trim().toLowerCase() !== SECTION_NAME.toLowerCase()) {
    throw new Error(`Bitrix catalog section ${sectionId} is named "${section.NAME}", expected ${SECTION_NAME}`);
  }
  const props = await listAll(webhook, 'crm.product.property.list', { order: { SORT: 'ASC' } }, fetchImpl);
  const byName = {};
  for (const [field, name] of Object.entries(PROPS)) {
    const p = props.find((x) => String(x.NAME).trim() === name);
    if (!p) {
      if (field === 'ppm' || field === 'area') continue;
      throw new Error(`Bitrix property "${name}" not found`);
    }
    let values = p.VALUES;
    if (p.PROPERTY_TYPE === 'L' && !values) values = (await call(webhook, 'crm.product.property.get', { id: p.ID }, fetchImpl)).result.VALUES;
    byName[field] = { key: `PROPERTY_${p.ID}`, map: enumMap(values) };
  }
  for (const field of ['status', 'floor', 'number', 'type']) {
    if (!byName[field]) throw new Error(`Bitrix property "${PROPS[field]}" not found`);
  }
  const select = ['ID', 'PRICE', 'CURRENCY_ID', 'SECTION_ID', ...Object.values(byName).map((p) => p.key)];
  const products = await listAll(webhook, 'crm.product.list', { order: { ID: 'ASC' }, filter: { SECTION_ID: sectionId }, select }, fetchImpl);
  const rows = [];
  let skipped = 0;
  for (const item of products) {
    const row = { price: item.PRICE, currency: item.CURRENCY_ID || '' };
    for (const [field, p] of Object.entries(byName)) {
      let v = propValue(item[p.key]);
      if (v !== '' && p.map[String(v)]) v = p.map[String(v)];
      row[field] = v;
    }
    if (String(row.type || '').trim() !== APARTMENT_TYPE) { skipped++; continue; }
    if (row.currency && String(row.currency).trim().toUpperCase() !== 'USD') {
      const floor = Number(row.floor);
      const number = Number(row.number);
      const id = Number.isInteger(floor) && Number.isInteger(number) ? aptId(floor, number) : `${row.floor}/${row.number}`;
      throw new Error(`price currency is not USD for ${id}`);
    }
    rows.push({ floor: row.floor, number: row.number, status: row.status, price: row.price, ppm: row.ppm ?? '', area: row.area ?? '' });
  }
  rows.skipped = skipped;
  rows.areaSeen = Boolean(byName.area);
  return rows;
}

const PY_PATCH = `
import json, sys
from pathlib import Path
payload = json.loads(sys.stdin.read())
path = Path(payload["path"])
doc = json.loads(path.read_text(encoding="utf-8"))
by_id = {a["id"]: a for a in doc["apartments"]}
for c in payload["changes"]:
    a = by_id.get(c["id"])
    if a is None:
        raise SystemExit("unknown apartment " + c["id"])
    if "status" in c:
        a["status"] = c["status"]
    if "price_usd" in c:
        if c["price_usd"] is None:
            a.pop("price_usd", None)
            a.pop("price_per_m2_usd", None)
        else:
            a["price_usd"] = float(c["price_usd"])
            ppm = c.get("price_per_m2_usd")
            if ppm is None:
                a.pop("price_per_m2_usd", None)
            else:
                a["price_per_m2_usd"] = float(ppm)
    if c.get("area_m2") is not None:
        a["area_m2"] = float(c["area_m2"])
meta = payload.get("meta") or {}
if meta.get("updated"):
    doc["meta"]["updated"] = meta["updated"]
snap = doc["meta"].get("site_snapshot")
if isinstance(snap, dict):
    if meta.get("snapshot_date"):
        snap["date"] = meta["snapshot_date"]
    if meta.get("snapshot_time"):
        snap["time"] = meta["snapshot_time"]
if meta.get("note") is not None and meta.get("note_index") is not None:
    doc["meta"]["notes"][int(meta["note_index"])] = meta["note"]
text = json.dumps(doc, ensure_ascii=False, separators=(",", ":")) + "\\n"
if '"deal_id"' in text or '"product_id"' in text:
    raise SystemExit("refusing to write forbidden fields")
path.write_text(text, encoding="utf-8")
`;

/** Write status, price and area changes into the original file without reformatting untouched numbers. */
export function writePatched(file, changes, meta) {
  const payload = JSON.stringify({
    path: file,
    changes: changes.map((c) => c.patch || c),
    meta: meta || {},
  });
  const run = spawnSync('python3', ['-c', PY_PATCH], { input: payload, encoding: 'utf8' });
  if (run.status !== 0) throw new Error(scrub(run.stderr || run.stdout || 'could not write the apartment file'));
}

function summarize(changes) {
  const statusN = changes.filter((c) => c.from.status !== c.to.status).length;
  const priceN = changes.filter((c) => !sameMoney(c.from.price, c.to.price) || !sameMoney(c.from.ppm, c.to.ppm)).length;
  const areaN = changes.filter((c) => !sameMoney(c.from.area, c.to.area)).length;
  return { statusN, priceN, areaN };
}

const money = (status, price) => (price == null ? status : `${status} $${price}`);

// ---------- CLI ----------
async function main(argv) {
  const arg = (name) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : undefined; };
  const dry = argv.includes('--dry-run');
  let rows;
  if (argv.includes('--from-bitrix')) {
    const hook = process.env.BITRIX_WEBHOOK_URL;
    if (!hook) { console.log('BITRIX_WEBHOOK_URL is not set; nothing to do.'); return 0; }
    rows = await fetchBitrixRows(hook);
  } else if (arg('--from-file')) {
    rows = JSON.parse(await readFile(arg('--from-file'), 'utf8'));
  } else {
    console.error('Use --from-bitrix or --from-file <rows.json>'); return 2;
  }
  const doc = JSON.parse(await readFile(DATA_FILE, 'utf8'));
  const { doc: next, changes, errors, meta } = applyInventory(doc, rows, { date: arg('--date'), maxChange: arg('--max-change') ? Number(arg('--max-change')) : undefined });
  if (errors.length) { console.error(`Not updated (${errors.length} problems):\n- ` + errors.slice(0, 30).join('\n- ')); return 1; }
  const count = (d, s) => d.apartments.filter((a) => a.status === s).length;
  const { statusN, priceN, areaN } = summarize(changes);
  const skipped = rows.skipped || 0;
  console.log(`Rows: ${rows.length} apartments, skipped ${skipped} non-apartments. Changes: ${changes.length} (status ${statusN}, price ${priceN}, area ${areaN}). Available: ${count(doc, 'available')} → ${count(next, 'available')}.`);
  if (rows.areaSeen === false) console.log('Catalog has no total-area property; area left unchanged.');
  for (const c of changes) {
    const bits = [];
    if (c.from.status !== c.to.status) bits.push('status');
    if (!sameMoney(c.from.price, c.to.price) || !sameMoney(c.from.ppm, c.to.ppm)) bits.push('price');
    if (!sameMoney(c.from.area, c.to.area)) bits.push('area');
    const area = bits.includes('area') ? ` area ${c.from.area} → ${c.to.area}` : '';
    console.log(`  ${c.id}: ${money(c.from.status, c.from.price)} → ${money(c.to.status, c.to.price)}${area} [${bits.join(', ')}]`);
  }
  if (!changes.length || dry) return 0;
  writePatched(fileURLToPath(DATA_FILE), changes, meta);
  console.log('Updated public/data/apartments.json');
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then((code) => process.exit(code), (e) => { console.error(scrub(e.message)); process.exit(1); });
}
