import { getBookApiMeta } from '../data/translationCatalog';
import { assetUrl } from './assetUrl';

const HELLOAO_COMMENTARY_API_BASE = 'https://bible.helloao.org/api/c';
const FETCH_TIMEOUT_MS = 12000;

export type CommentaryEra = 'Medieval' | 'Reformation' | 'Puritan / Revival';

export interface HelloAoCommentarySourceMeta {
  id:
    | 'matthew-henry'
    | 'john-calvin'
    | 'jamieson-fausset-brown'
    | 'adam-clarke'
    | 'john-gill'
    | 'keil-delitzsch'
    | 'catena'
    | 'luther'
    | 'geneva'
    | 'barnes';
  author: string;
  monogram: string;
  title: string;
  dates: string;
  era: CommentaryEra;
  traditionTag: string;
  license: string;
  sourceUrl: string;
  otOnly?: boolean;
  ntOnly?: boolean;
  gospelsOnly?: boolean;
  pericopeGrouped?: boolean;
}

export const HELLOAO_COMMENTARY_SOURCES: HelloAoCommentarySourceMeta[] = [
  {
    id: 'catena',
    author: 'Thomas Aquinas (Catena Aurea)',
    monogram: 'TA',
    title: 'Catena Aurea — Patristic Golden Chain on the Gospels (1263)',
    dates: '1225–1274',
    era: 'Medieval',
    traditionTag: 'Medieval / Patristic Synthesis',
    license: 'Public Domain',
    sourceUrl: 'https://www.ccel.org/ccel/aquinas/catena1.html',
    gospelsOnly: true,
    pericopeGrouped: true,
  },
  {
    id: 'luther',
    author: 'Martin Luther',
    monogram: 'ML',
    title: "Luther's Commentary on Selected Passages (1519–1546)",
    dates: '1483–1546',
    era: 'Reformation',
    traditionTag: 'Reformation · Wittenberg',
    license: 'Public Domain',
    sourceUrl: 'https://www.ccel.org/ccel/luther',
    pericopeGrouped: true,
  },
  {
    id: 'john-calvin',
    author: 'John Calvin',
    monogram: 'JC',
    title: "John Calvin's Commentaries (1540–1565; CTS 1844)",
    dates: '1509–1564',
    era: 'Reformation',
    traditionTag: 'Reformed',
    license: 'Public Domain (PDM 1.0)',
    sourceUrl: 'https://www.ccel.org/ccel/calvin/commentaries.html',
    pericopeGrouped: true,
  },
  {
    id: 'geneva',
    author: 'Geneva Bible Notes (1599)',
    monogram: 'GB',
    title: 'Geneva Bible Margin & Translation Notes (1560–1599)',
    dates: '1560–1599',
    era: 'Reformation',
    traditionTag: 'English Reformation',
    license: 'Public Domain',
    sourceUrl: 'https://www.crosswire.org/sword/modules/ModInfo.jsp?modName=Geneva',
    pericopeGrouped: false,
  },
  {
    id: 'matthew-henry',
    author: 'Matthew Henry',
    monogram: 'MH',
    title: 'Complete Commentary on the Whole Bible (1706)',
    dates: '1662–1714',
    era: 'Puritan / Revival',
    traditionTag: 'English Puritan',
    license: 'Public Domain (CC0 / PDM)',
    sourceUrl: 'https://en.wikipedia.org/wiki/Matthew_Henry',
    pericopeGrouped: true,
  },
  {
    id: 'john-gill',
    author: 'John Gill',
    monogram: 'JG',
    title: 'Exposition of the Entire Bible (1746–1766)',
    dates: '1697–1771',
    era: 'Puritan / Revival',
    traditionTag: 'Particular Baptist / Hebraist',
    license: 'Public Domain (PDM 1.0)',
    sourceUrl: 'https://en.wikipedia.org/wiki/John_Gill_(theologian)',
    pericopeGrouped: false,
  },
  {
    id: 'adam-clarke',
    author: 'Adam Clarke',
    monogram: 'AC',
    title: "Clarke's Commentary & Critical Notes (1810–1826)",
    dates: '1762–1832',
    era: 'Puritan / Revival',
    traditionTag: 'Wesleyan / Methodist',
    license: 'Public Domain',
    sourceUrl: 'https://www.crosswire.org/sword/modules/ModInfo.jsp?modName=Clarke',
    pericopeGrouped: false,
  },
  {
    id: 'barnes',
    author: 'Albert Barnes',
    monogram: 'AB',
    title: "Barnes' Notes on the New Testament (1832–1851)",
    dates: '1798–1870',
    era: 'Puritan / Revival',
    traditionTag: '19th-c. Presbyterian Exegete',
    license: 'Public Domain',
    sourceUrl: 'https://www.crosswire.org/sword/modules/ModInfo.jsp?modName=Barnes',
    ntOnly: true,
    pericopeGrouped: false,
  },
  {
    id: 'jamieson-fausset-brown',
    author: 'Jamieson, Fausset & Brown',
    monogram: 'JFB',
    title: 'Commentary Critical and Explanatory on the Whole Bible (1871)',
    dates: '1871',
    era: 'Puritan / Revival',
    traditionTag: '19th-c. Evangelical Critical',
    license: 'Public Domain (PDM 1.0)',
    sourceUrl: 'https://en.wikipedia.org/wiki/Jamieson-Fausset-Brown_Bible_Commentary',
    pericopeGrouped: false,
  },
  {
    id: 'keil-delitzsch',
    author: 'Keil & Delitzsch',
    monogram: 'KD',
    title: 'Biblical Commentary on the Old Testament (1861–1875)',
    dates: '1861–1875',
    era: 'Puritan / Revival',
    traditionTag: '19th-c. Hebraic Exegesis',
    license: 'Public Domain (PDM 1.0)',
    sourceUrl: 'https://worthy.bible/commentaries/keil-delitzsch-commentary',
    otOnly: true,
    pericopeGrouped: true,
  },
];

