import { useEffect, useMemo, useState } from 'react';
import { useLanguage, type Lang } from '../i18n';

export interface LexiconEntry {
  strongs: string;        // e.g. "G1057"
  language: 'Hebrew' | 'Aramaic' | 'Greek';
  lemma: string;          // e.g. "Γαλιλαῖος"
  translit: string;       // e.g. "Galilaios"
  pronunciation?: string; // e.g. "gal-ee-lah'-yos"
  partOfSpeech?: string;  // e.g. "Adjective / Proper Noun"
  shortDef: string;       // Crisp 1-line meaning, e.g. "Galilean; belonging to Galilee"
  fullDef: string;        // Clear, readable plain-English definition & semantic range (HTML stripped cleanly!)
  derivation?: string;    // Root / etymology note when available
}

export type LexiconShard = Record<string, LexiconEntry>;

export interface SpanishLexiconGloss {
  shortDef: string;
  glosses: string[];
}

export type SpanishLexiconShard = Record<string, SpanishLexiconGloss>;

const STRONGS_CLEAN_RE = /^(?:STRONGS?\s*:?\s*)?([HG])?0*(\d+)[A-Z]*$/i;

/**
 * Normalize a Strong's concordance code into canonical padded form
 * (e.g. "G1057", "G01057", "1057" -> "G1057"; "H216", "H00216" -> "H0216").
 */
export function normalizeStrongs(
  code?: string | null,
  defaultPrefix: 'H' | 'G' = 'G'
): string {
  if (!code) return '';
  const trimmed = code.trim();
  if (!trimmed) return '';
  const match = STRONGS_CLEAN_RE.exec(trimmed);
  if (!match) return '';

  const prefix = (match[1]?.toUpperCase() as 'H' | 'G' | undefined) ?? defaultPrefix;
  const num = Number.parseInt(match[2], 10);
  if (!Number.isFinite(num) || num <= 0) return '';

  const padded = String(num).padStart(4, '0');
  return `${prefix}${padded}`;
}

function getShardKey(canonicalCode: string): string {
  const prefix = canonicalCode[0];
  const num = Number.parseInt(canonicalCode.slice(1), 10);
  const bucket = Math.floor(num / 1000) % 10;
  return `${prefix}${bucket}`;
}

function getBaseLexiconUrl(): string {
  const base = import.meta.env.BASE_URL || '/';
  return `${base.endsWith('/') ? base : `${base}/`}lexicon`;
}

function getBaseSpanishLexiconUrl(): string {
  const base = import.meta.env.BASE_URL || '/';
  return `${base.endsWith('/') ? base : `${base}/`}lexicon-es`;
}

// Module-level shard cache & in-flight request deduplication
const shardCache = new Map<string, LexiconShard>();
const shardInFlight = new Map<string, Promise<LexiconShard>>();

const esShardCache = new Map<string, SpanishLexiconShard>();
const esShardInFlight = new Map<string, Promise<SpanishLexiconShard>>();

async function loadLexiconShard(shardKey: string): Promise<LexiconShard> {
  const cached = shardCache.get(shardKey);
  if (cached) return cached;

  const pending = shardInFlight.get(shardKey);
  if (pending) return pending;

  const url = `${getBaseLexiconUrl()}/${shardKey}.json`;
  const promise = fetch(url)
    .then(async (res) => {
      if (!res.ok) {
        throw new Error(`Failed to load lexicon shard ${shardKey} (${res.status})`);
      }
      const data = (await res.json()) as LexiconShard;
      shardCache.set(shardKey, data);
      return data;
    })
    .finally(() => {
      shardInFlight.delete(shardKey);
    });

  shardInFlight.set(shardKey, promise);
  return promise;
}

