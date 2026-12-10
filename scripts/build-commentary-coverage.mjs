#!/usr/bin/env node
/**
 * Offline build script to pre-compile exact chapter coverage for all 10 HelloAO
 * commentary sources into public/commentary-coverage.json.
 *
 * Eliminates runtime books.json requests and eliminates 404 chapter requests on
 * sparse commentaries (e.g., Luther, Keil & Delitzsch, Calvin, Geneva, JFB).
 *
 * Usage: node scripts/build-commentary-coverage.mjs
 */

import { writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUTPUT_PATH = resolve(__dirname, '../public/commentary-coverage.json');
const API_BASE = 'https://bible.helloao.org/api/c';

const COMMENTARY_SOURCE_IDS = [
  'catena',
  'luther',
  'john-calvin',
  'geneva',
  'matthew-henry',
  'john-gill',
  'adam-clarke',
  'barnes',
  'jamieson-fausset-brown',
  'keil-delitzsch',
];

async function fetchWithRetry(url, method = 'GET', retries = 3) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch(url, { method, signal: controller.signal });
      clearTimeout(timer);
      if (res.status === 429 || res.status >= 500) {
        if (attempt < retries) {
          await new Promise((r) => setTimeout(r, 300 * attempt));
          continue;
        }
      }
      return res;
    } catch (err) {
      clearTimeout(timer);
      if (attempt === retries) throw err;
      await new Promise((r) => setTimeout(r, 300 * attempt));
    }
  }
}

async function checkChapterExists(sourceId, bookId, chapter) {
  const url = `${API_BASE}/${encodeURIComponent(sourceId)}/${encodeURIComponent(bookId)}/${chapter}.json`;
  const res = await fetchWithRetry(url, 'GET');
  if (!res.ok) return false;
  const text = (await res.text()).trim();
  if (!text || text.startsWith('<!') || text.startsWith('<html')) {
    return false;
  }
  try {
    const parsed = JSON.parse(text);
    const items = parsed?.chapter?.content;
    const intro = parsed?.chapter?.introduction;
    return (Array.isArray(items) && items.length > 0) || (typeof intro === 'string' && intro.trim().length > 0);
  } catch {
    return false;
  }
}

async function mapConcurrent(items, concurrency, fn) {
  const results = new Array(items.length);
  let nextIdx = 0;
  async function worker() {
    while (nextIdx < items.length) {
      const idx = nextIdx++;
      results[idx] = await fn(items[idx], idx);
    }
  }
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

function toRanges(chapters) {
  if (chapters.length === 0) return [];
  const sorted = [...chapters].sort((a, b) => a - b);
  const ranges = [];
  let start = sorted[0];
  let end = sorted[0];
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === end + 1) {
      end = sorted[i];
    } else {
      ranges.push([start, end]);
      start = sorted[i];
      end = sorted[i];
    }
  }
  ranges.push([start, end]);
  return ranges;
}

async function buildCoverage() {
  const sources = {};

  for (const sourceId of COMMENTARY_SOURCE_IDS) {
    const booksRes = await fetchWithRetry(`${API_BASE}/${encodeURIComponent(sourceId)}/books.json`, 'GET');
    if (!booksRes.ok) {
      throw new Error(`Failed to fetch books.json for ${sourceId}: HTTP ${booksRes.status}`);
    }
    const data = await booksRes.json();
    const books = Array.isArray(data.books) ? data.books : [];
    const bookMap = {};

    for (const b of books) {
      if (!b.id) continue;
      if (
        typeof b.firstChapterNumber !== 'number' ||
        typeof b.lastChapterNumber !== 'number' ||
        (typeof b.numberOfChapters === 'number' && b.numberOfChapters <= 0)
      ) {
        continue;
      }

      const first = b.firstChapterNumber;
      const last = b.lastChapterNumber;
      const span = last - first + 1;

      if (b.numberOfChapters === span) {
        bookMap[b.id] = [[first, last]];
      } else {
        const candidates = [];
        for (let ch = first; ch <= last; ch++) {
          candidates.push(ch);
        }
        const existsFlags = await mapConcurrent(candidates, 12, (ch) =>
          checkChapterExists(sourceId, b.id, ch),
        );
        const available = candidates.filter((_, idx) => existsFlags[idx]);
        if (available.length > 0) {
          bookMap[b.id] = toRanges(available);
        }
        console.log(
          `[sparse] ${sourceId}/${b.id}: expected ${b.numberOfChapters}/${span}, found ${available.length} chapters -> ${JSON.stringify(bookMap[b.id] ?? [])}`,
        );
      }
    }

    sources[sourceId] = bookMap;
    console.log(`[source] ${sourceId}: ${Object.keys(bookMap).length} covered books`);
  }

  const manifest = {
    version: 1,
    generatedAt: new Date().toISOString(),
    sources,
  };

  writeFileSync(OUTPUT_PATH, `${JSON.stringify(manifest)}\n`, 'utf8');
  console.log(`Wrote ${OUTPUT_PATH} (${Buffer.byteLength(JSON.stringify(manifest))} bytes)`);
}

buildCoverage().catch((err) => {
  console.error(err);
  process.exit(1);
});
