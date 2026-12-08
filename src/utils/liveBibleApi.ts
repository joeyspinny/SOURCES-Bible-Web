import { getBookApiMeta } from '../data/translationCatalog';

const HELLOAO_API_BASE = 'https://bible.helloao.org/api';
const NET_API_BASE = 'https://labs.bible.org/api/';

export type HelloAoContentItem =
  | { type: 'heading'; text?: string }
  | { type: 'line_break' }
  | { type: 'hebrew_subtitle'; text?: string }
  | { type: 'verse'; number?: number; text?: string };

interface HelloAoSimpleChapterResponse {
  translation?: {
    id?: string;
    name?: string;
    shortName?: string;
  };
  book?: {
    id?: string;
    name?: string;
  };
  chapter?: {
    number?: number;
    content?: HelloAoContentItem[];
  };
  numberOfVerses?: number;
}

interface NetApiVerseItem {
  bookname?: string;
  chapter?: string | number;
  verse?: string | number;
  text?: string;
}

export interface LiveChapterResult {
  verses: Record<string, string>;
  subtitle: string | null;
}

// Ephemeral session-only memory caches — ZERO localStorage / persistent scripture caching.
const liveChapterCache = new Map<string, LiveChapterResult>();
const liveChapterInFlight = new Map<string, Promise<LiveChapterResult>>();

export function getCachedLiveChapter(
  providerKey: string,
  bookId: string,
  chapter: number,
): LiveChapterResult | null {
  return liveChapterCache.get(`${providerKey}:${bookId}:${Math.floor(chapter)}`) ?? null;
}

export function clearLiveChapterSessionCache(): void {
  liveChapterCache.clear();
}

function normalizeVerseText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

function parseHelloAoSimpleChapter(data: HelloAoSimpleChapterResponse): LiveChapterResult {
  const verses: Record<string, string> = {};
  const subtitles: string[] = [];
  const items = Array.isArray(data.chapter?.content) ? data.chapter!.content! : [];

  for (const item of items) {
    if (!item || typeof item !== 'object') continue;
    if (item.type === 'hebrew_subtitle') {
      const sub = typeof item.text === 'string' ? normalizeVerseText(item.text) : '';
      if (sub) subtitles.push(sub);
      continue;
    }
    if (item.type === 'heading' || item.type === 'line_break') {
      continue;
    }
    if (item.type === 'verse') {
      const vNum = typeof item.number === 'number' ? Math.floor(item.number) : Number(item.number);
      const rawText = typeof item.text === 'string' ? item.text : '';
      if (!Number.isFinite(vNum) || vNum <= 0) continue;
      const cleaned = normalizeVerseText(rawText);
      if (cleaned) {
        const key = String(vNum);
        verses[key] = verses[key] ? `${verses[key]} ${cleaned}` : cleaned;
      }
    }
  }

  return {
    verses,
    subtitle: subtitles.length > 0 ? subtitles.join(' ') : null,
  };
}

