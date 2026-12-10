import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decide, slotWindow } from '../../scripts/refresh-slot.mjs';

const at = (iso) => new Date(iso);

test('morning backup runs when nothing has succeeded since 09:20', () => {
  const now = at('2026-12-10T06:25:00Z'); // 10:25 Tbilisi
  assert.equal(slotWindow(now).label, '10:00');
  const decision = decide({ now, successes: [], event: 'schedule' });
  assert.equal(decision.run, true);
});

test('an early 09:51 run covers the 10:00 slot', () => {
  const early = at('2026-12-10T05:51:00Z');
  const backup = at('2026-12-10T06:25:00Z');
  const decision = decide({
    now: backup,
    event: 'schedule',
    successes: [{ id: 11, createdAt: early.toISOString() }],
    selfId: 12,
  });
  assert.equal(decision.run, false);
  assert.match(decision.reason, /10:00/);
});

test('yesterday evening does not cover this morning', () => {
  const now = at('2026-12-10T06:00:00Z');
  const decision = decide({
    now,
    event: 'schedule',
    successes: [{ id: 9, createdAt: '2026-12-09T18:10:00Z' }],
  });
  assert.equal(decision.run, true);
});

test('a manual run always proceeds', () => {
  const decision = decide({
    event: 'workflow_dispatch',
    now: at('2026-12-10T06:25:00Z'),
    successes: [{ id: 11, createdAt: '2026-12-10T06:02:00Z' }],
  });
  assert.equal(decision.run, true);
});

test('a delayed Saturday night run on Sunday is the 22:00 slot', () => {
  const now = at('2026-12-13T00:30:00+04:00');
  assert.equal(slotWindow(now).label, '22:00');
  const decision = decide({
    now,
    event: 'schedule',
    successes: [{ id: 20, createdAt: '2026-12-12T22:05:00+04:00' }],
    selfId: 21,
  });
  assert.equal(decision.run, false);
});
