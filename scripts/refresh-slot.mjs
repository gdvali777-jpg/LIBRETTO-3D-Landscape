// Decides whether a scheduled inventory refresh still needs to run.
// GitHub often starts the 10:00 or 22:00 Tbilisi cron late, early, or not at all.
// Backup crons call this and do nothing when a successful refresh already
// covered that slot. A manual run always proceeds.

const OFFSET = '+04:00';

function parts(now) {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Tbilisi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    weekday: 'short',
  });
  return Object.fromEntries(fmt.formatToParts(now).map((p) => [p.type, p.value]));
}

function pad(n) { return String(n).padStart(2, '0'); }

function shiftDay(year, month, day, delta) {
  const dt = new Date(Date.UTC(year, month - 1, day));
  dt.setUTCDate(dt.getUTCDate() + delta);
  return { year: dt.getUTCFullYear(), month: dt.getUTCMonth() + 1, day: dt.getUTCDate() };
}

/** The slot this moment belongs to, and the earliest run that counts for it. */
export function slotWindow(now = new Date()) {
  const p = parts(now);
  let year = Number(p.year);
  let month = Number(p.month);
  let day = Number(p.day);
  const hour = Number(p.hour);
  let label;
  let startHour;
  let startMinute;
  if (p.weekday === 'Sun' && hour < 4) {
    const prev = shiftDay(year, month, day, -1);
    year = prev.year;
    month = prev.month;
    day = prev.day;
    label = '22:00';
    startHour = 21;
    startMinute = 20;
  } else if (hour < 16) {
    label = '10:00';
    startHour = 9;
    startMinute = 20;
  } else {
    label = '22:00';
    startHour = 21;
    startMinute = 20;
  }
  const start = new Date(`${year}-${pad(month)}-${pad(day)}T${pad(startHour)}:${pad(startMinute)}:00${OFFSET}`);
  return { label, start };
}

export function decide({ event = 'schedule', now = new Date(), successes = [], selfId = '' } = {}) {
  if (event !== 'schedule') return { run: true, reason: 'Manual refresh. Running.' };
  const window = slotWindow(now);
  const start = window.start.getTime();
  const prior = successes.filter((run) => String(run.id) !== String(selfId) && new Date(run.createdAt).getTime() >= start);
  if (prior.length) {
    return { run: false, reason: `Slot ${window.label} already has a successful refresh (${prior[0].id}).` };
  }
  return { run: true, reason: `Slot ${window.label} has no successful refresh since ${window.start.toISOString()}.` };
}

function writeOutput(key, value) {
  const file = process.env.GITHUB_OUTPUT;
  const line = `${key}=${value}`;
  if (file) {
    return import('node:fs').then((fs) => fs.appendFileSync(file, `${line}\n`));
  }
  return Promise.resolve();
}

async function fromGithub() {
  const { spawnSync } = await import('node:child_process');
  const listed = spawnSync('gh', [
    'run', 'list',
    '--workflow=refresh-inventory.yml',
    '--status=success',
    '--limit=30',
    '--json', 'databaseId,createdAt,conclusion',
  ], { encoding: 'utf8' });
  if (listed.status !== 0) {
    console.error(listed.stderr || 'Could not list refresh runs.');
    process.exit(listed.status || 1);
  }
  const successes = JSON.parse(listed.stdout || '[]')
    .filter((run) => run.conclusion === 'success')
    .map((run) => ({ id: run.databaseId, createdAt: run.createdAt }));
  const decision = decide({
    event: process.env.GITHUB_EVENT_NAME || 'schedule',
    now: new Date(),
    successes,
    selfId: process.env.GITHUB_RUN_ID || '',
  });
  console.log(decision.reason);
  const summary = process.env.GITHUB_STEP_SUMMARY;
  if (summary) {
    const { appendFileSync } = await import('node:fs');
    appendFileSync(summary, `### Refresh slot\n${decision.reason}\n`);
  }
  await writeOutput('run', decision.run ? 'true' : 'false');
  await writeOutput('reason', decision.reason.replace(/\n/g, ' '));
  if (!decision.run) process.exit(0);
}

if (process.argv.includes('--from-github')) {
  fromGithub().catch((err) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
