import fs from 'node:fs';
import path from 'node:path';
import initSqlJs, { type Database, type SqlValue } from 'sql.js';
import {
  CATEGORIES,
  REGIONS,
  type Category,
  type HistoricalEvent,
  type Region,
} from '@/types/event';

/**
 * SQLite database file, created by `npm run db:seed`. Server-side only.
 * sql.js is SQLite compiled to WebAssembly: no native compilation is needed,
 * so installation works on any OS and on serverless hosting.
 */
const DB_PATH = path.join(process.cwd(), 'db', 'geotimeline.db');
const WASM_DIR = path.join(process.cwd(), 'node_modules', 'sql.js', 'dist');

let databasePromise: Promise<Database> | null = null;

/** Loads the database file once and keeps it in memory (read-only use). */
function getDatabase(): Promise<Database> {
  if (!databasePromise) {
    databasePromise = (async () => {
      const SQL = await initSqlJs({ locateFile: (file: string) => path.join(WASM_DIR, file) });
      return new SQL.Database(fs.readFileSync(DB_PATH));
    })().catch((error: unknown) => {
      databasePromise = null; // allow a retry on the next request
      throw error;
    });
  }
  return databasePromise;
}

interface EventRow {
  id: string;
  title: string;
  year: number;
  date_string: string;
  lat: number;
  lng: number;
  country: string;
  region: Region;
  category: Category;
  is_major: number;
  india_related: number;
  short_summary: string;
  kid_story: string;
  title_hi: string;
  kid_story_hi: string;
  full_description: string;
  wikipedia_title: string;
}

export interface EventFilters {
  /** Only events from this year onwards */
  minYear?: number;
  /** Only events up to and including this year */
  maxYear?: number;
  region?: Region;
  category?: Category;
  /** Only India-related events */
  indiaOnly?: boolean;
  /** Only big (major) or only smaller (minor) events */
  importance?: 'major' | 'minor';
  /** Case-insensitive text match on title, country and summary */
  search?: string;
}

const toEvent = (row: EventRow): HistoricalEvent => ({
  id: row.id,
  title: row.title,
  year: row.year,
  dateString: row.date_string,
  lat: row.lat,
  lng: row.lng,
  country: row.country,
  region: row.region,
  category: row.category,
  isMajor: row.is_major === 1,
  indiaRelated: row.india_related === 1,
  shortSummary: row.short_summary,
  kidStory: row.kid_story,
  titleHi: row.title_hi,
  kidStoryHi: row.kid_story_hi,
  fullDescription: row.full_description,
  wikipediaTitle: row.wikipedia_title,
});

/** Runs a parameterized query (no string concatenation of user input). */
export async function queryEvents(filters: EventFilters = {}): Promise<HistoricalEvent[]> {
  const where: string[] = [];
  const params: SqlValue[] = [];

  if (filters.minYear !== undefined) {
    where.push('year >= ?');
    params.push(filters.minYear);
  }
  if (filters.maxYear !== undefined) {
    where.push('year <= ?');
    params.push(filters.maxYear);
  }
  if (filters.region && (REGIONS as readonly string[]).includes(filters.region)) {
    where.push('region = ?');
    params.push(filters.region);
  }
  if (filters.category && (CATEGORIES as readonly string[]).includes(filters.category)) {
    where.push('category = ?');
    params.push(filters.category);
  }
  if (filters.importance) {
    where.push('is_major = ?');
    params.push(filters.importance === 'major' ? 1 : 0);
  }
  if (filters.indiaOnly) {
    where.push('india_related = 1');
  }
  if (filters.search && filters.search.trim() !== '') {
    const needle = filters.search.trim().toLowerCase();
    where.push(
      '(instr(lower(title), ?) > 0 OR instr(lower(country), ?) > 0 OR instr(lower(short_summary), ?) > 0)'
    );
    params.push(needle, needle, needle);
  }

  const sql =
    'SELECT * FROM events' +
    (where.length > 0 ? ` WHERE ${where.join(' AND ')}` : '') +
    ' ORDER BY year ASC, id ASC';

  const db = await getDatabase();
  const statement = db.prepare(sql);
  try {
    statement.bind(params);
    const events: HistoricalEvent[] = [];
    while (statement.step()) {
      events.push(toEvent(statement.getAsObject() as unknown as EventRow));
    }
    return events;
  } finally {
    statement.free();
  }
}
