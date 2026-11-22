// Builds db/geotimeline.db (SQLite) from db/events.seed.json and writes a
// static fallback copy to public/data/events.json.
// Run with:  npm run db:seed
import initSqlJs from 'sql.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const seedPath = path.join(root, 'db', 'events.seed.json');
const dbPath = path.join(root, 'db', 'geotimeline.db');
const fallbackPath = path.join(root, 'public', 'data', 'events.json');

const REGIONS = ['Europe', 'Asia', 'Americas', 'Africa', 'Oceania', 'Middle East'];
const CATEGORIES = ['war', 'science', 'politics', 'culture'];

const events = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
if (!Array.isArray(events) || events.length === 0) {
  throw new Error('Seed file must contain a non-empty array');
}

// Application-level validation (the database also enforces CHECK constraints).
const seen = new Set();
for (const e of events) {
  const where = `event "${e.id}"`;
  if (!e.id || seen.has(e.id)) throw new Error(`${where}: missing or duplicate id`);
  seen.add(e.id);
  if (!Number.isInteger(e.year) || e.year < 1900 || e.year > 1999) throw new Error(`${where}: year must be 1900-1999`);
  if (!(e.lat >= -90 && e.lat <= 90) || !(e.lng >= -180 && e.lng <= 180)) throw new Error(`${where}: bad coordinates`);
  if (!REGIONS.includes(e.region)) throw new Error(`${where}: bad region`);
  if (!CATEGORIES.includes(e.category)) throw new Error(`${where}: bad category`);
  if (typeof e.isMajor !== 'boolean') throw new Error(`${where}: isMajor must be boolean`);
  if (typeof e.indiaRelated !== 'boolean') throw new Error(`${where}: indiaRelated must be boolean`);
  if (!e.shortSummary || e.shortSummary.length > 120) throw new Error(`${where}: shortSummary must be 1-120 chars`);
  for (const k of ['title', 'dateString', 'country', 'fullDescription', 'wikipediaTitle', 'kidStory', 'titleHi', 'kidStoryHi']) {
    if (typeof e[k] !== 'string' || e[k].trim() === '') throw new Error(`${where}: ${k} is required`);
  }
}

if (fs.existsSync(dbPath)) fs.rmSync(dbPath);
const SQL = await initSqlJs();
const db = new SQL.Database();

db.run(`
CREATE TABLE events (
  id               TEXT PRIMARY KEY,
  title            TEXT NOT NULL,
  year             INTEGER NOT NULL CHECK (year BETWEEN 1900 AND 1999),
  date_string      TEXT NOT NULL,
  lat              REAL NOT NULL CHECK (lat BETWEEN -90 AND 90),
  lng              REAL NOT NULL CHECK (lng BETWEEN -180 AND 180),
  country          TEXT NOT NULL,
  region           TEXT NOT NULL CHECK (region IN (${REGIONS.map((r) => `'${r}'`).join(', ')})),
  category         TEXT NOT NULL CHECK (category IN (${CATEGORIES.map((c) => `'${c}'`).join(', ')})),
  is_major         INTEGER NOT NULL CHECK (is_major IN (0, 1)),
  india_related    INTEGER NOT NULL DEFAULT 0 CHECK (india_related IN (0, 1)),
  short_summary    TEXT NOT NULL CHECK (length(short_summary) <= 120),
  kid_story        TEXT NOT NULL CHECK (length(kid_story) > 0),
  title_hi         TEXT NOT NULL CHECK (length(title_hi) > 0),
  kid_story_hi     TEXT NOT NULL CHECK (length(kid_story_hi) > 0),
  full_description TEXT NOT NULL,
  wikipedia_title  TEXT NOT NULL
);
CREATE INDEX idx_events_year ON events (year);
CREATE INDEX idx_events_region ON events (region);
CREATE INDEX idx_events_category ON events (category);
CREATE INDEX idx_events_india ON events (india_related);
`);

const insert = db.prepare(`
  INSERT INTO events (id, title, year, date_string, lat, lng, country, region, category,
                      is_major, india_related, short_summary, kid_story, title_hi, kid_story_hi, full_description, wikipedia_title)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);
db.run('BEGIN');
for (const e of events) {
  insert.run([
    e.id, e.title, e.year, e.dateString, e.lat, e.lng, e.country, e.region,
    e.category, e.isMajor ? 1 : 0, e.indiaRelated ? 1 : 0, e.shortSummary, e.kidStory, e.titleHi, e.kidStoryHi, e.fullDescription, e.wikipediaTitle,
  ]);
}
db.run('COMMIT');
insert.free();

// sql.js keeps the database in memory; export it as a regular SQLite file.
fs.writeFileSync(dbPath, Buffer.from(db.export()));
db.close();

fs.mkdirSync(path.dirname(fallbackPath), { recursive: true });
fs.writeFileSync(fallbackPath, JSON.stringify(events, null, 2) + '\n');

const major = events.filter((e) => e.isMajor).length;
const india = events.filter((e) => e.indiaRelated).length;
console.log(`Seeded ${events.length} events (${major} major, ${india} India-related) -> db/geotimeline.db`);
console.log('Wrote static fallback -> public/data/events.json');

// Quiz bank: one hand-written question per event (data/quiz/*.json), checked
// and merged into public/data/quiz.json, which the quiz loads on demand.
const quizDir = path.join(root, 'data', 'quiz');
const ids = new Set(events.map((e) => e.id));
const bank = {};
for (const file of fs.readdirSync(quizDir).filter((f) => f.endsWith('.json')).sort()) {
  for (const item of JSON.parse(fs.readFileSync(path.join(quizDir, file), 'utf8'))) {
    const where = `data/quiz/${file} ${item.id}`;
    if (!ids.has(item.id)) throw new Error(`${where}: no event with this id`);
    if (bank[item.id]) throw new Error(`${where}: question written twice`);
    for (const k of ['q', 'a', 'why', 'qHi', 'aHi', 'whyHi']) {
      if (typeof item[k] !== 'string' || item[k].trim() === '') throw new Error(`${where}: ${k} is missing`);
    }
    for (const [a, w] of [['a', 'w'], ['aHi', 'wHi']]) {
      const options = [item[a], ...(item[w] ?? [])];
      if (!Array.isArray(item[w]) || item[w].length !== 2 || new Set(options).size !== 3) {
        throw new Error(`${where}: ${w} must hold two different wrong answers`);
      }
    }
    const { id, ...question } = item;
    bank[id] = question;
  }
}
const quizPath = path.join(root, 'public', 'data', 'quiz.json');
fs.writeFileSync(quizPath, JSON.stringify(bank) + '\n');
const covered = Object.keys(bank).length;
console.log(`Wrote quiz bank -> public/data/quiz.json (${covered} of ${events.length} events have a question)`);
