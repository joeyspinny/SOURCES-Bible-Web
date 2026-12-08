import {
  CANONICAL_BOOK_META,
  ONE_CHAPTER_BOOK_IDS,
} from '../data/translationCatalog';

export const ESV_KEY_STORAGE_KEY = 'sources_bible_esv_api_key';
export const ESV_KEY_CHANGED_EVENT = 'esv-key-changed';
export const ESV_OPEN_MODAL_EVENT = 'open-esv-key-modal';

export const ESV_API_BASE_URL = 'https://api.esv.org/v3/passage/text/';
export const ESV_CREATE_APP_URL = 'https://api.esv.org/account/create-application/';
export const ESV_ORG_URL = 'https://www.esv.org';
export const ESV_MAX_CACHED_VERSES = 500;

export const ESV_COPYRIGHT_NOTICE =
  'Scripture quotations are from the ESV® Bible (The Holy Bible, English Standard Version®), © 2001 by Crossway, a publishing ministry of Good News Publishers. Used by permission. All rights reserved.';

const BOOK_ID_TO_ESV_NAME: Record<string, string> = {
  genesis: 'Genesis',
  exodus: 'Exodus',
  leviticus: 'Leviticus',
  numbers: 'Numbers',
  deuteronomy: 'Deuteronomy',
  joshua: 'Joshua',
  judges: 'Judges',
  ruth: 'Ruth',
  '1-samuel': '1 Samuel',
  '2-samuel': '2 Samuel',
  '1-kings': '1 Kings',
  '2-kings': '2 Kings',
  '1-chronicles': '1 Chronicles',
  '2-chronicles': '2 Chronicles',
  ezra: 'Ezra',
  nehemiah: 'Nehemiah',
  esther: 'Esther',
  job: 'Job',
  psalms: 'Psalms',
  proverbs: 'Proverbs',
  ecclesiastes: 'Ecclesiastes',
  'song-of-solomon': 'Song of Solomon',
  isaiah: 'Isaiah',
  jeremiah: 'Jeremiah',
  lamentations: 'Lamentations',
  ezekiel: 'Ezekiel',
  daniel: 'Daniel',
  hosea: 'Hosea',
  joel: 'Joel',
  amos: 'Amos',
  obadiah: 'Obadiah',
  jonah: 'Jonah',
  micah: 'Micah',
  nahum: 'Nahum',
  habakkuk: 'Habakkuk',
  zephaniah: 'Zephaniah',
  haggai: 'Haggai',
  zechariah: 'Zechariah',
  malachi: 'Malachi',
  matthew: 'Matthew',
  mark: 'Mark',
  luke: 'Luke',
  john: 'John',
  acts: 'Acts',
  romans: 'Romans',
  '1-corinthians': '1 Corinthians',
  '2-corinthians': '2 Corinthians',
  galatians: 'Galatians',
  ephesians: 'Ephesians',
  philippians: 'Philippians',
  colossians: 'Colossians',
  '1-thessalonians': '1 Thessalonians',
  '2-thessalonians': '2 Thessalonians',
  '1-timothy': '1 Timothy',
  '2-timothy': '2 Timothy',
  titus: 'Titus',
  philemon: 'Philemon',
  hebrews: 'Hebrews',
  james: 'James',
  '1-peter': '1 Peter',
  '2-peter': '2 Peter',
  '1-john': '1 John',
  '2-john': '2 John',
  '3-john': '3 John',
  jude: 'Jude',
  revelation: 'Revelation',
};

export class EsvApiError extends Error {
  status?: number;
  isAuthError: boolean;

  constructor(message: string, status?: number, isAuthHint = false) {
    super(message);
    this.name = 'EsvApiError';
    this.status = status;
    this.isAuthError = status === 401 || status === 403 || isAuthHint;
  }
}

interface EsvPassageResponse {
  query?: string;
  canonical?: string;
  passages?: string[];
  detail?: string;
}

