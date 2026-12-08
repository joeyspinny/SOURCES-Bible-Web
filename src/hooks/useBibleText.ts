import { useEffect, useState } from 'react';
import {
  BUILTIN_TRANSLATIONS,
  getBookApiMeta,
  getBuiltinTranslationMeta,
  type TranslationCatalogEntry,
} from '../data/translationCatalog';
import {
  fetchHelloAoChapter,
  fetchNetBibleChapter,
  getCachedLiveChapter,
} from '../utils/liveBibleApi';
import {
  EsvApiError,
  fetchEsvChapter,
  getCachedEsvChapter,
  getStoredEsvApiKey,
  requestOpenEsvModal,
  subscribeEsvKeyChange,
} from '../utils/esvApi';
import {
  extractApiBibleId,
  fetchApiBibleChapter,
  getApiBibleCatalogEntries,
  getStoredApiBibleKey,
  subscribeApiBibleChange,
} from '../utils/apiBibleApi';

export type BibleTranslationId = string;

export interface BibleTranslationInfo {
  id: BibleTranslationId;
  name: string;
  shortName: string;
  license: string;
  description: string;
  fullText: boolean;
  category?: TranslationCatalogEntry['category'];
  attributionRequired?: boolean;
  attributionText?: string;
  licenseUrl?: string;
  otOnly?: boolean;
  psalmNumberingNote?: string;
  requiresByok?: 'esv' | 'apibible';
  nonCommercialOnly?: boolean;
}

function toTranslationInfo(entry: TranslationCatalogEntry): BibleTranslationInfo {
  return {
    id: entry.id,
    name: entry.name,
    shortName: entry.shortName,
    license: entry.license,
    description: entry.description,
    fullText: entry.fullText,
    category: entry.category,
    attributionRequired: entry.attributionRequired,
    attributionText: entry.attributionText,
    licenseUrl: entry.licenseUrl,
    otOnly: entry.otOnly,
    psalmNumberingNote: entry.psalmNumberingNote,
    requiresByok: entry.requiresByok,
    nonCommercialOnly: entry.nonCommercialOnly,
  };
}

export const DEFAULT_TRANSLATIONS: BibleTranslationInfo[] =
  BUILTIN_TRANSLATIONS.map(toTranslationInfo);

export function getAllAvailableTranslations(): BibleTranslationInfo[] {
  const builtin = BUILTIN_TRANSLATIONS.map(toTranslationInfo);
  const apiBible = getApiBibleCatalogEntries().map(toTranslationInfo);
  return [...builtin, ...apiBible];
}

export interface BibleManifestBookMeta {
  chapters: number;
  verses: number;
}

export interface BibleManifest {
  defaultTranslation: BibleTranslationId;
  translations: BibleTranslationInfo[];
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

export interface OriginalBookData {
  bookId: string;
  chapters: Record<string, Record<string, OriginalVerseData>>;
}

function getBaseBibleTextUrl(): string {
  const base = import.meta.env.BASE_URL || '/';
  return `${base.endsWith('/') ? base : `${base}/`}bible-text`;
}

function normalizeManifest(raw: Partial<BibleManifest>): BibleManifest {
  return {
    defaultTranslation: 'bsb',
    translations: getAllAvailableTranslations(),
    books: raw.books ?? {},
  };
}

// Module-level caches & in-flight deduplication maps (ephemeral session memory only)
let manifestCache: BibleManifest | null = null;
let manifestInFlight: Promise<BibleManifest> | null = null;

const originalBookCache = new Map<string, Record<string, Record<string, OriginalVerseData>>>();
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
  if (manifestCache) {
    return {
      ...manifestCache,
      translations: getAllAvailableTranslations(),
    };
  }
  if (manifestInFlight) return manifestInFlight;

  const url = `${getBaseBibleTextUrl()}/manifest.json`;
  manifestInFlight = fetchJsonWithRetry<Partial<BibleManifest>>(url, 'Bible manifest')
    .then((data) => {
      const normalized = normalizeManifest(data);
      manifestCache = normalized;
      return normalized;
    })
    .catch(() => {
      const fallback = normalizeManifest({});
      manifestCache = fallback;
      return fallback;
    })
    .finally(() => {
      manifestInFlight = null;
    });

  return manifestInFlight;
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
    .finally(() => {
      originalChapterInFlight.delete(inflightKey);
    });

  originalChapterInFlight.set(inflightKey, promise);
  return promise;
}

