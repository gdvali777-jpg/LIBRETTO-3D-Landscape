// The scheduled refresh must not treat the token-opened pull_request smoke
// run as its gate. That run stops at action_required and never executes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const refresh = readFileSync(new URL('../../.github/workflows/refresh-inventory.yml', import.meta.url), 'utf8');
const smoke = readFileSync(new URL('../../.github/workflows/pr-smoke.yml', import.meta.url), 'utf8');

test('inventory smoke is the called workflow, not the pull_request run', () => {
  assert.match(refresh, /uses: \.\/\.github\/workflows\/pr-smoke\.yml/);
  assert.match(refresh, /ref: \$\{\{ needs\.refresh\.outputs\.sha \}\}/);
  assert.doesNotMatch(refresh, /gh run list --workflow=pr-smoke\.yml/);
  assert.doesNotMatch(refresh, /statusCheckRollup/);
  assert.match(smoke, /workflow_call:/);
  assert.match(smoke, /sha: \$\{\{ steps\.rev\.outputs\.sha \}\}/);
  const smokeStep = smoke.indexOf('name: Smoke');
  const revStep = smoke.indexOf('name: Record the tested commit');
  assert.ok(smokeStep > 0 && revStep > smokeStep, 'the tested sha is recorded only after smoke');
});

test('UI smoke success is recorded only for the commit smoke tested', () => {
  const gate = refresh.indexOf('needs.smoke.result == \'success\'');
  const compare = refresh.indexOf('SMOKE_SHA" != "$SHA"');
  const post = refresh.indexOf("context='UI smoke'");
  const merge = refresh.indexOf('/pulls/${number}/merge');
  assert.ok(gate > 0 && compare > gate && post > compare && merge > post);
  assert.match(refresh, /commits\/\$\{SHA\}\/statuses/);
  assert.doesNotMatch(refresh, /success UI smoke \$SHA/);
  assert.match(refresh, /GH_REPO: \$\{\{ github\.repository \}\}/);
  assert.match(refresh, /gh workflow run pages\.yml --ref main/);
  assert.match(refresh, /databaseId > /);
  assert.doesNotMatch(refresh, /--admin/);
  assert.match(refresh, /cron: '25 6,18 \* \* 1-6'/);
  assert.match(refresh, /cron: '50 6,18 \* \* 1-6'/);
  assert.match(refresh, /refresh-slot\.mjs --from-github/);
});

test('data preflight does not pin an available-apartment count', () => {
  const floor = readFileSync(new URL('./floor-free.test.mjs', import.meta.url), 'utf8');
  assert.match(floor, /price only|only for available|prices are stored only/i);
  assert.doesNotMatch(floor, /counts\.available\s*===?\s*\d+/);
  assert.doesNotMatch(floor, /assert\.equal\(\s*counts\.available\s*,\s*\d+/);
  assert.match(floor, /freeApts, available/);
});