interface EsvCacheEntry {
  bookKey: string;
  chapter: string;
  verses: Record<string, string>;
  verseCount: number;
}

// Crossway ESV API license permits ephemeral in-memory caching of at most 500 verses
// AND at most 50% of any single book (1-chapter books are never cached).
const esvChapterLru = new Map<string, EsvCacheEntry>();
const esvInFlight = new Map<string, Promise<Record<string, string>>>();
let cachedVerseTotal = 0;

function resolveCanonicalBookId(bookIdOrName: string): string | null {
  const norm = bookIdOrName.trim().toLowerCase();
  if (CANONICAL_BOOK_META[norm]) return norm;
  for (const [id, name] of Object.entries(BOOK_ID_TO_ESV_NAME)) {
    if (name.toLowerCase() === norm) return id;
  }
  return null;
}

export function getEsvBookName(bookIdOrName: string): string {
  const trimmed = bookIdOrName.trim();
  const mapped = BOOK_ID_TO_ESV_NAME[trimmed.toLowerCase()];
  if (mapped) return mapped;
  return trimmed;
}

function makeCacheKey(bookName: string, chapter: number): string {
  return `${bookName.trim().toLowerCase()}:${Math.floor(chapter)}`;
}

export function clearEsvCache(): void {
  esvChapterLru.clear();
  cachedVerseTotal = 0;
}

export function getEsvCachedVerseCount(): number {
  return cachedVerseTotal;
}

export function getCachedEsvChapter(
  bookName: string,
  chapter: number,
): Record<string, string> | null {
  const canonicalId = resolveCanonicalBookId(bookName);
  if (canonicalId && ONE_CHAPTER_BOOK_IDS.has(canonicalId)) {
    return null;
  }
  const normalizedName = getEsvBookName(bookName);
  const key = makeCacheKey(normalizedName, chapter);
  const entry = esvChapterLru.get(key);
  if (!entry) return null;
  // Refresh LRU recency
  esvChapterLru.delete(key);
  esvChapterLru.set(key, entry);
  return entry.verses;
}

export function getCachedEsvBookChapters(
  bookName: string,
): Record<string, Record<string, string>> {
  const normalizedKey = getEsvBookName(bookName).trim().toLowerCase();
  const chapters: Record<string, Record<string, string>> = {};
  for (const entry of esvChapterLru.values()) {
    if (entry.bookKey === normalizedKey) {
      chapters[entry.chapter] = entry.verses;
    }
  }
  return chapters;
}

function setCachedEsvChapter(
  bookName: string,
  chapter: number,
  verses: Record<string, string>,
): void {
  const canonicalId = resolveCanonicalBookId(bookName);
  // Never cache 1-chapter books (Obadiah, Philemon, 2 John, 3 John, Jude) — <= 50% rule.
  if (!canonicalId || ONE_CHAPTER_BOOK_IDS.has(canonicalId)) {
    return;
  }
  const bookMeta = CANONICAL_BOOK_META[canonicalId];
  if (!bookMeta) return;

  const verseCount = Object.keys(verses).length;
  const maxBookChapters = Math.floor(bookMeta.chapters * 0.5);
  const maxBookVerses = Math.floor(bookMeta.verses * 0.5);
  if (
    maxBookChapters <= 0 ||
    verseCount === 0 ||
    verseCount > ESV_MAX_CACHED_VERSES ||
    verseCount > maxBookVerses
  ) {
    return;
  }

  const normalizedName = getEsvBookName(bookName);
  const bookKey = normalizedName.trim().toLowerCase();
  const key = makeCacheKey(normalizedName, chapter);

  const existing = esvChapterLru.get(key);
  if (existing) {
    cachedVerseTotal = Math.max(0, cachedVerseTotal - existing.verseCount);
    esvChapterLru.delete(key);
  }

  // Enforce <=50% of this book's chapters and verses in session memory.
  const sameBookKeys: Array<{ key: string; verseCount: number }> = [];
  let bookChapterCount = 0;
  let bookVerseCount = 0;
  for (const [k, entry] of esvChapterLru.entries()) {
    if (entry.bookKey === bookKey) {
      bookChapterCount += 1;
      bookVerseCount += entry.verseCount;
      sameBookKeys.push({ key: k, verseCount: entry.verseCount });
    }
  }
  while (
    sameBookKeys.length > 0 &&
    (bookChapterCount + 1 > maxBookChapters || bookVerseCount + verseCount > maxBookVerses)
  ) {
    const oldestForBook = sameBookKeys.shift()!;
    esvChapterLru.delete(oldestForBook.key);
    cachedVerseTotal = Math.max(0, cachedVerseTotal - oldestForBook.verseCount);
    bookChapterCount -= 1;
    bookVerseCount -= oldestForBook.verseCount;
  }

  while (cachedVerseTotal + verseCount > ESV_MAX_CACHED_VERSES && esvChapterLru.size > 0) {
    const oldestKey = esvChapterLru.keys().next().value;
    if (oldestKey === undefined) break;
    const oldest = esvChapterLru.get(oldestKey);
    esvChapterLru.delete(oldestKey);
    if (oldest) {
      cachedVerseTotal = Math.max(0, cachedVerseTotal - oldest.verseCount);
    }
  }

  esvChapterLru.set(key, {
    bookKey,
    chapter: String(Math.floor(chapter)),
    verses,
    verseCount,
  });
  cachedVerseTotal += verseCount;
}

