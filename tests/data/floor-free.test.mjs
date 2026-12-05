// Every green floor lists at least one available apartment; other floors list none.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freeOnFloor, floorIsGreen, floorBandFill, FLOOR_BAND_GREEN, FLOOR_BAND_RED, listedOnFloor } from '../../src/floor-match.js';

const doc = JSON.parse(readFileSync(new URL('../../public/data/apartments.json', import.meta.url), 'utf8'));
const FREE = new Set(['available']);

// Floors 3, 4, 6 and 7 have 6 apartments (one Cavatina takes two slots); the rest have 7.
const PER_FLOOR = { 3: 6, 4: 6, 6: 6, 7: 6 };

test('one building, 94 apartments on floors 2 to 15', () => {
  assert.equal(doc.blocks.length, 1);
  assert.equal(doc.blocks[0].id, 'LB');
  assert.equal(doc.apartments.length, 94);
  assert.deepEqual(doc.meta.residential_floors, [2, 15]);
  for (let floor = 2; floor <= 15; floor++) {
    const onFloor = doc.apartments.filter((a) => a.block === 'LB' && a.floor === floor);
    assert.equal(onFloor.length, PER_FLOOR[floor] || 7, `floor ${floor}`);
  }
  const numbers = doc.apartments.map((a) => Number(a.number)).sort((a, b) => a - b);
  assert.deepEqual(numbers, Array.from({ length: 94 }, (_, i) => i + 1));
});

test('no client names, product ids or deal ids in the data', () => {
  const text = JSON.stringify(doc);
  for (const key of ['client', 'კლიენტი', 'product_id', 'deal_id', 'crm']) assert.ok(!text.includes(`"${key}`), key);
});

test('prices are stored only for available apartments', () => {
  for (const a of doc.apartments) {
    if (a.status === 'available') {
      assert.ok(a.price_usd > 0, a.id);
      assert.ok(a.price_per_m2_usd > 0, a.id);
    } else {
      assert.equal(a.price_usd, undefined, a.id);
      assert.equal(a.price_per_m2_usd, undefined, a.id);
    }
  }
  const counts = {};
  for (const a of doc.apartments) counts[a.status] = (counts[a.status] || 0) + 1;
  // Counts follow the file. A scheduled refresh changes them, so they are not pinned.
  const known = new Set(['available', 'reserved', 'sold', 'queue', 'nfs']);
  for (const status of Object.keys(counts)) assert.ok(known.has(status), status);
  assert.equal(Object.values(counts).reduce((sum, n) => sum + n, 0), doc.apartments.length);
  assert.ok(counts.available > 0);
});

test('green floors and the free list are the same predicate', () => {
  let green = 0;
  let freeApts = 0;
  for (let floor = 2; floor <= 15; floor++) {
    const free = freeOnFloor(doc.apartments, 'LB', floor);
    const isGreen = floorIsGreen(doc.apartments, 'LB', floor);
    const listed = listedOnFloor(doc.apartments, 'LB', floor, FREE);
    assert.equal(isGreen, free.length > 0, `floor ${floor}`);
    assert.equal(floorBandFill(doc.apartments, 'LB', floor), isGreen ? FLOOR_BAND_GREEN : FLOOR_BAND_RED);
    assert.equal(listed.length, free.length);
    if (isGreen) { green += 1; freeApts += listed.length; }
  }
  const available = doc.apartments.filter((a) => a.status === 'available').length;
  assert.equal(freeApts, available);
  assert.ok(green > 0);
});
