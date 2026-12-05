// Data refresh: node --test tests/data
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { applyInventory, fetchBitrixRows, aptId, writePatched, SECTION_ID } from '../../scripts/refresh-inventory.mjs';

const scriptUrl = new URL('../../scripts/refresh-inventory.mjs', import.meta.url);
const dataUrl = new URL('../../public/data/apartments.json', import.meta.url);
const source = readFileSync(scriptUrl, 'utf8');
const doc = JSON.parse(readFileSync(dataUrl, 'utf8'));
const LABEL = { available: 'თავისუფალი', reserved: 'დაჯავშნილი', sold: 'გაყიდული', queue: 'ჯავშნის რიგი', nfs: 'NFS' };

const asIs = () => doc.apartments.map((a) => ({
  floor: a.floor,
  number: a.number,
  status: LABEL[a.status],
  price: a.price_usd ?? 0,
  ppm: a.price_per_m2_usd ?? '',
  area: a.area_m2,
}));

test('ids follow the site convention', () => {
  assert.equal(aptId(7, 35), 'LB-07-035');
  assert.equal(SECTION_ID, 102);
});

test('the script names no webhook or Google API key, and only list/get methods', () => {
  assert.doesNotMatch(source, /\/rest\/\d+\/[A-Za-z0-9]{6,}/);
  assert.doesNotMatch(source, /AIza[0-9A-Za-z_-]{10,}/);
  assert.doesNotMatch(source, /deal_id\s*:/);
  const methods = source.match(/'crm\.[a-z.]+'/gi) || [];
  assert.ok(methods.length >= 4, methods.join(','));
  for (const m of methods) assert.match(m, /\.(list|get)'$/, m);
});

test('unchanged catalog: no changes', () => {
  const { doc: next, changes, errors } = applyInventory(doc, asIs(), { date: '2030-01-01' });
  assert.deepEqual(errors, []);
  assert.equal(changes.length, 0);
  assert.equal(JSON.stringify(next), JSON.stringify(doc));
});

test('a sold price in the catalog is not stored, and cents are kept', () => {
  const rows = asIs();
  const sold = rows.find((r) => r.status === LABEL.sold);
  sold.price = 999999.99;
  const queued = rows.find((r) => r.status === LABEL.queue);
  queued.price = 123.45;
  const { changes, errors, doc: next } = applyInventory(doc, rows, { date: '2030-01-01' });
  assert.deepEqual(errors, []);
  assert.equal(changes.length, 0);
  assert.equal(next.apartments.some((a) => a.status !== 'available' && a.price_usd != null), false);
});

test('status and price change; price only kept for available, with cents', () => {
  const rows = asIs();
  const sold = rows.find((r) => r.status === LABEL.available);
  const soldId = aptId(sold.floor, sold.number);
  sold.status = LABEL.sold;
  const freed = rows.find((r) => r.status === LABEL.queue);
  const freedId = aptId(freed.floor, freed.number);
  freed.status = LABEL.available;
  freed.price = 123456.4;
  freed.ppm = 2112.5;
  const { doc: next, changes, errors } = applyInventory(doc, rows, { date: '2030-01-01' });
  assert.deepEqual(errors, []);
  assert.equal(changes.length, 2);
  const a = next.apartments.find((x) => x.id === freedId);
  assert.equal(a.status, 'available');
  assert.equal(a.price_usd, 123456.4);
  assert.equal(a.price_per_m2_usd, 2112.5);
  const s = next.apartments.find((x) => x.id === soldId);
  assert.equal(s.status, 'sold');
  assert.equal(s.price_usd, undefined);
  assert.equal(s.price_per_m2_usd, undefined);
  assert.equal(next.apartments.some((x) => x.status !== 'available' && x.price_usd != null), false);
  assert.equal(next.meta.updated, '2030-01-01');
  assert.equal(next.meta.site_snapshot.date, '2030-01-01');
  assert.equal(next.meta.site_snapshot.time, doc.meta.site_snapshot.time);
  assert.match(next.meta.notes[1], /snapshot of 2030-01-01 /);
  assert.equal(next.blocks[0].snapshot, doc.blocks[0].snapshot);
  assert.deepEqual(next.apartments.map((x) => [x.id, x.slot, x.type_key, x.outline]), doc.apartments.map((x) => [x.id, x.slot, x.type_key, x.outline]));
});

test('one cent is a price change; a fraction of a cent is not', () => {
  const rows = asIs();
  const av = rows.find((r) => r.status === LABEL.available);
  av.price = av.price + 0.004;
  const same = applyInventory(doc, rows);
  assert.deepEqual(same.errors, []);
  assert.equal(same.changes.length, 0);
  av.price = av.price + 0.01;
  const moved = applyInventory(doc, rows);
  assert.deepEqual(moved.errors, []);
  assert.equal(moved.changes.length, 1);
  assert.equal(moved.changes[0].to.price, Math.round((av.price) * 100) / 100);
});

test('catalog price per m2 is kept when it is not price divided by area', () => {
  const rows = asIs();
  const { changes, errors, doc: next } = applyInventory(doc, rows);
  assert.deepEqual(errors, []);
  assert.equal(changes.length, 0);
  const a = next.apartments.find((x) => x.id === 'LB-02-002');
  assert.equal(a.price_per_m2_usd, 4578);
  assert.notEqual(Math.round((a.price_usd / a.area_m2) * 100) / 100, a.price_per_m2_usd);
});

test('area change is recorded and other areas stay', () => {
  const rows = asIs();
  const row = rows.find((r) => aptId(r.floor, r.number) === 'LB-02-002');
  row.area = row.area + 1.25;
  const { changes, errors, doc: next } = applyInventory(doc, rows, { date: '2030-01-01' });
  assert.deepEqual(errors, []);
  assert.equal(changes.length, 1);
  assert.equal(changes[0].to.area, row.area);
  assert.equal(next.apartments.find((a) => a.id === 'LB-02-002').area_m2, row.area);
  const other = next.apartments.find((a) => a.id === 'LB-02-003');
  assert.equal(other.area_m2, doc.apartments.find((a) => a.id === 'LB-02-003').area_m2);
});

test('refuses: missing apartment, extra apartment, duplicate, unknown status, available without price', () => {
  const missing = applyInventory(doc, asIs().slice(1));
  assert.match(missing.errors.join(), /missing in Bitrix/);
  assert.equal(missing.doc, doc);

  const rows = asIs();
  rows.push({ floor: 2, number: 1, status: LABEL.sold, price: 1 });
  rows.push({ floor: 99, number: 1, status: LABEL.sold, price: 1 });
  rows[0].status = 'რაღაც';
  const av = rows.find((r) => r.status === LABEL.available);
  av.price = '';
  const r = applyInventory(doc, rows);
  const e = r.errors.join('\n');
  assert.match(e, /unknown status/);
  assert.match(e, /duplicate/);
  assert.match(e, /not on the site/);
  assert.match(e, /available without price/);
  assert.equal(r.doc, doc);
});

test('refuses a mass status change above the limit', () => {
  const rows = asIs().map((r) => ({ ...r, status: LABEL.sold }));
  const r = applyInventory(doc, rows);
  assert.match(r.errors.join(), /refusing/);
  assert.equal(r.doc, doc);
});

test('writer changes one apartment and keeps the file number style', () => {
  const dir = mkdtempSync(join(tmpdir(), 'libretto-inv-'));
  const file = join(dir, 'apartments.json');
  const original = readFileSync(dataUrl);
  writeFileSync(file, original);
  try {
    writePatched(file, [{
      patch: { id: 'LB-08-043', status: 'available', price_usd: '274498.3', price_per_m2_usd: '4697.9' },
    }], {
      updated: '2030-01-01',
      snapshot_date: '2030-01-01',
      snapshot_time: '11:55',
      note_index: 1,
      note: doc.meta.notes[1].replace(/snapshot of \d{4}-\d{2}-\d{2} \d{2}:\d{2}/, 'snapshot of 2030-01-01 11:55'),
    });
    const raw = readFileSync(file, 'utf8');
    assert.match(raw, /"floor_2_elevation_m":5\.0/);
    assert.match(raw, /"price_per_m2_usd":4578\.0/);
    const next = JSON.parse(raw);
    const a = next.apartments.find((x) => x.id === 'LB-08-043');
    assert.equal(a.status, 'available');
    assert.equal(a.price_usd, 274498.3);
    assert.equal(a.price_per_m2_usd, 4697.9);
    assert.equal(next.meta.updated, '2030-01-01');
    assert.equal(next.meta.site_snapshot.time, '11:55');
    assert.equal(raw.includes('"deal_id"'), false);
    assert.equal(raw.includes('"product_id"'), false);
    const untouched = doc.apartments.find((x) => x.id === 'LB-02-002');
    const still = next.apartments.find((x) => x.id === 'LB-02-002');
    assert.equal(still.price_usd, untouched.price_usd);
    assert.equal(still.status, untouched.status);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('running without the secret does not change the apartment file', () => {
  const before = readFileSync(dataUrl);
  const env = { ...process.env };
  delete env.BITRIX_WEBHOOK_URL;
  const run = spawnSync(process.execPath, [fileURLToPath(scriptUrl), '--from-bitrix'], { encoding: 'utf8', env });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /BITRIX_WEBHOOK_URL is not set/);
  assert.equal(readFileSync(dataUrl).equals(before), true);
  assert.doesNotMatch(run.stdout + run.stderr, /https?:\/\//);
});

test('Bitrix REST: maps list properties, skips non-apartments, follows pages, read-only methods only', async () => {
  const calls = [];
  const props = [
    { ID: 76, NAME: 'სტატუსი', PROPERTY_TYPE: 'L' },
    { ID: 79, NAME: 'სართული', PROPERTY_TYPE: 'N' },
    { ID: 82, NAME: 'ბინის ნომერი', PROPERTY_TYPE: 'S' },
    { ID: 90, NAME: 'ფართის ტიპი', PROPERTY_TYPE: 'L' },
    { ID: 91, NAME: 'კვ/მ ღირებულება', PROPERTY_TYPE: 'N' },
    { ID: 92, NAME: 'საერთო ფართი', PROPERTY_TYPE: 'N' },
  ];
  const pages = [
    { result: [{ ID: 1, PRICE: '274498.30', CURRENCY_ID: 'USD', SECTION_ID: '102', PROPERTY_76: { value: '301' }, PROPERTY_79: { value: '7' }, PROPERTY_82: { value: '35' }, PROPERTY_90: { value: '401' }, PROPERTY_91: { value: '4697.90' }, PROPERTY_92: { value: '58.43' } }], next: 50 },
    { result: [
      { ID: 2, PRICE: '100', CURRENCY_ID: 'USD', SECTION_ID: '102', PROPERTY_76: { value: '302' }, PROPERTY_79: { value: '2' }, PROPERTY_82: { value: '1' }, PROPERTY_90: { value: '401' }, PROPERTY_91: { value: '1' }, PROPERTY_92: { value: '66.3' } },
      { ID: 3, PRICE: '5000', CURRENCY_ID: 'USD', SECTION_ID: '102', PROPERTY_76: { value: '302' }, PROPERTY_79: { value: '0' }, PROPERTY_82: { value: '1' }, PROPERTY_90: { value: '402' }, PROPERTY_91: { value: '' }, PROPERTY_92: { value: '12' } },
    ] },
  ];
  const fetchImpl = async (url, init) => {
    const method = url.split('/').pop().replace('.json', '');
    calls.push(method);
    const body = JSON.parse(init.body);
    let result;
    if (method === 'crm.productsection.list') result = { result: [{ ID: '102', NAME: 'LIBRETTO' }] };
    else if (method === 'crm.product.property.list') result = { result: props };
    else if (method === 'crm.product.property.get') result = { result: { VALUES: { 301: { ID: 301, VALUE: 'თავისუფალი' }, 302: { ID: 302, VALUE: 'გაყიდული' }, 401: { ID: 401, VALUE: 'ბინა' }, 402: { ID: 402, VALUE: 'პარკინგი' } } } };
    else if (method === 'crm.product.list') {
      assert.equal(body.filter.SECTION_ID, 102);
      assert.deepEqual(body.select.includes('NAME'), false);
      result = pages[body.start ? 1 : 0];
    } else throw new Error(`unexpected ${method}`);
    return { ok: true, json: async () => result };
  };
  const rows = await fetchBitrixRows('https://crm.biograpi.ge/rest/1/x/', { fetchImpl });
  assert.deepEqual(rows.map(({ floor, number, status, price, ppm, area }) => ({ floor, number, status, price, ppm, area })), [
    { floor: '7', number: '35', status: 'თავისუფალი', price: '274498.30', ppm: '4697.90', area: '58.43' },
    { floor: '2', number: '1', status: 'გაყიდული', price: '100', ppm: '1', area: '66.3' },
  ]);
  assert.equal(rows.skipped, 1);
  assert.ok(calls.every((m) => /\.(list|get)$/.test(m)), `only read calls: ${calls}`);
});

test('Bitrix REST: rejects a webhook outside crm.biograpi.ge', async () => {
  await assert.rejects(fetchBitrixRows('https://example.com/rest/1/x/'), /crm\.biograpi\.ge/);
});

test('Bitrix REST: refuses a section that is not LIBRETTO', async () => {
  const fetchImpl = async (url) => {
    const method = url.split('/').pop().replace('.json', '');
    if (method === 'crm.productsection.list') return { ok: true, json: async () => ({ result: [{ ID: '102', NAME: 'HISNI' }] }) };
    throw new Error(`unexpected ${method}`);
  };
  await assert.rejects(fetchBitrixRows('https://crm.biograpi.ge/rest/1/x/', { fetchImpl }), /expected LIBRETTO/);
});