function notifyEsvKeyChanged(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(ESV_KEY_CHANGED_EVENT));
}

export function requestOpenEsvModal(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(ESV_OPEN_MODAL_EVENT));
}

export function getStoredEsvApiKey(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ESV_KEY_STORAGE_KEY);
    const trimmed = raw?.trim() ?? '';
    return trimmed.length > 0 ? trimmed : null;
  } catch {
    return null;
  }
}

export function setStoredEsvApiKey(key: string): void {
  const trimmed = key.trim();
  if (typeof window !== 'undefined') {
    try {
      if (trimmed) {
        window.localStorage.setItem(ESV_KEY_STORAGE_KEY, trimmed);
      } else {
        window.localStorage.removeItem(ESV_KEY_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota / private-mode restrictions
    }
  }
  clearEsvCache();
  notifyEsvKeyChanged();
}

export function clearStoredEsvApiKey(): void {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(ESV_KEY_STORAGE_KEY);
    } catch {
      // Ignore storage restrictions
    }
  }
  clearEsvCache();
  notifyEsvKeyChanged();
}

export function subscribeEsvKeyChange(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handleCustom = () => listener();
  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === ESV_KEY_STORAGE_KEY) {
      clearEsvCache();
      listener();
    }
  };
  window.addEventListener(ESV_KEY_CHANGED_EVENT, handleCustom);
  window.addEventListener('storage', handleStorage);
  return () => {
    window.removeEventListener(ESV_KEY_CHANGED_EVENT, handleCustom);
    window.removeEventListener('storage', handleStorage);
  };
}