export interface HelloAoCommentaryVerseItem {
  type?: string;
  number?: number;
  content?: Array<string | { text?: string; noteId?: number }>;
}

export interface HelloAoCommentaryChapterResponse {
  commentary?: {
    id?: string;
    name?: string;
    englishName?: string;
  };
  book?: {
    id?: string;
    name?: string;
  };
  chapter?: {
    number?: number;
    introduction?: string;
    content?: HelloAoCommentaryVerseItem[];
  };
}

export interface ParsedChapterCommentary {
  introduction: string | null;
  entries: Array<{
    startVerse: number;
    endVerse: number;
    text: string;
  }>;
}

export interface LiveCommentaryEntry {
  source: HelloAoCommentarySourceMeta;
  verseRangeLabel: string;
  isExactVerse: boolean;
  text: string;
}

export interface LiveVerseCommentariesResult {
  bookId: string;
  chapter: number;
  verse: number;
  entries: LiveCommentaryEntry[];
  unavailableCount: number;
  failedCount: number;
}

type ChapterRange = [number, number];
type SourceCoverageMap = Map<string, ChapterRange[]>;
type ChapterFetchOutcome =
  | { status: 'ok'; data: ParsedChapterCommentary }
  | { status: 'absent' }
  | { status: 'error' };

// Ephemeral session-only memory cache (never caches transient network/429/5xx failures).
const commentaryChapterCache = new Map<string, ParsedChapterCommentary | null>();
const commentaryChapterInFlight = new Map<string, Promise<ChapterFetchOutcome>>();
const commentaryBooksCache = new Map<string, SourceCoverageMap>();
const commentaryBooksInFlight = new Map<string, Promise<SourceCoverageMap | null>>();
let coverageManifestLoaded = false;
let coverageManifestUnavailable = false;
let coverageManifestInFlight: Promise<boolean> | null = null;

const GOSPEL_USFM_IDS = new Set(['MAT', 'MRK', 'LUK', 'JHN']);

