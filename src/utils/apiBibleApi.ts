import {
  getBookApiMeta,
  ONE_CHAPTER_BOOK_IDS,
  type TranslationCatalogEntry,
} from '../data/translationCatalog';

export const API_BIBLE_KEY_STORAGE_KEY = 'sources_bible_apibible_api_key';
export const API_BIBLE_SELECTED_STORAGE_KEY = 'sources_bible_apibible_selected_v1';
export const API_BIBLE_CHANGED_EVENT = 'apibible-config-changed';

export const API_BIBLE_BASE_URL = 'https://api.scripture.api.bible/v1';
export const API_BIBLE_SIGNUP_URL = 'https://scripture.api.bible/';
export const API_BIBLE_FUMS_SCRIPT_URL = 'https://pkg.api.bible/fumsV3.min.js';
export const API_BIBLE_MAX_SELECTED = 3;
export const API_BIBLE_MAX_CACHED_VERSES = 450;

export interface ApiBibleSelectedEdition {
  id: string;
  name: string;
  abbreviation: string;
  copyright: string;
  language?: string;
}

export interface ApiBibleSummary {
  id: string;
  name: string;
  abbreviation: string;
  abbreviationLocal?: string;
  description?: string;
  copyright: string;
  language?: { id: string; name: string };
}

interface ApiBibleChapterPayload {
  data?: {
    id?: string;
    content?: string;
    copyright?: string;
    verseCount?: number;
  };
  meta?: {
    fums?: string;
    fumsId?: string;
    fumsJsInclude?: string;
    fumsJs?: string;
    fumsNoScript?: string;
    fumsToken?: string;
  };
}

interface ApiBibleCacheEntry {
  bibleId: string;
  bookId: string;
  chapter: number;
  verses: Record<string, string>;
  verseCount: number;
  copyright: string;
}

// Ephemeral in-memory LRU ONLY (strictly zero persistent scripture storage).
const apiBibleChapterLru = new Map<string, ApiBibleCacheEntry>();
const apiBibleInFlight = new Map<string, Promise<{ verses: Record<string, string>; copyright: string }>>();
let cachedVerseTotal = 0;
let fumsScriptInjected = false;

declare global {
  interface Window {
    _fums?: Array<unknown>;
    fums?: { track?: (token: string) => void };
  }
}

export function makeApiBibleTranslationId(bibleId: string): string {
  return `apibible:${bibleId}`;
}

export function extractApiBibleId(translationId: string): string | null {
  if (!translationId.startsWith('apibible:')) return null;
  const id = translationId.slice('apibible:'.length).trim();
  return id || null;
}

export function clearApiBibleSessionCache(): void {
  apiBibleChapterLru.clear();
  cachedVerseTotal = 0;
}

export function getStoredApiBibleKey(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(API_BIBLE_KEY_STORAGE_KEY);
    const trimmed = raw?.trim() ?? '';
    return trimmed.length > 0 ? trimmed : null;
  } catch {
    return null;
  }
}

export function getStoredApiBibleEditions(): ApiBibleSelectedEdition[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(API_BIBLE_SELECTED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is ApiBibleSelectedEdition =>
          Boolean(item && typeof item === 'object' && typeof (item as ApiBibleSelectedEdition).id === 'string'),
      )
      .slice(0, API_BIBLE_MAX_SELECTED);
  } catch {
    return [];
  }
}

function notifyApiBibleChanged(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(API_BIBLE_CHANGED_EVENT));
}

export function setStoredApiBibleConfig(
  key: string,
  editions: ApiBibleSelectedEdition[],
): void {
  const trimmed = key.trim();
  const capped = editions.slice(0, API_BIBLE_MAX_SELECTED);
  if (typeof window !== 'undefined') {
    try {
      if (trimmed) {
        window.localStorage.setItem(API_BIBLE_KEY_STORAGE_KEY, trimmed);
      } else {
        window.localStorage.removeItem(API_BIBLE_KEY_STORAGE_KEY);
      }
      window.localStorage.setItem(API_BIBLE_SELECTED_STORAGE_KEY, JSON.stringify(capped));
    } catch {
      // Ignore storage restrictions
    }
  }
  clearApiBibleSessionCache();
  notifyApiBibleChanged();
}

export function clearStoredApiBibleConfig(): void {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(API_BIBLE_KEY_STORAGE_KEY);
      window.localStorage.removeItem(API_BIBLE_SELECTED_STORAGE_KEY);
    } catch {
      // Ignore storage restrictions
    }
  }
  clearApiBibleSessionCache();
  notifyApiBibleChanged();
}

export function subscribeApiBibleChange(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handleCustom = () => listener();
  const handleStorage = (event: StorageEvent) => {
    if (
      event.key === null ||
      event.key === API_BIBLE_KEY_STORAGE_KEY ||
      event.key === API_BIBLE_SELECTED_STORAGE_KEY
    ) {
      clearApiBibleSessionCache();
      listener();
    }
  };
  window.addEventListener(API_BIBLE_CHANGED_EVENT, handleCustom);
  window.addEventListener('storage', handleStorage);
  return () => {
    window.removeEventListener(API_BIBLE_CHANGED_EVENT, handleCustom);
    window.removeEventListener('storage', handleStorage);
  };
}