export async function fetchHelloAoChapter(
  upstreamTranslationId: string,
  bookId: string,
  chapter: number,
): Promise<LiveChapterResult> {
  const meta = getBookApiMeta(bookId);
  if (!meta) {
    throw new Error(`Unknown book ID "${bookId}" for HelloAO API.`);
  }
  const safeChapter = Math.max(1, Math.floor(chapter));
  const cacheKey = `helloao:${upstreamTranslationId}:${bookId}:${safeChapter}`;

  const cached = liveChapterCache.get(cacheKey);
  if (cached) return cached;

  const existing = liveChapterInFlight.get(cacheKey);
  if (existing) return existing;

  const url = `${HELLOAO_API_BASE}/${encodeURIComponent(upstreamTranslationId)}/${encodeURIComponent(meta.usfm)}/${safeChapter}.simple.json`;

  const promise = (async () => {
    let res: Response;
    try {
      res = await fetch(url);
    } catch {
      throw new Error(`Network error while reaching HelloAO API for ${bookId} ${safeChapter}.`);
    }

    if (!res.ok) {
      throw new Error(`HelloAO API returned HTTP ${res.status} for ${upstreamTranslationId} ${meta.usfm} ${safeChapter}.`);
    }

    const contentType = res.headers.get('content-type')?.toLowerCase() ?? '';
    const rawText = await res.text();
    const trimmed = rawText.trim();

    // Guard against HelloAO's VuePress SPA HTML 200 fallback on non-existent books/chapters.
    if (
      trimmed.startsWith('<!doctype') ||
      trimmed.startsWith('<!DOCTYPE') ||
      trimmed.startsWith('<html') ||
      (contentType && !contentType.includes('json') && trimmed.startsWith('<'))
    ) {
      throw new Error(
        `Chapter not available in ${upstreamTranslationId} (${meta.usfm} ${safeChapter}).`,
      );
    }

    let parsedJson: HelloAoSimpleChapterResponse;
    try {
      parsedJson = JSON.parse(trimmed) as HelloAoSimpleChapterResponse;
    } catch {
      throw new Error(`Invalid JSON returned by HelloAO for ${meta.usfm} ${safeChapter}.`);
    }

    const result = parseHelloAoSimpleChapter(parsedJson);
    if (Object.keys(result.verses).length === 0) {
      throw new Error(`No verses found in ${upstreamTranslationId} for ${meta.usfm} ${safeChapter}.`);
    }

    liveChapterCache.set(cacheKey, result);
    return result;
  })().finally(() => {
    liveChapterInFlight.delete(cacheKey);
  });

  liveChapterInFlight.set(cacheKey, promise);
  return promise;
}

export async function fetchNetBibleChapter(
  bookId: string,
  chapter: number,
): Promise<LiveChapterResult> {
  const meta = getBookApiMeta(bookId);
  if (!meta) {
    throw new Error(`Unknown book ID "${bookId}" for NET Bible API.`);
  }
  const safeChapter = Math.max(1, Math.floor(chapter));
  const cacheKey = `net:${bookId}:${safeChapter}`;

  const cached = liveChapterCache.get(cacheKey);
  if (cached) return cached;

  const existing = liveChapterInFlight.get(cacheKey);
  if (existing) return existing;

  const passageParam = `${meta.netName} ${safeChapter}`.replace(/\s+/g, '+');
  const url = `${NET_API_BASE}?passage=${encodeURIComponent(meta.netName + ' ' + safeChapter).replace(/%20/g, '+')}&type=json&formatting=plain`;
  void passageParam;

  const promise = (async () => {
    let res: Response;
    try {
      res = await fetch(url);
    } catch {
      throw new Error(`Network error while reaching NET Bible API for ${meta.netName} ${safeChapter}.`);
    }

    if (!res.ok) {
      throw new Error(`NET Bible API returned HTTP ${res.status} for ${meta.netName} ${safeChapter}.`);
    }

    // labs.bible.org sends content-type: application/x-javascript — parse via res.text() + JSON.parse().
    const rawText = await res.text();
    const trimmed = rawText.trim();
    if (!trimmed || trimmed.startsWith('<')) {
      throw new Error(`Unexpected response from NET Bible API for ${meta.netName} ${safeChapter}.`);
    }

    let items: NetApiVerseItem[];
    try {
      items = JSON.parse(trimmed) as NetApiVerseItem[];
    } catch {
      throw new Error(`Invalid JSON from NET Bible API for ${meta.netName} ${safeChapter}.`);
    }

    if (!Array.isArray(items) || items.length === 0) {
      throw new Error(`No verses returned by NET Bible API for ${meta.netName} ${safeChapter}.`);
    }

    const verses: Record<string, string> = {};
    for (const item of items) {
      const vNum = Number(item.verse);
      const text = typeof item.text === 'string' ? item.text.trim() : '';
      if (Number.isFinite(vNum) && vNum > 0 && text) {
        const key = String(Math.floor(vNum));
        verses[key] = verses[key] ? `${verses[key]} ${text}` : text;
      }
    }

    if (Object.keys(verses).length === 0) {
      throw new Error(`Unable to parse NET Bible verses for ${meta.netName} ${safeChapter}.`);
    }

    const result: LiveChapterResult = { verses, subtitle: null };
    liveChapterCache.set(cacheKey, result);
    return result;
  })().finally(() => {
    liveChapterInFlight.delete(cacheKey);
  });

  liveChapterInFlight.set(cacheKey, promise);
  return promise;
}