export function useAvailableTranslations(): BibleTranslationInfo[] {
  const [list, setList] = useState<BibleTranslationInfo[]>(() => getAllAvailableTranslations());

  useEffect(() => {
    const refresh = () => setList(getAllAvailableTranslations());
    const unsubEsv = subscribeEsvKeyChange(refresh);
    const unsubApiBible = subscribeApiBibleChange(refresh);
    return () => {
      unsubEsv();
      unsubApiBible();
    };
  }, []);

  return list;
}

export function useBibleManifest(): {
  manifest: BibleManifest | null;
  loading: boolean;
  error: string | null;
} {
  const [manifest, setManifest] = useState<BibleManifest | null>(() =>
    manifestCache ? { ...manifestCache, translations: getAllAvailableTranslations() } : null,
  );
  const [loading, setLoading] = useState<boolean>(() => manifestCache === null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const syncTranslations = () => {
      setManifest((prev) =>
        prev
          ? { ...prev, translations: getAllAvailableTranslations() }
          : {
              defaultTranslation: 'bsb',
              translations: getAllAvailableTranslations(),
              books: {},
            },
      );
    };
    const unsubEsv = subscribeEsvKeyChange(syncTranslations);
    const unsubApiBible = subscribeApiBibleChange(syncTranslations);
    return () => {
      unsubEsv();
      unsubApiBible();
    };
  }, []);

  useEffect(() => {
    if (manifestCache) {
      setManifest({ ...manifestCache, translations: getAllAvailableTranslations() });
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
          setManifest({ ...data, translations: getAllAvailableTranslations() });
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

export interface UseBookTextResult {
  chapters: Record<string, Record<string, string>> | null;
  subtitle: string | null;
  dynamicAttribution: string | null;
  otOnlyUnavailable: boolean;
  missingByokProvider: 'esv' | 'apibible' | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

export function useBookText(
  bookId: string | null,
  translationId: string,
  chapter?: number | null,
): UseBookTextResult {
  const rawTrans = (translationId || 'bsb').trim();
  const normTrans = rawTrans.toLowerCase();
  const targetChapter =
    typeof chapter === 'number' && Number.isFinite(chapter) && chapter > 0
      ? Math.floor(chapter)
      : 1;

  const [keyRevision, setKeyRevision] = useState<number>(0);
  const [reloadCounter, setReloadCounter] = useState<number>(0);

  useEffect(() => {
    const bump = () => setKeyRevision((n) => n + 1);
    const unsubEsv = subscribeEsvKeyChange(bump);
    const unsubApiBible = subscribeApiBibleChange(bump);
    return () => {
      unsubEsv();
      unsubApiBible();
    };
  }, []);

  const bookMeta = getBookApiMeta(bookId);
  const builtinMeta = getBuiltinTranslationMeta(normTrans);
  const apiBibleId = extractApiBibleId(rawTrans);

  const isOtOnlyOnNt = Boolean(
    builtinMeta?.otOnly && bookMeta && bookMeta.testament === 'NT',
  );

  const readSyncCache = (): {
    verses: Record<string, string>;
    subtitle: string | null;
    attribution: string | null;
  } | null => {
    if (!bookId || isOtOnlyOnNt) return null;
    if (normTrans === 'esv') {
      const hit = getCachedEsvChapter(bookId, targetChapter);
      return hit ? { verses: hit, subtitle: null, attribution: null } : null;
    }
    if (apiBibleId) {
      return null;
    }
    if (builtinMeta?.provider === 'labs_bible') {
      const hit = getCachedLiveChapter('net', bookId, targetChapter);
      return hit ? { verses: hit.verses, subtitle: hit.subtitle, attribution: null } : null;
    }
    const upstream = builtinMeta?.upstreamId ?? 'BSB';
    const hit = getCachedLiveChapter(`helloao:${upstream}`, bookId, targetChapter);
    return hit ? { verses: hit.verses, subtitle: hit.subtitle, attribution: null } : null;
  };

  const initialHit = readSyncCache();

  const [chapters, setChapters] = useState<Record<string, Record<string, string>> | null>(() =>
    initialHit ? { [String(targetChapter)]: initialHit.verses } : null,
  );
  const [subtitle, setSubtitle] = useState<string | null>(() => initialHit?.subtitle ?? null);
  const [dynamicAttribution, setDynamicAttribution] = useState<string | null>(
    () => initialHit?.attribution ?? null,
  );
  const [missingByokProvider, setMissingByokProvider] = useState<'esv' | 'apibible' | null>(null);
  const [loading, setLoading] = useState<boolean>(
    () => Boolean(bookId && !isOtOnlyOnNt && !initialHit),
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!bookId) {
      setChapters(null);
      setSubtitle(null);
      setDynamicAttribution(null);
      setMissingByokProvider(null);
      setLoading(false);
      setError(null);
      return;
    }

    if (isOtOnlyOnNt) {
      setChapters(null);
      setSubtitle(null);
      setDynamicAttribution(null);
      setMissingByokProvider(null);
      setLoading(false);
      setError(
        'LXX2012 (Septuagint) covers the 39 Old Testament books. Switch to Berean Standard Bible (BSB) or another NT translation to read this New Testament book.',
      );
      return;
    }

    const syncHit = readSyncCache();
    if (syncHit) {
      setChapters({ [String(targetChapter)]: syncHit.verses });
      setSubtitle(syncHit.subtitle);
      setDynamicAttribution(syncHit.attribution);
      setMissingByokProvider(null);
      setLoading(false);
      setError(null);
      return;
    }

    let cancelled = false;
    setChapters(null);
    setSubtitle(null);
    setDynamicAttribution(null);
    setMissingByokProvider(null);
    setLoading(true);
    setError(null);

    const run = async () => {
      if (normTrans === 'esv') {
        const esvKey = getStoredEsvApiKey();
        if (!esvKey) {
          if (!cancelled) {
            setMissingByokProvider('esv');
            setLoading(false);
            setError('Connect your personal Crossway ESV API key to read ESV live.');
            requestOpenEsvModal();
          }
          return;
        }
        const verses = await fetchEsvChapter(bookId, targetChapter, esvKey);
        if (!cancelled) {
          setChapters({ [String(targetChapter)]: verses });
          setLoading(false);
        }
        return;
      }

      if (apiBibleId) {
        const apiBibleKey = getStoredApiBibleKey();
        if (!apiBibleKey) {
          if (!cancelled) {
            setMissingByokProvider('apibible');
            setLoading(false);
            setError('Connect your personal API.Bible Starter key to read this translation.');
            requestOpenEsvModal();
          }
          return;
        }
        const res = await fetchApiBibleChapter(apiBibleId, bookId, targetChapter, apiBibleKey);
        if (!cancelled) {
          setChapters({ [String(targetChapter)]: res.verses });
          setDynamicAttribution(res.copyright);
          setLoading(false);
        }
        return;
      }

      if (builtinMeta?.provider === 'labs_bible') {
        const res = await fetchNetBibleChapter(bookId, targetChapter);
        if (!cancelled) {
          setChapters({ [String(targetChapter)]: res.verses });
          setSubtitle(res.subtitle);
          setLoading(false);
        }
        return;
      }

      const upstreamId = builtinMeta?.upstreamId ?? 'BSB';
      const res = await fetchHelloAoChapter(upstreamId, bookId, targetChapter);
      if (!cancelled) {
        setChapters({ [String(targetChapter)]: res.verses });
        setSubtitle(res.subtitle);
        setLoading(false);
      }
    };

    run().catch((err: unknown) => {
      if (!cancelled) {
        if (err instanceof EsvApiError && err.isAuthError) {
          setMissingByokProvider('esv');
        }
        setError(err instanceof Error ? err.message : 'Unable to load chapter text');
        setChapters(null);
        setLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [bookId, rawTrans, normTrans, targetChapter, isOtOnlyOnNt, apiBibleId, keyRevision, reloadCounter]);

  return {
    chapters,
    subtitle,
    dynamicAttribution,
    otOnlyUnavailable: isOtOnlyOnNt,
    missingByokProvider,
    loading,
    error,
    reload: () => setReloadCounter((n) => n + 1),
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
      : 1;

  const hasCachedTarget = (id: string | null): boolean => {
    if (!id) return false;
    const cached = originalBookCache.get(id);
    return Boolean(cached && cached[String(targetChapter)]);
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
    if (cached && cached[String(targetChapter)]) {
      setChapters(cached);
      setLoading(false);
      setError(null);
      return;
    }

    let cancelled = false;
    setChapters(cached ?? null);
    setLoading(true);
    setError(null);

    fetchOriginalChapterText(bookId, targetChapter)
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