export function getApiBibleCatalogEntries(): TranslationCatalogEntry[] {
  const key = getStoredApiBibleKey();
  if (!key) return [];
  return getStoredApiBibleEditions().map((ed) => ({
    id: makeApiBibleTranslationId(ed.id),
    name: `${ed.name} (${ed.abbreviation} · API.Bible BYOK)`,
    shortName: ed.abbreviation || ed.name.slice(0, 6).toUpperCase(),
    provider: 'api_bible_byok',
    upstreamId: ed.id,
    license: 'API.Bible Starter BYOK',
    description:
      'Fetched live from api.scripture.api.bible using your personal Starter key (ephemeral memory only, FUMS tracked).',
    fullText: true,
    category: 'BYOK (Personal Key)',
    attributionRequired: true,
    attributionText:
      ed.copyright || `${ed.name} via API.Bible (Starter BYOK). All rights reserved.`,
    licenseUrl: API_BIBLE_SIGNUP_URL,
    requiresByok: 'apibible',
  }));
}

function ensureFumsTracking(fumsToken?: string): void {
  if (typeof window === 'undefined' || !fumsToken) return;
  try {
    if (!fumsScriptInjected && typeof document !== 'undefined') {
      fumsScriptInjected = true;
      const existing = document.querySelector(`script[src="${API_BIBLE_FUMS_SCRIPT_URL}"]`);
      if (!existing) {
        const script = document.createElement('script');
        script.src = API_BIBLE_FUMS_SCRIPT_URL;
        script.async = true;
        document.head.appendChild(script);
      }
    }
    if (window.fums?.track) {
      window.fums.track(fumsToken);
    } else {
      window._fums = window._fums || [];
      window._fums.push(['trackView', fumsToken]);
    }
  } catch {
    // Non-fatal in restricted/headless contexts
  }
}

function canCacheApiBibleChapter(bookId: string, chapterVerseCount: number): boolean {
  const normBook = bookId.trim().toLowerCase();
  if (ONE_CHAPTER_BOOK_IDS.has(normBook)) return false;
  const meta = getBookApiMeta(normBook);
  if (!meta) return false;
  if (chapterVerseCount <= 0 || chapterVerseCount > API_BIBLE_MAX_CACHED_VERSES) return false;
  if (chapterVerseCount > Math.floor(meta.verses * 0.5)) return false;
  return true;
}

function getCachedApiBibleChapter(
  bibleId: string,
  bookId: string,
  chapter: number,
): { verses: Record<string, string>; copyright: string } | null {
  const key = `${bibleId}:${bookId}:${Math.floor(chapter)}`;
  const entry = apiBibleChapterLru.get(key);
  if (!entry) return null;
  apiBibleChapterLru.delete(key);
  apiBibleChapterLru.set(key, entry);
  return { verses: entry.verses, copyright: entry.copyright };
}

function setCachedApiBibleChapter(
  bibleId: string,
  bookId: string,
  chapter: number,
  verses: Record<string, string>,
  copyright: string,
): void {
  const verseCount = Object.keys(verses).length;
  if (!canCacheApiBibleChapter(bookId, verseCount)) return;
  const meta = getBookApiMeta(bookId);
  if (!meta) return;

  const maxChaptersForBook = Math.max(0, Math.floor(meta.chapters * 0.5));
  const maxVersesForBook = Math.floor(meta.verses * 0.5);
  if (maxChaptersForBook <= 0) return;

  const key = `${bibleId}:${bookId}:${Math.floor(chapter)}`;
  const existing = apiBibleChapterLru.get(key);
  if (existing) {
    cachedVerseTotal = Math.max(0, cachedVerseTotal - existing.verseCount);
    apiBibleChapterLru.delete(key);
  }

  // Enforce <=50% per book
  const sameBookKeys: Array<{ key: string; verseCount: number }> = [];
  let bookChapters = 0;
  let bookVerses = 0;
  for (const [k, entry] of apiBibleChapterLru.entries()) {
    if (entry.bibleId === bibleId && entry.bookId === bookId) {
      bookChapters += 1;
      bookVerses += entry.verseCount;
      sameBookKeys.push({ key: k, verseCount: entry.verseCount });
    }
  }
  while (
    sameBookKeys.length > 0 &&
    (bookChapters + 1 > maxChaptersForBook || bookVerses + verseCount > maxVersesForBook)
  ) {
    const oldestBookEntry = sameBookKeys.shift()!;
    apiBibleChapterLru.delete(oldestBookEntry.key);
    cachedVerseTotal = Math.max(0, cachedVerseTotal - oldestBookEntry.verseCount);
    bookChapters -= 1;
    bookVerses -= oldestBookEntry.verseCount;
  }

  while (cachedVerseTotal + verseCount > API_BIBLE_MAX_CACHED_VERSES && apiBibleChapterLru.size > 0) {
    const oldestKey = apiBibleChapterLru.keys().next().value;
    if (oldestKey === undefined) break;
    const oldest = apiBibleChapterLru.get(oldestKey);
    apiBibleChapterLru.delete(oldestKey);
    if (oldest) {
      cachedVerseTotal = Math.max(0, cachedVerseTotal - oldest.verseCount);
    }
  }

  apiBibleChapterLru.set(key, {
    bibleId,
    bookId,
    chapter: Math.floor(chapter),
    verses,
    verseCount,
    copyright,
  });
  cachedVerseTotal += verseCount;
}