async function loadSpanishLexiconShard(shardKey: string): Promise<SpanishLexiconShard> {
  const cached = esShardCache.get(shardKey);
  if (cached) return cached;

  const pending = esShardInFlight.get(shardKey);
  if (pending) return pending;

  const url = `${getBaseSpanishLexiconUrl()}/${shardKey}.json`;
  const promise = fetch(url)
    .then(async (res) => {
      if (!res.ok) {
        const empty: SpanishLexiconShard = {};
        esShardCache.set(shardKey, empty);
        return empty;
      }
      const data = (await res.json()) as SpanishLexiconShard;
      esShardCache.set(shardKey, data ?? {});
      return data ?? {};
    })
    .catch(() => {
      const empty: SpanishLexiconShard = {};
      esShardCache.set(shardKey, empty);
      return empty;
    })
    .finally(() => {
      esShardInFlight.delete(shardKey);
    });

  esShardInFlight.set(shardKey, promise);
  return promise;
}

function getCachedEntrySync(strongs?: string | null): LexiconEntry | null {
  if (!strongs) return null;
  const hasExplicitPrefix = /^\s*(?:STRONGS?\s*:?\s*)?[HG]/i.test(strongs);
  const primaryCode = normalizeStrongs(strongs, 'G');
  if (!primaryCode) return null;

  const primaryShard = shardCache.get(getShardKey(primaryCode));
  if (primaryShard?.[primaryCode]) {
    return primaryShard[primaryCode];
  }

  if (!hasExplicitPrefix) {
    const hebrewFallback = normalizeStrongs(strongs, 'H');
    if (hebrewFallback) {
      const hebrewShard = shardCache.get(getShardKey(hebrewFallback));
      if (hebrewShard?.[hebrewFallback]) {
        return hebrewShard[hebrewFallback];
      }
    }
  }

  return null;
}

function getCachedSpanishGlossSync(strongs?: string | null): SpanishLexiconGloss | null {
  if (!strongs) return null;
  const hasExplicitPrefix = /^\s*(?:STRONGS?\s*:?\s*)?[HG]/i.test(strongs);
  const primaryCode = normalizeStrongs(strongs, 'G');
  if (!primaryCode) return null;

  const primaryShard = esShardCache.get(getShardKey(primaryCode));
  if (primaryShard?.[primaryCode]) {
    return primaryShard[primaryCode];
  }

  if (!hasExplicitPrefix) {
    const hebrewFallback = normalizeStrongs(strongs, 'H');
    if (hebrewFallback) {
      const hebrewShard = esShardCache.get(getShardKey(hebrewFallback));
      if (hebrewShard?.[hebrewFallback]) {
        return hebrewShard[hebrewFallback];
      }
    }
  }

  return null;
}

/**
 * Load Spanish glosses & short definitions for a batch of Strong's codes.
 * Deduplicates shard fetches and fails gracefully to `{}` if any shard is missing.
 */
export async function loadSpanishGlossesForStrongs(
  codes: string[]
): Promise<Record<string, SpanishLexiconGloss>> {
  if (!codes || codes.length === 0) return {};

  const shardKeys = new Set<string>();
  const lookups: Array<{ primary: string; hebrewFallback: string | null }> = [];

  for (const raw of codes) {
    if (!raw) continue;
    const hasExplicitPrefix = /^\s*(?:STRONGS?\s*:?\s*)?[HG]/i.test(raw);
    const primary = normalizeStrongs(raw, 'G');
    if (!primary) continue;
    shardKeys.add(getShardKey(primary));

    let hebrewFallback: string | null = null;
    if (!hasExplicitPrefix) {
      const h = normalizeStrongs(raw, 'H');
      if (h) {
        hebrewFallback = h;
        shardKeys.add(getShardKey(h));
      }
    }
    lookups.push({ primary, hebrewFallback });
  }

  if (shardKeys.size === 0) return {};

  const shardEntries = await Promise.all(
    Array.from(shardKeys).map(async (key) => [key, await loadSpanishLexiconShard(key)] as const)
  );
  const loadedShards = new Map<string, SpanishLexiconShard>(shardEntries);

  const result: Record<string, SpanishLexiconGloss> = {};
  for (const { primary, hebrewFallback } of lookups) {
    const primaryShard = loadedShards.get(getShardKey(primary));
    const hit = primaryShard?.[primary];
    if (hit) {
      result[primary] = hit;
      continue;
    }
    if (hebrewFallback) {
      const hShard = loadedShards.get(getShardKey(hebrewFallback));
      const hHit = hShard?.[hebrewFallback];
      if (hHit) {
        result[hebrewFallback] = hHit;
      }
    }
  }

  return result;
}

