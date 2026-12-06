import { useEffect, useState } from 'react';
import {
  clearStoredEsvApiKey,
  fetchEsvChapter,
  getCachedEsvBookChapters,
  getCachedEsvChapter,
  getEsvBookName,
  getStoredEsvApiKey,
  setStoredEsvApiKey,
  subscribeEsvKeyChange,
} from '../utils/esvApi';

export type BibleTranslationId = string;

export interface BibleTranslationInfo {
  id: BibleTranslationId;
  name: string;
  shortName: string;
  license: string;
  description: string;
  fullText: boolean;
}

export const ESV_TRANSLATION_INFO: BibleTranslationInfo = {
  id: 'esv',
  name: 'English Standard Version (ESV)',
  shortName: 'ESV',
  license: 'Official Crossway ESV API',
  description:
    'Primary translation fetched live via your free personal Crossway ESV API key, with seamless BSB public-domain fallback when unconnected.',
  fullText: true,
};

export const DEFAULT_TRANSLATIONS: BibleTranslationInfo[] = [
  ESV_TRANSLATION_INFO,
  {
    id: 'bsb',
    name: 'Berean Standard Bible (BSB)',
    shortName: 'BSB',
    license: 'Public Domain (CC0)',
    description:
      'Modern, transparent English translation based on the same critical Hebrew & Greek texts as the ESV.',
    fullText: true,
  },
  {
    id: 'web',
    name: 'World English Bible (WEB)',
    shortName: 'WEB',
    license: 'Public Domain',
    description:
      'Modern public-domain update of the 1901 American Standard Version (the same historical lineage behind the RSV and ESV).',
    fullText: true,
  },
];

export const DEFAULT_ESV_LICENSING_NOTE =
  'ESV is the primary translation via the official Crossway ESV API (connect your own free personal API key from api.esv.org; no ESV text is bundled). When no key is connected, the reader seamlessly falls back to the public-domain Berean Standard Bible (BSB).';

export interface BibleManifestBookMeta {
  chapters: number;
  verses: number;
}

export interface BibleManifest {
  defaultTranslation: BibleTranslationId;
  translations: BibleTranslationInfo[];
  esvLicensingNote: string;
  books: Record<string, BibleManifestBookMeta>;
}

export interface OriginalWord {
  orig: string;
  ancient: string;
  translit: string;
  gloss: string;
  strongs?: string;
}

export interface OriginalVerseData {
  language: 'Hebrew' | 'Aramaic' | 'Greek' | string;
  text: string;
  ancientScript: string;
  words: OriginalWord[];
}

export interface BookTextData {
  bookId: string;
  translation: string;
  chapters: Record<string, Record<string, string>>;
}

export interface OriginalBookData {
  bookId: string;
  chapters: Record<string, Record<string, OriginalVerseData>>;
}

function getBaseBibleTextUrl(): string {
  const base = import.meta.env.BASE_URL || '/';
  return `${base.endsWith('/') ? base : `${base}/`}bible-text`;
}

function normalizeManifest(raw: BibleManifest): BibleManifest {
  const existing = Array.isArray(raw.translations) ? raw.translations : [];
  const nonEsv = existing.filter((t) => t.id.toLowerCase() !== 'esv');
  const ordered = [ESV_TRANSLATION_INFO, ...nonEsv];
  return {
    ...raw,
    defaultTranslation: 'esv',
    translations: ordered,
    esvLicensingNote: DEFAULT_ESV_LICENSING_NOTE,
  };
}

// Module-level caches & in-flight deduplication maps
let manifestCache: BibleManifest | null = null;
let manifestInFlight: Promise<BibleManifest> | null = null;

const bookTextCache = new Map<string, Record<string, Record<string, string>>>();
const bookTextInFlight = new Map<string, Promise<Record<string, Record<string, string>>>>();

const originalBookCache = new Map<string, Record<string, Record<string, OriginalVerseData>>>();
const originalBookInFlight = new Map<
  string,
  Promise<Record<string, Record<string, OriginalVerseData>>>