export function parseEsvPassageText(passageText: string): Record<string, string> {
  const verses: Record<string, string> = {};
  if (!passageText) return verses;

  const markerRegex = /\[(\d+)\]/g;
  const matches: Array<{ verse: string; markerStart: number; contentStart: number }> = [];
  let match: RegExpExecArray | null;

  while ((match = markerRegex.exec(passageText)) !== null) {
    matches.push({
      verse: match[1],
      markerStart: match.index,
      contentStart: match.index + match[0].length,
    });
  }

  for (let i = 0; i < matches.length; i += 1) {
    const current = matches[i];
    const nextStart = i + 1 < matches.length ? matches[i + 1].markerStart : passageText.length;
    const rawSlice = passageText.slice(current.contentStart, nextStart);
    const cleaned = rawSlice
      .replace(/\s*\(ESV\)\s*$/i, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (cleaned) {
      verses[current.verse] = cleaned;
    }
  }

  return verses;
}

function buildEsvPassageUrl(query: string): string {
  return (
    `${ESV_API_BASE_URL}` +
    `?q=${encodeURIComponent(query)}` +
    `&include-passage-references=false` +
    `&include-verse-numbers=true` +
    `&include-first-verse-numbers=true` +
    `&include-footnotes=false` +
    `&include-footnote-body=false` +
    `&include-headings=false` +
    `&include-short-copyright=false` +
    `&include-copyright=false`
  );
}

export async function fetchEsvChapter(
  bookName: string,
  chapter: number,
  apiKey: string,
): Promise<Record<string, string>> {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    throw new EsvApiError('Missing ESV API key.', 401);
  }

  const resolvedBook = getEsvBookName(bookName);
  const safeChapter = Math.max(1, Math.floor(chapter));
  const cacheKey = makeCacheKey(resolvedBook, safeChapter);

  const cached = getCachedEsvChapter(resolvedBook, safeChapter);
  if (cached) {
    return cached;
  }

  const inflightKey = `${cacheKey}:${trimmedKey}`;
  const existing = esvInFlight.get(inflightKey);
  if (existing) {
    return existing;
  }

  const query = `${resolvedBook} ${safeChapter}`;
  const url = buildEsvPassageUrl(query);

  const request = (async () => {
    let res: Response;
    try {
      res = await fetch(url, {
        method: 'GET',
        headers: {
          Authorization: `Token ${trimmedKey}`,
        },
      });
    } catch {
      throw new EsvApiError(
        'Crossway ESV API request failed — your API token may be invalid or rejected (Crossway 403 responses omit CORS headers), or your network is offline.',
        403,
        true,
      );
    }

    if (res.status === 401 || res.status === 403) {
      throw new EsvApiError('Invalid or unauthorized ESV API key.', res.status);
    }

    if (!res.ok) {
      throw new EsvApiError(`Crossway ESV API request failed (${res.status}).`, res.status);
    }

    let data: EsvPassageResponse;
    try {
      data = (await res.json()) as EsvPassageResponse;
    } catch {
      throw new EsvApiError('Invalid JSON response from Crossway ESV API.');
    }

    const passages = Array.isArray(data.passages) ? data.passages : [];
    const combined = passages.join('\n').trim();
    if (!combined) {
      throw new EsvApiError(`No ESV passage returned for ${query}.`);
    }

    const parsed = parseEsvPassageText(combined);
    if (Object.keys(parsed).length === 0) {
      throw new EsvApiError(`Unable to parse ESV verses for ${query}.`);
    }

    setCachedEsvChapter(resolvedBook, safeChapter, parsed);
    return parsed;
  })().finally(() => {
    esvInFlight.delete(inflightKey);
  });

  esvInFlight.set(inflightKey, request);
  return request;
}

export async function validateEsvApiKey(
  apiKey: string,
): Promise<{ valid: boolean; error?: string }> {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    return { valid: false, error: 'Please enter a Crossway ESV API token.' };
  }

  const url = buildEsvPassageUrl('John 1:1');
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Token ${trimmedKey}`,
      },
    });

    if (res.status === 401 || res.status === 403) {
      return {
        valid: false,
        error: 'Invalid or unauthorized ESV API key. Verify your token at api.esv.org.',
      };
    }

    if (!res.ok) {
      return {
        valid: false,
        error: `Crossway ESV API returned HTTP ${res.status}. Please try again.`,
      };
    }

    const data = (await res.json()) as EsvPassageResponse;
    const combined = Array.isArray(data.passages) ? data.passages.join('\n').trim() : '';
    if (!combined) {
      return {
        valid: false,
        error: 'Unexpected empty response from Crossway ESV API.',
      };
    }

    return { valid: true };
  } catch {
    return {
      valid: false,
      error:
        'Could not verify token against api.esv.org — the token may be invalid (Crossway 403 omits CORS headers in browsers) or your network is offline.',
    };
  }
}