async function fetchWithTimeout(url: string, timeoutMs = FETCH_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function ensureCoverageManifestLoaded(forceRetry = false): Promise<boolean> {
  if (coverageManifestLoaded) return true;
  if (coverageManifestUnavailable && !forceRetry) return false;
  if (coverageManifestInFlight) return coverageManifestInFlight;

  const promise = (async () => {
    try {
      const manifestUrl = assetUrl('commentary-coverage.json');
      if (!manifestUrl) {
        coverageManifestUnavailable = true;
        return false;
      }
      const res = await fetchWithTimeout(manifestUrl);
      if (res.status === 404) {
        coverageManifestUnavailable = true;
        return false;
      }
      if (!res.ok) {
        return false;
      }
      const raw = (await res.text()).trim();
      if (!raw || raw.startsWith('<!') || raw.startsWith('<html')) {
        coverageManifestUnavailable = true;
        return false;
      }
      const data = JSON.parse(raw) as {
        sources?: Record<string, Record<string, ChapterRange[]>>;
      };
      if (!data || typeof data.sources !== 'object' || !data.sources) {
        coverageManifestUnavailable = true;
        return false;
      }
      for (const [sourceId, booksObj] of Object.entries(data.sources)) {
        const map: SourceCoverageMap = new Map();
        if (booksObj && typeof booksObj === 'object') {
          for (const [bookUsfm, ranges] of Object.entries(booksObj)) {
            if (Array.isArray(ranges) && ranges.length > 0) {
              map.set(bookUsfm, ranges);
            }
          }
        }
        commentaryBooksCache.set(sourceId, map);
      }
      coverageManifestLoaded = true;
      coverageManifestUnavailable = false;
      return true;
    } catch {
      return false;
    }
  })().finally(() => {
    coverageManifestInFlight = null;
  });

  coverageManifestInFlight = promise;
  return promise;
}

async function getCommentaryBookCoverage(
  sourceId: string,
  forceRetry = false,
): Promise<SourceCoverageMap | null> {
  await ensureCoverageManifestLoaded(forceRetry);

  const cached = commentaryBooksCache.get(sourceId);
  if (cached) return cached;

  const inflight = commentaryBooksInFlight.get(sourceId);
  if (inflight) return inflight;

  const promise = (async (): Promise<SourceCoverageMap | null> => {
    try {
      const res = await fetchWithTimeout(
        `${HELLOAO_COMMENTARY_API_BASE}/${encodeURIComponent(sourceId)}/books.json`,
      );
      if (!res.ok) {
        return null;
      }
      const raw = (await res.text()).trim();
      if (!raw || raw.startsWith('<!') || raw.startsWith('<html')) {
        return null;
      }
      const data = JSON.parse(raw) as {
        books?: Array<{
          id?: string;
          numberOfChapters?: number;
          firstChapterNumber?: number | null;
          lastChapterNumber?: number | null;
        }>;
      };
      if (!Array.isArray(data.books)) {
        return null;
      }
      const map: SourceCoverageMap = new Map();
      for (const b of data.books) {
        if (
          b.id &&
          typeof b.firstChapterNumber === 'number' &&
          typeof b.lastChapterNumber === 'number' &&
          (typeof b.numberOfChapters !== 'number' || b.numberOfChapters > 0)
        ) {
          map.set(b.id, [[b.firstChapterNumber, b.lastChapterNumber]]);
        }
      }
      commentaryBooksCache.set(sourceId, map);
      return map;
    } catch {
      return null;
    }
  })().finally(() => {
    commentaryBooksInFlight.delete(sourceId);
  });

  commentaryBooksInFlight.set(sourceId, promise);
  return promise;
}

function isChapterCovered(
  coverage: SourceCoverageMap,
  usfm: string,
  chapter: number,
): boolean {
  const ranges = coverage.get(usfm);
  if (!ranges) return false;
  return ranges.some(([start, end]) => chapter >= start && chapter <= end);
}

function sanitizeCommentaryProse(text: string): string {
  return text
    .replace(/\[\[[\s\S]*?\]\]/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/ +\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function flattenContentItems(
  content: Array<string | { text?: string; noteId?: number }> | undefined,
): string {
  if (!Array.isArray(content)) return '';
  const parts: string[] = [];
  for (const item of content) {
    if (typeof item === 'string') {
      parts.push(item);
    } else if (item && typeof item === 'object' && typeof item.text === 'string') {
      parts.push(item.text);
    }
  }
  return sanitizeCommentaryProse(parts.join('\n'));
}

function inferRangeEndFromHeader(
  text: string,
  entryNumber: number,
  fallbackEnd: number,
): number {
  const head = text.slice(0, 80);

  // e.g. "Psalm 22:12-16" or "22:12-16" where header start matches entryNumber
  const colonMatch = head.match(/\b\d{1,3}:(\d{1,3})\s*[-–]\s*(\d{1,3})\b/);
  if (colonMatch) {
    const start = Number.parseInt(colonMatch[1], 10);
    const end = Number.parseInt(colonMatch[2], 10);
    if (
      Number.isFinite(start) &&
      Number.isFinite(end) &&
      start === entryNumber &&
      end >= entryNumber
    ) {
      return Math.max(fallbackEnd, end);
    }
  }

  // e.g. "V.24-27." or "vv. 12-16" at the start of the entry
  const verseHeaderMatch = head
    .trimStart()
    .match(/^(?:vv?\.?)\s*(\d{1,3})\s*[-–]\s*(\d{1,3})\b/i);
  if (verseHeaderMatch) {
    const start = Number.parseInt(verseHeaderMatch[1], 10);
    const end = Number.parseInt(verseHeaderMatch[2], 10);
    if (
      Number.isFinite(start) &&
      Number.isFinite(end) &&
      start === entryNumber &&
      end >= entryNumber
    ) {
      return Math.max(fallbackEnd, end);
    }
  }

  return fallbackEnd;
}

export function parseHelloAoCommentaryChapter(
  data: HelloAoCommentaryChapterResponse,
  sourceMeta?: Pick<HelloAoCommentarySourceMeta, 'pericopeGrouped'>,
): ParsedChapterCommentary {
  const rawItems = Array.isArray(data.chapter?.content) ? data.chapter!.content! : [];
  const rawEntries: Array<{ number: number; text: string }> = [];

  for (const item of rawItems) {
    if (!item || typeof item !== 'object') continue;
    if (item.type !== 'verse' && typeof item.number !== 'number') continue;
    const vNum = typeof item.number === 'number' ? Math.floor(item.number) : Number(item.number);
    if (!Number.isFinite(vNum) || vNum <= 0) continue;
    const text = flattenContentItems(item.content);
    if (!text) continue;
    rawEntries.push({ number: vNum, text });
  }

  rawEntries.sort((a, b) => a.number - b.number);

  const isPericopeGrouped = sourceMeta?.pericopeGrouped === true;
  const entries = rawEntries.map((entry, idx) => {
    const nextNum = idx + 1 < rawEntries.length ? rawEntries[idx + 1].number : entry.number;
    const defaultEnd =
      isPericopeGrouped && nextNum > entry.number + 1 ? nextNum - 1 : entry.number;
    const endVerse = Math.max(
      entry.number,
      inferRangeEndFromHeader(entry.text, entry.number, defaultEnd),
    );
    return {
      startVerse: entry.number,
      endVerse,
      text: entry.text,
    };
  });

  const rawIntro =
    typeof data.chapter?.introduction === 'string'
      ? sanitizeCommentaryProse(data.chapter.introduction)
      : '';
  const introduction = rawIntro || null;

  return { introduction, entries };
}

async function fetchCommentaryChapter(
  source: HelloAoCommentarySourceMeta,
  bookId: string,
  chapter: number,
  forceRetry = false,
): Promise<ChapterFetchOutcome> {
  const meta = getBookApiMeta(bookId);
  if (!meta) return { status: 'absent' };
  if (source.otOnly && meta.testament !== 'OT') {
    return { status: 'absent' };
  }
  if (source.ntOnly && meta.testament !== 'NT') {
    return { status: 'absent' };
  }
  if (source.gospelsOnly && !GOSPEL_USFM_IDS.has(meta.usfm)) {
    return { status: 'absent' };
  }

  const safeChapter = Math.max(1, Math.floor(chapter));
  const key = `${source.id}:${meta.usfm}:${safeChapter}`;

  if (commentaryChapterCache.has(key)) {
    const cached = commentaryChapterCache.get(key) ?? null;
    return cached ? { status: 'ok', data: cached } : { status: 'absent' };
  }

  const existing = commentaryChapterInFlight.get(key);
  if (existing) return existing;

  const url = `${HELLOAO_COMMENTARY_API_BASE}/${encodeURIComponent(source.id)}/${encodeURIComponent(meta.usfm)}/${safeChapter}.json`;

  const promise = (async (): Promise<ChapterFetchOutcome> => {
    const coverage = await getCommentaryBookCoverage(source.id, forceRetry);
    if (coverage && coverage.size > 0) {
      if (!isChapterCovered(coverage, meta.usfm, safeChapter)) {
        commentaryChapterCache.set(key, null);
        return { status: 'absent' };
      }
    }

    let res: Response;
    try {
      res = await fetchWithTimeout(url);
    } catch {
      return { status: 'error' };
    }

    if (res.status === 404) {
      commentaryChapterCache.set(key, null);
      return { status: 'absent' };
    }

    if (!res.ok) {
      return { status: 'error' };
    }

    const contentType = res.headers.get('content-type')?.toLowerCase() ?? '';
    let rawText: string;
    try {
      rawText = await res.text();
    } catch {
      return { status: 'error' };
    }
    const trimmed = rawText.trim();

    // Guard against HelloAO SPA HTML 200 fallback on uncovered books
    if (
      !trimmed ||
      trimmed.startsWith('<!doctype') ||
      trimmed.startsWith('<!DOCTYPE') ||
      trimmed.startsWith('<html') ||
      (contentType && !contentType.includes('json') && trimmed.startsWith('<'))
    ) {
      commentaryChapterCache.set(key, null);
      return { status: 'absent' };
    }

    let parsed: HelloAoCommentaryChapterResponse;
    try {
      parsed = JSON.parse(trimmed) as HelloAoCommentaryChapterResponse;
    } catch {
      return { status: 'error' };
    }

    const result = parseHelloAoCommentaryChapter(parsed, source);
    commentaryChapterCache.set(key, result);
    return { status: 'ok', data: result };
  })().finally(() => {
    commentaryChapterInFlight.delete(key);
  });

  commentaryChapterInFlight.set(key, promise);
  return promise;
}

export function pickVerseCommentary(
  parsed: ParsedChapterCommentary,
  targetVerse: number,
): { verseRangeLabel: string; isExactVerse: boolean; text: string } | null {
  if (parsed.entries.length === 0) return null;

  const exact = parsed.entries.find((e) => e.startVerse === targetVerse);
  if (exact) {
    const label =
      exact.endVerse > exact.startVerse
        ? `vv. ${exact.startVerse}–${exact.endVerse}`
        : `v. ${exact.startVerse}`;
    return {
      verseRangeLabel: label,
      isExactVerse: true,
      text: exact.text,
    };
  }

  // Some commentaries (Matthew Henry, John Calvin, Keil & Delitzsch, Catena Aurea, Luther) group verses into pericope sections.
  let bestPreceding: ParsedChapterCommentary['entries'][number] | null = null;
  for (const entry of parsed.entries) {
    if (entry.startVerse <= targetVerse) {
      bestPreceding = entry;
    } else {
      break;
    }
  }

  if (!bestPreceding) return null;

  // Enforce strict range coverage: never attribute an earlier verse's commentary to a later uncovered verse.
  if (targetVerse < bestPreceding.startVerse || targetVerse > bestPreceding.endVerse) {
    return null;
  }

  const label =
    bestPreceding.endVerse > bestPreceding.startVerse
      ? `vv. ${bestPreceding.startVerse}–${bestPreceding.endVerse}`
      : `v. ${bestPreceding.startVerse}`;

  return {
    verseRangeLabel: label,
    isExactVerse: false,
    text: bestPreceding.text,
  };
}

export async function fetchLiveCommentariesForVerse(
  bookId: string,
  chapter: number,
  verse: number,
  options?: { forceRetry?: boolean },
): Promise<LiveVerseCommentariesResult> {
  const meta = getBookApiMeta(bookId);
  const safeChapter = Math.max(1, Math.floor(chapter));
  const safeVerse = Math.max(1, Math.floor(verse));
  const forceRetry = options?.forceRetry === true;

  if (!meta) {
    return {
      bookId,
      chapter: safeChapter,
      verse: safeVerse,
      entries: [],
      unavailableCount: HELLOAO_COMMENTARY_SOURCES.length,
      failedCount: 0,
    };
  }

  const applicableSources = HELLOAO_COMMENTARY_SOURCES.filter(
    (s) =>
      !(s.otOnly && meta.testament !== 'OT') &&
      !(s.ntOnly && meta.testament !== 'NT') &&
      !(s.gospelsOnly && !GOSPEL_USFM_IDS.has(meta.usfm)),
  );

  let failedCount = 0;
  const settled = await Promise.all(
    applicableSources.map(async (source) => {
      const outcome = await fetchCommentaryChapter(source, bookId, safeChapter, forceRetry);
      if (outcome.status === 'error') {
        failedCount += 1;
        return null;
      }
      if (outcome.status !== 'ok') {
        return null;
      }
      const match = pickVerseCommentary(outcome.data, safeVerse);
      if (!match) return null;
      return {
        source,
        verseRangeLabel: match.verseRangeLabel,
        isExactVerse: match.isExactVerse,
        text: match.text,
      } satisfies LiveCommentaryEntry;
    }),
  );

  const entries = settled.filter((e): e is LiveCommentaryEntry => Boolean(e));
  return {
    bookId,
    chapter: safeChapter,
    verse: safeVerse,
    entries,
    unavailableCount: applicableSources.length - entries.length,
    failedCount,
  };
}