>();
const originalChapterInFlight = new Map<
  string,
  Promise<Record<string, Record<string, OriginalVerseData>>>
>();

interface OriginalChapterShardData {
  bookId: string;
  chapter: string;
  verses: Record<string, OriginalVerseData & { originalText?: string }>;
}

async function fetchJsonWithRetry<T>(url: string, label: string, retries = 1): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const res = await fetch(url);
      if (!res.ok) {
        const err = new Error(`Failed to load ${label} (${res.status})`);
        if (res.status >= 400 && res.status < 500) {
          throw err;
        }
        lastError = err;
        continue;
      }
      const rawText = await res.text();
      if (!rawText || !rawText.trim()) {
        throw new Error(`Empty response while reading ${label}`);
      }
      return JSON.parse(rawText) as T;
    } catch (err) {
      lastError = err;
      if (err instanceof Error && /\((400|401|403|404)\)/.test(err.message)) {
        throw err;
      }
      if (attempt === retries) {
        throw err instanceof Error ? err : new Error(`Unable to read ${label}`);
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error(`Unable to read ${label}`);
}

async function fetchManifest(): Promise<BibleManifest> {
  if (manifestCache) return manifestCache;
  if (manifestInFlight) return manifestInFlight;

  const url = `${getBaseBibleTextUrl()}/manifest.json`;
  manifestInFlight = fetchJsonWithRetry<BibleManifest>(url, 'Bible manifest')
    .then((data) => {
      const normalized = normalizeManifest(data);
      manifestCache = normalized;
      return normalized;
    })
    .finally(() => {
      manifestInFlight = null;
    });

  return manifestInFlight;
}

async function fetchBookText(
  bookId: string,
  translationId: string,
): Promise<Record<string, Record<string, string>>> {
  const cacheKey = `${translationId}:${bookId}`;
  const cached = bookTextCache.get(cacheKey);
  if (cached) return cached;

  const existing = bookTextInFlight.get(cacheKey);
  if (existing) return existing;

  const url = `${getBaseBibleTextUrl()}/${encodeURIComponent(translationId)}/${encodeURIComponent(bookId)}.json`;
  const promise = fetchJsonWithRetry<BookTextData>(
    url,
    `${translationId.toUpperCase()} text for ${bookId}`,
  )
    .then((data) => {
      const chapters = data.chapters ?? {};
      bookTextCache.set(cacheKey, chapters);
      return chapters;
    })
    .finally(() => {
      bookTextInFlight.delete(cacheKey);
    });

  bookTextInFlight.set(cacheKey, promise);
  return promise;
}

function normalizeOriginalChapterVerses(
  versesObj: Record<string, OriginalVerseData & { originalText?: string }>,
): Record<string, OriginalVerseData> {
  const chMap: Record<string, OriginalVerseData> = {};
  for (const [vKey, vData] of Object.entries(versesObj || {})) {
    if (!vData) continue;
    chMap[vKey] = {
      language: vData.language || 'Hebrew',
      text: vData.text ?? vData.originalText ?? '',
      ancientScript: vData.ancientScript ?? '',
      words: Array.isArray(vData.words) ? vData.words : [],
    };
  }
  return chMap;
}

function normalizeOriginalChapters(
  rawChapters: Record<string, Record<string, OriginalVerseData & { originalText?: string }>>,
): Record<string, Record<string, OriginalVerseData>> {
  const normalized: Record<string, Record<string, OriginalVerseData>> = {};
  for (const [chKey, versesObj] of Object.entries(rawChapters || {})) {
    normalized[chKey] = normalizeOriginalChapterVerses(versesObj);
  }
  return normalized;
}

async function fetchOriginalBookText(
  bookId: string,
): Promise<Record<string, Record<string, OriginalVerseData>>> {
  const cached = originalBookCache.get(bookId);
  if (cached && Object.keys(cached).length > 0 && !originalBookInFlight.has(bookId)) {
    // Only short-circuit full-book fetch when full book was fetched or no shard-only partial flag
    if (fullOriginalBooksLoaded.has(bookId)) {
      return cached;
    }
  }

  const existing = originalBookInFlight.get(bookId);
  if (existing) return existing;

  const url = `${getBaseBibleTextUrl()}/original/${encodeURIComponent(bookId)}.json`;
  const promise = fetchJsonWithRetry<OriginalBookData>(url, `original script for ${bookId}`)
    .then((data) => {
      const chapters = normalizeOriginalChapters(data.chapters ?? {});
      const merged = { ...(originalBookCache.get(bookId) ?? {}), ...chapters };
      originalBookCache.set(bookId, merged);
      fullOriginalBooksLoaded.add(bookId);
      return merged;
    })
    .finally(() => {
      originalBookInFlight.delete(bookId);
    });

  originalBookInFlight.set(bookId, promise);
  return promise;
}

const fullOriginalBooksLoaded = new Set<string>();

async function fetchOriginalChapterText(
  bookId: string,
  chapter: number,
): Promise<Record<string, Record<string, OriginalVerseData>>> {
  const chKey = String(chapter);
  const cachedBook = originalBookCache.get(bookId);
  if (cachedBook && cachedBook[chKey]) {
    return cachedBook;
  }

  const inflightKey = `${bookId}:${chKey}`;
  const existing = originalChapterInFlight.get(inflightKey);
  if (existing) return existing;

  const shardUrl = `${getBaseBibleTextUrl()}/original/${encodeURIComponent(bookId)}/${chapter}.json`;
  const promise = fetchJsonWithRetry<OriginalChapterShardData>(
    shardUrl,
    `original script for ${bookId} ${chapter}`,
  )
    .then((data) => {
      const normalized = normalizeOriginalChapterVerses(data.verses ?? {});
      const prev = originalBookCache.get(bookId) ?? {};
      const next = { ...prev, [chKey]: normalized };
      originalBookCache.set(bookId, next);
      return next;
    })
    .catch(() => fetchOriginalBookText(bookId))
    .finally(() => {
      originalChapterInFlight.delete(inflightKey);
    });

  originalChapterInFlight.set(inflightKey, promise);
  return promise;
}

export function useBibleManifest(): {
  manifest: BibleManifest | null;
  loading: boolean;
  error: string | null;
} {
  const [manifest, setManifest] = useState<BibleManifest | null>(() => manifestCache);
  const [loading, setLoading] = useState<boolean>(() => manifestCache === null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (manifestCache) {
      setManifest(manifestCache);
      setLoading(false);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    fetchManifest()
      .then((data) => {
        if (!cancelled) {
          setManifest(data);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load Bible manifest');
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return { manifest, loading, error };
}

export function useEsvApiKey(): {
  apiKey: string | null;
  hasEsvKey: boolean;
  setApiKey: (key: string) => void;
  clearApiKey: () => void;
} {
  const [apiKey, setApiKeyState] = useState<string | null>(() => getStoredEsvApiKey());

  useEffect(() => {
    setApiKeyState(getStoredEsvApiKey());
    return subscribeEsvKeyChange(() => {
      setApiKeyState(getStoredEsvApiKey());
    });
  }, []);

  return {
    apiKey,
    hasEsvKey: Boolean(apiKey),
    setApiKey: setStoredEsvApiKey,
    clearApiKey: clearStoredEsvApiKey,
  };
}

export function useBookText(
  bookId: string | null,
  translationId: string,
  chapter?: number | null,
): {
  chapters: Record<string, Record<string, string>> | null;
  loading: boolean;
  error: string | null;
  isEsvLive: boolean;
  isEsvFallback: boolean;
  esvError: string | null;
  hasEsvKey: boolean;
} {
  const normalizedTranslation = (translationId || 'esv').toLowerCase();
  const isEsvSelected = normalizedTranslation === 'esv';
  const targetChapter =
    typeof chapter === 'number' && Number.isFinite(chapter) && chapter > 0
      ? Math.floor(chapter)
      : null;

  const { apiKey: esvKey, hasEsvKey } = useEsvApiKey();

  const staticTranslation = isEsvSelected ? 'bsb' : normalizedTranslation;
  const staticCacheKey = bookId ? `${staticTranslation}:${bookId}` : null;

  const [chapters, setChapters] = useState<Record<string, Record<string, string>> | null>(() => {
    if (!bookId) return null;
    if (isEsvSelected && esvKey && targetChapter !== null) {
      const bookName = getEsvBookName(bookId);
      const cachedCh = getCachedEsvChapter(bookName, targetChapter);
      if (cachedCh) {
        return {
          ...getCachedEsvBookChapters(bookName),
          [String(targetChapter)]: cachedCh,
        };
      }
      return null;
    }
    return staticCacheKey ? (bookTextCache.get(staticCacheKey) ?? null) : null;
  });

  const [loading, setLoading] = useState<boolean>(() => {
    if (!bookId) return false;
    if (isEsvSelected && esvKey) {
      const bookName = getEsvBookName(bookId);
      const ch = targetChapter ?? 1;
      return !getCachedEsvChapter(bookName, ch);
    }
    return Boolean(staticCacheKey && !bookTextCache.has(staticCacheKey));
  });

  const [error, setError] = useState<string | null>(null);
  const [isEsvLive, setIsEsvLive] = useState<boolean>(() => {
    if (!bookId || !isEsvSelected || !esvKey) return false;
    const bookName = getEsvBookName(bookId);
    return Boolean(getCachedEsvChapter(bookName, targetChapter ?? 1));
  });
  const [isEsvFallback, setIsEsvFallback] = useState<boolean>(
    () => Boolean(bookId && isEsvSelected && !esvKey),
  );
  const [esvError, setEsvError] = useState<string | null>(null);

  useEffect(() => {
    if (!bookId) {
      setChapters(null);
      setLoading(false);
      setError(null);
      setIsEsvLive(false);
      setIsEsvFallback(false);
      setEsvError(null);
      return;
    }

    let cancelled = false;

    if (isEsvSelected) {
      if (!esvKey) {
        const bsbCacheKey = `bsb:${bookId}`;
        const cachedBsb = bookTextCache.get(bsbCacheKey);
        if (cachedBsb) {
          setChapters(cachedBsb);
          setLoading(false);
          setError(null);
          setIsEsvLive(false);
          setIsEsvFallback(true);
          setEsvError(null);
          return;
        }

        setLoading(true);
        setError(null);
        setIsEsvLive(false);
        setIsEsvFallback(true);
        setEsvError(null);

        fetchBookText(bookId, 'bsb')
          .then((data) => {
            if (!cancelled) {
              setChapters(data);
              setLoading(false);
              setIsEsvLive(false);
              setIsEsvFallback(true);
            }
          })
          .catch((err: unknown) => {
            if (!cancelled) {
              setError(err instanceof Error ? err.message : 'Unable to load fallback BSB text');
              setChapters(null);
              setLoading(false);
            }
          });

        return () => {
          cancelled = true;
        };
      }

      const bookName = getEsvBookName(bookId);
      const chapterToFetch = targetChapter ?? 1;
      const cachedEsv = getCachedEsvChapter(bookName, chapterToFetch);

      if (cachedEsv && targetChapter !== null) {
        setChapters({
          ...getCachedEsvBookChapters(bookName),
          [String(chapterToFetch)]: cachedEsv,
        });
        setLoading(false);
        setError(null);
        setIsEsvLive(true);
        setIsEsvFallback(false);
        setEsvError(null);
        return;
      }

      setLoading(true);
      setError(null);
      setEsvError(null);

      fetchEsvChapter(bookName, chapterToFetch, esvKey)
        .then(async (esvVerses) => {
          if (cancelled) return;
          if (targetChapter !== null) {
            setChapters({
              ...getCachedEsvBookChapters(bookName),
              [String(chapterToFetch)]: esvVerses,
            });
            setLoading(false);
            setError(null);
            setIsEsvLive(true);
            setIsEsvFallback(false);
            setEsvError(null);
          } else {
            // Caller requested book-level map without a specific chapter: overlay live ESV chapter onto BSB
            const bsbBase = await fetchBookText(bookId, 'bsb').catch(
              () => ({}) as Record<string, Record<string, string>>,
            );
            if (cancelled) return;
            setChapters({
              ...bsbBase,
              ...getCachedEsvBookChapters(bookName),
              [String(chapterToFetch)]: esvVerses,
            });
            setLoading(false);
            setError(null);
            setIsEsvLive(true);
            setIsEsvFallback(false);
            setEsvError(null);
          }
        })
        .catch((esvErr: unknown) => {
          if (cancelled) return;
          const esvErrMsg =
            esvErr instanceof Error ? esvErr.message : 'Unable to reach Crossway ESV API';
          // Gracefully fall back to BSB if offline or invalid key
          fetchBookText(bookId, 'bsb')
            .then((bsbData) => {
              if (!cancelled) {
                setChapters(bsbData);
                setLoading(false);
                setError(null);
                setIsEsvLive(false);
                setIsEsvFallback(true);
                setEsvError(esvErrMsg);
              }
            })
            .catch((bsbErr: unknown) => {
              if (!cancelled) {
                setError(
                  bsbErr instanceof Error ? bsbErr.message : 'Unable to load book text',
                );
                setChapters(null);
                setLoading(false);
                setIsEsvLive(false);
                setIsEsvFallback(true);
                setEsvError(esvErrMsg);
              }
            });
        });

      return () => {
        cancelled = true;
      };
    }

    // Standard static public-domain translation (BSB / WEB)
    const cacheKey = `${normalizedTranslation}:${bookId}`;
    const cached = bookTextCache.get(cacheKey);
    if (cached) {
      setChapters(cached);
      setLoading(false);
      setError(null);
      setIsEsvLive(false);
      setIsEsvFallback(false);
      setEsvError(null);
      return;
    }

    setChapters(null);
    setLoading(true);
    setError(null);
    setIsEsvLive(false);
    setIsEsvFallback(false);
    setEsvError(null);

    fetchBookText(bookId, normalizedTranslation)
      .then((data) => {
        if (!cancelled) {
          setChapters(data);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load book text');
          setChapters(null);
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [bookId, normalizedTranslation, isEsvSelected, esvKey, targetChapter]);

  return {
    chapters,
    loading,
    error,
    isEsvLive,
    isEsvFallback,
    esvError,
    hasEsvKey,
  };
}

export function useOriginalBookText(
  bookId: string | null,
  chapter?: number | null,
): {
  chapters: Record<string, Record<string, OriginalVerseData>> | null;
  loading: boolean;
  error: string | null;
} {
  const targetChapter =
    typeof chapter === 'number' && Number.isFinite(chapter) && chapter > 0
      ? Math.floor(chapter)
      : null;

  const hasCachedTarget = (id: string | null): boolean => {
    if (!id) return false;
    const cached = originalBookCache.get(id);
    if (!cached) return false;
    if (targetChapter !== null) return Boolean(cached[String(targetChapter)]);
    return fullOriginalBooksLoaded.has(id);
  };

  const [chapters, setChapters] = useState<Record<
    string,
    Record<string, OriginalVerseData>
  > | null>(() => (bookId ? (originalBookCache.get(bookId) ?? null) : null));
  const [loading, setLoading] = useState<boolean>(() =>
    Boolean(bookId && !hasCachedTarget(bookId)),
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!bookId) {
      setChapters(null);
      setLoading(false);
      setError(null);
      return;
    }

    const cached = originalBookCache.get(bookId);
    const isHit =
      targetChapter !== null
        ? Boolean(cached && cached[String(targetChapter)])
        : Boolean(cached && fullOriginalBooksLoaded.has(bookId));

    if (isHit && cached) {
      setChapters(cached);
      setLoading(false);
      setError(null);
      return;
    }

    let cancelled = false;
    setChapters(cached ?? null);
    setLoading(true);
    setError(null);

    const loader =
      targetChapter !== null
        ? fetchOriginalChapterText(bookId, targetChapter)
        : fetchOriginalBookText(bookId);

    loader
      .then((data) => {
        if (!cancelled) {
          setChapters(data);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load original script data');
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [bookId, targetChapter]);

  return { chapters, loading, error };
}