export function parseApiBibleContentText(content: string): Record<string, string> {
  const verses: Record<string, string> = {};
  if (!content) return verses;

  // API.Bible text format typically uses `[1] In the beginning...` when include-verse-numbers=true
  const bracketRegex = /\[(\d+)\]/g;
  const matches: Array<{ verse: string; markerStart: number; contentStart: number }> = [];
  let m: RegExpExecArray | null;
  while ((m = bracketRegex.exec(content)) !== null) {
    matches.push({
      verse: m[1],
      markerStart: m.index,
      contentStart: m.index + m[0].length,
    });
  }

  if (matches.length > 0) {
    for (let i = 0; i < matches.length; i += 1) {
      const current = matches[i];
      const nextStart = i + 1 < matches.length ? matches[i + 1].markerStart : content.length;
      const text = content
        .slice(current.contentStart, nextStart)
        .replace(/\s+/g, ' ')
        .trim();
      if (text) {
        verses[current.verse] = text;
      }
    }
    return verses;
  }

  // Fallback for HTML-stripped leading digit markers
  const stripped = content.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  if (stripped) {
    verses['1'] = stripped;
  }
  return verses;
}

export async function listApiBibleEnglishEditions(
  apiKey: string,
): Promise<ApiBibleSummary[]> {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    throw new Error('Please enter your API.Bible Starter key.');
  }

  let res: Response;
  try {
    res = await fetch(`${API_BIBLE_BASE_URL}/bibles?language=eng`, {
      method: 'GET',
      headers: {
        'api-key': trimmedKey,
      },
    });
  } catch {
    throw new Error('Unable to reach api.scripture.api.bible. Check your connection.');
  }

  if (res.status === 401 || res.status === 403) {
    throw new Error('Invalid or unauthorized API.Bible key (HTTP ' + res.status + ').');
  }
  if (!res.ok) {
    throw new Error(`API.Bible returned HTTP ${res.status}.`);
  }

  const json = (await res.json()) as { data?: ApiBibleSummary[] };
  return Array.isArray(json.data) ? json.data : [];
}

export async function fetchApiBibleChapter(
  bibleId: string,
  bookId: string,
  chapter: number,
  apiKey: string,
): Promise<{ verses: Record<string, string>; copyright: string }> {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    throw new Error('Missing API.Bible Starter key.');
  }
  const meta = getBookApiMeta(bookId);
  if (!meta) {
    throw new Error(`Unknown book "${bookId}" for API.Bible.`);
  }

  const safeChapter = Math.max(1, Math.floor(chapter));
  const cached = getCachedApiBibleChapter(bibleId, bookId, safeChapter);
  if (cached) return cached;

  const inflightKey = `${bibleId}:${bookId}:${safeChapter}:${trimmedKey}`;
  const existing = apiBibleInFlight.get(inflightKey);
  if (existing) return existing;

  const chapterRef = `${meta.usfm}.${safeChapter}`;
  const url =
    `${API_BIBLE_BASE_URL}/bibles/${encodeURIComponent(bibleId)}/chapters/${encodeURIComponent(chapterRef)}` +
    `?content-type=text&include-notes=false&include-titles=false&include-chapter-numbers=false&include-verse-numbers=true`;

  const promise = (async () => {
    let res: Response;
    try {
      res = await fetch(url, {
        method: 'GET',
        headers: {
          'api-key': trimmedKey,
        },
      });
    } catch {
      throw new Error('Unable to reach API.Bible (offline or network error).');
    }

    if (res.status === 401 || res.status === 403) {
      throw new Error('Invalid or unauthorized API.Bible key.');
    }
    if (!res.ok) {
      throw new Error(`API.Bible chapter request failed (${res.status}).`);
    }

    const payload = (await res.json()) as ApiBibleChapterPayload;
    const rawContent = payload.data?.content ?? '';
    const verses = parseApiBibleContentText(rawContent);
    if (Object.keys(verses).length === 0) {
      throw new Error(`No verses returned from API.Bible for ${chapterRef}.`);
    }

    const copyright =
      payload.data?.copyright?.trim() ||
      'Scripture via API.Bible (Starter BYOK). All rights reserved.';

    ensureFumsTracking(payload.meta?.fumsToken);
    setCachedApiBibleChapter(bibleId, bookId, safeChapter, verses, copyright);
    return { verses, copyright };
  })().finally(() => {
    apiBibleInFlight.delete(inflightKey);
  });

  apiBibleInFlight.set(inflightKey, promise);
  return promise;
}