/**
 * Fetch a single Strong's lexicon entry, caching its shard in memory.
 */
export async function fetchLexiconEntry(strongs: string): Promise<LexiconEntry | null> {
  if (!strongs) return null;
  const hasExplicitPrefix = /^\s*(?:STRONGS?\s*:?\s*)?[HG]/i.test(strongs);
  const canonical = normalizeStrongs(strongs, 'G');
  if (!canonical) return null;

  try {
    const shard = await loadLexiconShard(getShardKey(canonical));
    if (shard[canonical]) {
      return shard[canonical];
    }

    // If caller passed a bare number like "1057" and it wasn't found under G, try H
    if (!hasExplicitPrefix) {
      const hebrewCode = normalizeStrongs(strongs, 'H');
      if (hebrewCode) {
        const hShard = await loadLexiconShard(getShardKey(hebrewCode));
        return hShard[hebrewCode] ?? null;
      }
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * React hook returning `{ entry, loading }` for a Strong's code with instant
 * synchronous reads once its shard is cached.
 * When UI language is `'es'`, overlays `entry.shortDef` with the Spanish `shortDef`
 * when available (falling back to English).
 */
export function useLexiconEntry(
  strongs?: string | null,
  langOverride?: Lang
): {
  entry: LexiconEntry | null;
  loading: boolean;
} {
  const { lang: ctxLang } = useLanguage();
  const effectiveLang = langOverride ?? ctxLang;

  const [baseEntry, setBaseEntry] = useState<LexiconEntry | null>(() => getCachedEntrySync(strongs));
  const [esGloss, setEsGloss] = useState<SpanishLexiconGloss | null>(() =>
    effectiveLang === 'es' ? getCachedSpanishGlossSync(strongs) : null
  );
  const [loading, setLoading] = useState<boolean>(() => {
    if (!strongs || !normalizeStrongs(strongs)) return false;
    return getCachedEntrySync(strongs) === null;
  });

  useEffect(() => {
    if (!strongs || !normalizeStrongs(strongs)) {
      setBaseEntry(null);
      setLoading(false);
      return;
    }

    const syncHit = getCachedEntrySync(strongs);
    if (syncHit) {
      setBaseEntry(syncHit);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    fetchLexiconEntry(strongs)
      .then((result) => {
        if (!cancelled) {
          setBaseEntry(result);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setBaseEntry(null);
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [strongs]);

  useEffect(() => {
    if (effectiveLang !== 'es' || !strongs || !normalizeStrongs(strongs)) {
      setEsGloss(null);
      return;
    }

    const syncEs = getCachedSpanishGlossSync(strongs);
    if (syncEs) {
      setEsGloss(syncEs);
      return;
    }

    let cancelled = false;
    loadSpanishGlossesForStrongs([strongs])
      .then((map) => {
        if (cancelled) return;
        const primary = normalizeStrongs(strongs, 'G');
        const hFallback = normalizeStrongs(strongs, 'H');
        setEsGloss(map[primary] ?? map[hFallback] ?? null);
      })
      .catch(() => {
        if (!cancelled) setEsGloss(null);
      });

    return () => {
      cancelled = true;
    };
  }, [strongs, effectiveLang]);

  const entry = useMemo<LexiconEntry | null>(() => {
    if (!baseEntry) return null;
    if (effectiveLang === 'es' && esGloss?.shortDef?.trim()) {
      return {
        ...baseEntry,
        shortDef: esGloss.shortDef.trim(),
      };
    }
    return baseEntry;
  }, [baseEntry, effectiveLang, esGloss]);

  return { entry, loading };
}
