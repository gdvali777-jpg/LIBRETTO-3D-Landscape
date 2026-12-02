// Every green floor lists at least one available apartment; other floors list none.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freeOnFloor, floorIsGreen, floorBandFill, FLOOR_BAND_GREEN, FLOOR_BAND_RED, listedOnFloor } from '../../src/floor-match.js';

const doc = JSON.parse(readFileSync(new URL('../../public/data/apartments.json', import.meta.url), 'utf8'));
const FREE = new Set(['available']);

test('one building, 495 apartments, 15 on each floor from 5 to 37', () => {
  assert.equal(doc.blocks.length, 1);
  assert.equal(doc.blocks[0].id, 'GD');
  assert.equal(doc.apartments.length, 495);
  assert.deepEqual(doc.meta.residential_floors, [5, 37]);
  for (let floor = 5; floor <= 37; floor++) {
    const onFloor = doc.apartments.filter((a) => a.block === 'GD' && a.floor === floor);
    assert.equal(onFloor.length, 15, `floor ${floor}`);
  }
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
  assert.deepEqual(counts, { available: 236, reserved: 13, sold: 244, queue: 2 });
});

test('green floors and the free list are the same predicate', () => {
  let green = 0;
  let freeApts = 0;
  for (let floor = 5; floor <= 37; floor++) {
    const free = freeOnFloor(doc.apartments, 'GD', floor);
    const isGreen = floorIsGreen(doc.apartments, 'GD', floor);
    const listed = listedOnFloor(doc.apartments, 'GD', floor, FREE);
    assert.equal(isGreen, free.length > 0, `floor ${floor}`);
    assert.equal(floorBandFill(doc.apartments, 'GD', floor), isGreen ? FLOOR_BAND_GREEN : FLOOR_BAND_RED);
    assert.equal(listed.length, free.length);
    if (isGreen) { green += 1; freeApts += listed.length; }
  }
  assert.equal(freeApts, 236);
  assert.ok(green > 0);
});
