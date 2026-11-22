// Quick health check for a GeoTimeline checkout:  npm run check
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let failed = false;
const ok = (msg) => console.log(`  OK    ${msg}`);
const bad = (msg, fix) => {
  failed = true;
  console.log(`  FAIL  ${msg}${fix ? `\n        -> ${fix}` : ''}`);
};

console.log('GeoTimeline check\n');

const major = Number(process.versions.node.split('.')[0]);
major >= 20 ? ok(`Node.js ${process.versions.node}`) : bad(`Node.js ${process.versions.node} is too old`, 'Install Node.js 20 or newer');

let initSqlJs;
try {
  initSqlJs = (await import('sql.js')).default;
  ok('sql.js is installed');
} catch {
  bad('sql.js is not installed', 'run: npm install');
}

const seedPath = path.join(root, 'db', 'events.seed.json');
let seedCount = 0;
let seedIndia = 0;
try {
  const seed = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
  seedCount = seed.length;
  seedIndia = seed.filter((e) => e.indiaRelated === true).length;
  seedIndia > 0 ? ok(`db/events.seed.json: ${seedCount} events, ${seedIndia} India-related`) : bad('db/events.seed.json has no India-related events', 'Use the latest geotimeline.zip');
} catch (e) {
  bad(`cannot read db/events.seed.json (${e.message})`, 'Use the latest geotimeline.zip');
}

const dbPath = path.join(root, 'db', 'geotimeline.db');
if (initSqlJs && fs.existsSync(dbPath)) {
  try {
    const SQL = await initSqlJs();
    const db = new SQL.Database(fs.readFileSync(dbPath));
    const cols = db.exec('PRAGMA table_info(events)')[0]?.values.map((r) => r[1]) ?? [];
    if (!cols.includes('india_related')) {
      bad('db/geotimeline.db is outdated (no india_related column)', 'run: npm run db:seed');
    } else {
      if (!cols.includes('kid_story') || !cols.includes('kid_story_hi')) bad('db/geotimeline.db is outdated (missing story or Hindi columns)', 'run: npm run db:seed');
      const [total, india] = db.exec('SELECT COUNT(*), SUM(india_related) FROM events')[0].values[0];
      total === seedCount && india === seedIndia
        ? ok(`db/geotimeline.db: ${total} events, ${india} India-related`)
        : bad(`db/geotimeline.db (${total}/${india}) does not match the seed file (${seedCount}/${seedIndia})`, 'run: npm run db:seed');
    }
  } catch (e) {
    bad(`db/geotimeline.db is unreadable (${e.message})`, 'run: npm run db:seed');
  }
} else if (initSqlJs) {
  bad('db/geotimeline.db is missing', 'run: npm run db:seed');
}

const jsonPath = path.join(root, 'public', 'data', 'events.json');
try {
  const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  const india = data.filter((e) => e.indiaRelated === true).length;
  data.length === seedCount && india === seedIndia
    ? ok(`public/data/events.json: ${data.length} events, ${india} India-related`)
    : bad(`public/data/events.json (${data.length}/${india}) does not match the seed file`, 'run: npm run db:seed');
} catch (e) {
  bad(`cannot read public/data/events.json (${e.message})`, 'run: npm run db:seed');
}

try {
  const quiz = JSON.parse(fs.readFileSync(path.join(root, 'public', 'data', 'quiz.json'), 'utf8'));
  const n = Object.keys(quiz).length;
  n >= seedCount ? ok(`public/data/quiz.json: questions for ${n} events`) : bad(`public/data/quiz.json has questions for only ${n} of ${seedCount} events`, 'add them in data/quiz/, then run: npm run db:seed');
} catch (e) {
  bad(`cannot read public/data/quiz.json (${e.message})`, 'run: npm run db:seed');
}

try {
  const b = JSON.parse(fs.readFileSync(path.join(root, 'public', 'data', 'boundaries.json'), 'utf8'));
  const mapped = Object.keys(b.events).length;
  mapped >= seedCount ? ok(`public/data/boundaries.json: ${Object.keys(b.regions).length} outlines for ${mapped} events`) : bad(`public/data/boundaries.json only covers ${mapped} of ${seedCount} events`, 'Use the latest geotimeline.zip');
} catch (e) {
  bad(`cannot read public/data/boundaries.json (${e.message})`, 'Use the latest geotimeline.zip');
}

for (const f of ['lib/db.ts', 'lib/data.ts', 'lib/speech.ts', 'lib/boundaries.ts', 'app/api/events/route.ts']) {
  fs.existsSync(path.join(root, f)) ? ok(f) : bad(`${f} is missing`, 'Use the latest geotimeline.zip');
}
const dbSource = fs.existsSync(path.join(root, 'lib/db.ts')) ? fs.readFileSync(path.join(root, 'lib/db.ts'), 'utf8') : '';
if (dbSource.includes('better-sqlite3')) bad('lib/db.ts is an old version (uses better-sqlite3)', 'Replace it with lib/db.ts from the latest zip');
else if (dbSource.includes('india_related')) ok('lib/db.ts is the current version');
else if (dbSource) bad('lib/db.ts is outdated (no india_related support)', 'Replace it with lib/db.ts from the latest zip');

console.log(failed ? '\nProblems found. Fix the items marked FAIL, delete the .next folder, then restart the server.' : '\nAll good. If the app still shows an error, delete the .next folder and restart.');
process.exit(failed ? 1 : 0);
