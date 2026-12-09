import { getBookApiMeta } from '../data/translationCatalog';

const HELLOAO_COMMENTARY_API_BASE = 'https://bible.helloao.org/api/c';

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
  },
];

interface HelloAoCommentaryVerseItem {
  type?: string;
  number?: number;
  content?: Array<string | { text?: string; noteId?: number }>;
}

interface HelloAoCommentaryChapterResponse {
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

interface ParsedChapterCommentary {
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
}

// Ephemeral session-only memory cache.
const commentaryChapterCache = new Map<string, ParsedChapterCommentary | null>();
const commentaryChapterInFlight = new Map<string, Promise<ParsedChapterCommentary | null>>();
const commentaryBooksCache = new Map<string, Map<string, { first: number; last: number }>>();
const commentaryBooksInFlight = new Map<string, Promise<Map<string, { first: number; last: number }>>>();

const GOSPEL_USFM_IDS = new Set(['MAT', 'MRK', 'LUK', 'JHN']);

async function getCommentaryBookCoverage(
  sourceId: string,
): Promise<Map<string, { first: number; last: number }>> {
  const cached = commentaryBooksCache.get(sourceId);
  if (cached) return cached;

  const inflight = commentaryBooksInFlight.get(sourceId);
  if (inflight) return inflight;

  const promise = (async () => {
    const map = new Map<string, { first: number; last: number }>();
    try {
      const res = await fetch(`${HELLOAO_COMMENTARY_API_BASE}/${encodeURIComponent(sourceId)}/books.json`);
      if (res.ok) {
        const data = (await res.json()) as {
          books?: Array<{
            id?: string;
            firstChapterNumber?: number;
            lastChapterNumber?: number;
          }>;
        };
        if (Array.isArray(data.books)) {
          for (const b of data.books) {
            if (b.id) {
              map.set(b.id, {
                first: typeof b.firstChapterNumber === 'number' ? b.firstChapterNumber : 1,
                last: typeof b.lastChapterNumber === 'number' ? b.lastChapterNumber : 999,
              });
            }
          }
        }
      }
    } catch {
      // Leave empty on network failure; caller will treat as unknown if needed
    }
    commentaryBooksCache.set(sourceId, map);
    return map;
  })().finally(() => {
    commentaryBooksInFlight.delete(sourceId);
  });

  commentaryBooksInFlight.set(sourceId, promise);
  return promise;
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
  return parts
    .join('\n')
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function inferRangeEndFromHeader(text: string, fallbackEnd: number): number {
  // e.g. "Psalm 22:12-16" or "(Heb.: 22:4-6)"
  const head = text.slice(0, 80);
  const m = head.match(/\b\d{1,3}:(\d{1,3})\s*[-–]\s*(\d{1,3})\b/);
  if (m) {
    const end = Number.parseInt(m[2], 10);
    if (Number.isFinite(end) && end >= fallbackEnd) return end;
    if (Number.isFinite(end)) return end;
  }
  return fallbackEnd;
}

function parseHelloAoCommentaryChapter(
  data: HelloAoCommentaryChapterResponse,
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

  const entries = rawEntries.map((entry, idx) => {
    const nextNum = idx + 1 < rawEntries.length ? rawEntries[idx + 1].number : entry.number;
    const defaultEnd = nextNum > entry.number + 1 ? nextNum - 1 : entry.number;
    const endVerse = Math.max(entry.number, inferRangeEndFromHeader(entry.text, defaultEnd));
    return {
      startVerse: entry.number,
      endVerse,
      text: entry.text,
    };
  });

  const introduction =
    typeof data.chapter?.introduction === 'string' && data.chapter.introduction.trim()
      ? data.chapter.introduction.trim()
      : null;

  return { introduction, entries };
}

async function fetchCommentaryChapter(
  source: HelloAoCommentarySourceMeta,
  bookId: string,
  chapter: number,
): Promise<ParsedChapterCommentary | null> {
  const meta = getBookApiMeta(bookId);
  if (!meta) return null;
  if (source.otOnly && meta.testament !== 'OT') {
    return null;
  }
  if (source.ntOnly && meta.testament !== 'NT') {
    return null;
  }
  if (source.gospelsOnly && !GOSPEL_USFM_IDS.has(meta.usfm)) {
    return null;
  }

  const safeChapter = Math.max(1, Math.floor(chapter));
  const key = `${source.id}:${meta.usfm}:${safeChapter}`;

  if (commentaryChapterCache.has(key)) {
    return commentaryChapterCache.get(key) ?? null;
  }

  const existing = commentaryChapterInFlight.get(key);
  if (existing) return existing;

  const url = `${HELLOAO_COMMENTARY_API_BASE}/${encodeURIComponent(source.id)}/${encodeURIComponent(meta.usfm)}/${safeChapter}.json`;

  const promise = (async (): Promise<ParsedChapterCommentary | null> => {
    const coverage = await getCommentaryBookCoverage(source.id);
    if (coverage.size > 0) {
      const bookRange = coverage.get(meta.usfm);
      if (!bookRange || safeChapter < bookRange.first || safeChapter > bookRange.last) {
        commentaryChapterCache.set(key, null);
        return null;
      }
    }

    let res: Response;
    try {
      res = await fetch(url);
    } catch {
      return null;
    }

    if (!res.ok) {
      commentaryChapterCache.set(key, null);
      return null;
    }

    const contentType = res.headers.get('content-type')?.toLowerCase() ?? '';
    const rawText = await res.text();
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
      return null;
    }

    let parsed: HelloAoCommentaryChapterResponse;
    try {
      parsed = JSON.parse(trimmed) as HelloAoCommentaryChapterResponse;
    } catch {
      return null;
    }

    const result = parseHelloAoCommentaryChapter(parsed);
    commentaryChapterCache.set(key, result);
    return result;
  })().finally(() => {
    commentaryChapterInFlight.delete(key);
  });

  commentaryChapterInFlight.set(key, promise);
  return promise;
}

function pickVerseCommentary(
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

  // Some commentaries (Matthew Henry, John Calvin, Keil & Delitzsch) group verses into pericope sections.
  let bestPreceding: ParsedChapterCommentary['entries'][number] | null = null;
  for (const entry of parsed.entries) {
    if (entry.startVerse <= targetVerse) {
      bestPreceding = entry;
    } else {
      break;
    }
  }

  if (!bestPreceding) return null;

  // Only treat as covering targetVerse if targetVerse is within its inferred range or there is no later entry before targetVerse
  const label =
    bestPreceding.endVerse > bestPreceding.startVerse
      ? `vv. ${bestPreceding.startVerse}–${bestPreceding.endVerse}`
      : `from v. ${bestPreceding.startVerse}`;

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
): Promise<LiveVerseCommentariesResult> {
  const meta = getBookApiMeta(bookId);
  const safeChapter = Math.max(1, Math.floor(chapter));
  const safeVerse = Math.max(1, Math.floor(verse));

  if (!meta) {
    return {
      bookId,
      chapter: safeChapter,
      verse: safeVerse,
      entries: [],
      unavailableCount: HELLOAO_COMMENTARY_SOURCES.length,
    };
  }

  const applicableSources = HELLOAO_COMMENTARY_SOURCES.filter(
    (s) =>
      !(s.otOnly && meta.testament !== 'OT') &&
      !(s.ntOnly && meta.testament !== 'NT') &&
      !(s.gospelsOnly && !GOSPEL_USFM_IDS.has(meta.usfm)),
  );

  const settled = await Promise.all(
    applicableSources.map(async (source) => {
      const parsed = await fetchCommentaryChapter(source, bookId, safeChapter);
      if (!parsed) return null;
      const match = pickVerseCommentary(parsed, safeVerse);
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
  };
}
