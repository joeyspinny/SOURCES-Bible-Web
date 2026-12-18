import { normalizeStrongs, type SpanishLexiconGloss } from '../hooks/useLexicon';

export interface UnicodeToken {
  text: string;
  isWord: boolean;
  clean: string;
  tokenIdx: number;
}

export interface JitSpanishAlignWordInput {
  index: number;
  orig: string;
  strongs?: string;
  gloss?: string;
}

export interface JitSpanishAlignRequest {
  translationId: string;
  bookId: string;
  chapter: number | string;
  verse: number | string;
  verseText: string;
  words: JitSpanishAlignWordInput[];
}

export interface JitSpanishAlignResponse {
  ok: boolean;
  cached?: boolean;
  alignments: Record<string, string[]>;
  reason?: string;
}

export const SPANISH_STOP_WORDS = new Set([
  'a',
  'al',
  'ante',
  'bajo',
  'como',
  'con',
  'contra',
  'cual',
  'cuando',
  'de',
  'del',
  'desde',
  'donde',
  'e',
  'el',
  'ella',
  'ellas',
  'ellos',
  'en',
  'entre',
  'era',
  'eran',
  'es',
  'esa',
  'esas',
  'ese',
  'eso',
  'esos',
  'esta',
  'estan',
  'estas',
  'este',
  'esto',
  'estos',
  'fue',
  'fueron',
  'ha',
  'habia',
  'hacia',
  'han',
  'hasta',
  'hay',
  'la',
  'las',
  'le',
  'les',
  'lo',
  'los',
  'mas',
  'me',
  'mi',
  'mis',
  'muy',
  'ni',
  'no',
  'nos',
  'o',
  'os',
  'para',
  'pero',
  'por',
  'porque',
  'que',
  'quien',
  'quienes',
  'se',
  'sea',
  'ser',
  'si',
  'sin',
  'sobre',
  'son',
  'su',
  'sus',
  'te',
  'ti',
  'tu',
  'tus',
  'u',
  'un',
  'una',
  'unas',
  'uno',
  'unos',
  'y',
  'ya',
  'yo',
]);

const UNICODE_WORD_RE = /([\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*)/gu;

/**
 * Lowercase + NFD accent strip, keeping Unicode letters and digits.
 */
export function normalizeSpanishToken(str: string): string {
  if (!str) return '';
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
}

/**
 * Tokenize text into word and non-word segments using Unicode letters/digits
 * so accented Spanish words (e.g. `creó`, `espíritu`, `niño`) are never split.
 */
export function tokenizeUnicodeText(text: string): UnicodeToken[] {
  const tokens: UnicodeToken[] = [];
  if (!text) return tokens;

  const regex = new RegExp(UNICODE_WORD_RE.source, 'gu');
  let lastIndex = 0;
  let wordCounter = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({
        text: text.slice(lastIndex, match.index),
        isWord: false,
        clean: '',
        tokenIdx: -1,
      });
    }
    const rawWord = match[0];
    tokens.push({
      text: rawWord,
      isWord: true,
      clean: normalizeSpanishToken(rawWord),
      tokenIdx: wordCounter,
    });
    wordCounter += 1;
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push({
      text: text.slice(lastIndex),
      isWord: false,
      clean: '',
      tokenIdx: -1,
    });
  }

  return tokens;
}

function lookupEsLexiconEntry(
  strongs: string | undefined,
  esLexicon: Record<string, SpanishLexiconGloss>,
): SpanishLexiconGloss | undefined {
  if (!strongs) return undefined;
  const trimmed = strongs.trim();
  if (!trimmed) return undefined;
  if (esLexicon[trimmed]) return esLexicon[trimmed];

  const hasExplicitPrefix = /^\s*(?:STRONGS?\s*:?\s*)?[HG]/i.test(trimmed);
  const primary = normalizeStrongs(trimmed, 'G');
  if (primary && esLexicon[primary]) return esLexicon[primary];

  if (!hasExplicitPrefix) {
    const hCode = normalizeStrongs(trimmed, 'H');
    if (hCode && esLexicon[hCode]) return esLexicon[hCode];
  }
  return undefined;
}

/**
 * Match Spanish tokens in `verseText` against a Strong's entry's `glosses` and `shortDef`
 * using accent-folded exact match and Spanish verb/noun stem/prefix match (len >= 4),
 * skipping Spanish stop-words.
 */
export function matchSpanishWordByStrongs(
  verseText: string,
  word: { strongs?: string; gloss?: string },
  esLexicon: Record<string, SpanishLexiconGloss>,
  usedIndices?: Set<number>,
): string[] {
  if (!verseText) return [];
  const esEntry = lookupEsLexiconEntry(word.strongs, esLexicon);
  if (!esEntry) return [];

  const exactCandidates = new Set<string>();
  const stemCandidates = new Set<string>();

  for (const g of esEntry.glosses ?? []) {
    if (!g) continue;
    const normFull = normalizeSpanishToken(g);
    if (normFull && !SPANISH_STOP_WORDS.has(normFull)) {
      exactCandidates.add(normFull);
      if (normFull.length >= 4) stemCandidates.add(normFull);
    }
    for (const part of tokenizeUnicodeText(g)) {
      if (!part.isWord || !part.clean || SPANISH_STOP_WORDS.has(part.clean)) continue;
      if (part.clean.length >= 2) exactCandidates.add(part.clean);
      if (part.clean.length >= 4) stemCandidates.add(part.clean);
    }
  }

  if (esEntry.shortDef) {
    const cleanedDef = esEntry.shortDef
      .replace(/\[[^\]]*\]/g, ' ')
      .replace(/\([^)]*\)/g, ' ');
    for (const part of tokenizeUnicodeText(cleanedDef)) {
      if (!part.isWord || !part.clean || SPANISH_STOP_WORDS.has(part.clean)) continue;
      if (part.clean.length >= 3) exactCandidates.add(part.clean);
      if (part.clean.length >= 4) stemCandidates.add(part.clean);
    }
  }

  if (exactCandidates.size === 0 && stemCandidates.size === 0) return [];

  const tokens = tokenizeUnicodeText(verseText);
  const exactHits: string[] = [];
  const seenText = new Set<string>();

  for (const tok of tokens) {
    if (!tok.isWord || !tok.clean) continue;
    if (usedIndices?.has(tok.tokenIdx)) continue;
    if (SPANISH_STOP_WORDS.has(tok.clean)) continue;

    if (exactCandidates.has(tok.clean)) {
      if (!seenText.has(tok.text)) {
        seenText.add(tok.text);
        exactHits.push(tok.text);
      }
    }
  }

  if (exactHits.length > 0) return exactHits;

  const stemHits: string[] = [];
  for (const tok of tokens) {
    if (!tok.isWord || tok.clean.length < 4) continue;
    if (usedIndices?.has(tok.tokenIdx)) continue;
    if (SPANISH_STOP_WORDS.has(tok.clean)) continue;

    const tokPrefix = tok.clean.slice(0, 4);
    let matched = false;
    for (const cand of stemCandidates) {
      if (cand.length < 4) continue;
      if (tokPrefix === cand.slice(0, 4)) {
        matched = true;
        break;
      }
    }
    if (matched && !seenText.has(tok.text)) {
      seenText.add(tok.text);
      stemHits.push(tok.text);
    }
  }

  return stemHits;
}

const jitMemoryCache = new Map<string, Record<string, string[]>>();
const jitInFlight = new Map<string, Promise<Record<string, string[]>>>();

function buildJitCacheKey(
  translationId: string,
  bookId: string,
  chapter: number | string,
  verse: number | string,
): string {
  return `sb.align.es.v1:${translationId}:${bookId}:${chapter}:${verse}`;
}

export function getCachedJitSpanishAlignment(
  translationId: string,
  bookId: string,
  chapter: number | string,
  verse: number | string,
): Record<string, string[]> | null {
  const key = buildJitCacheKey(translationId, bookId, chapter, verse);
  const mem = jitMemoryCache.get(key);
  if (mem) return mem;

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, string[]>;
        if (parsed && typeof parsed === 'object') {
          jitMemoryCache.set(key, parsed);
          return parsed;
        }
      }
    } catch {
      /* ignore storage errors */
    }
  }
  return null;
}

/**
 * Fetch JIT Spanish word alignments from `POST /api/align-es`, backed by
 * in-memory and localStorage cache (`sb.align.es.v1:<t>:<book>:<ch>:<v>`).
 * Fails silently to `{}` when offline, unconfigured, or on error.
 */
export async function fetchJitSpanishAlignment(
  req: JitSpanishAlignRequest,
): Promise<Record<string, string[]>> {
  if (!req.verseText || !req.words || req.words.length === 0) return {};

  const cacheKey = buildJitCacheKey(req.translationId, req.bookId, req.chapter, req.verse);
  const cached = getCachedJitSpanishAlignment(
    req.translationId,
    req.bookId,
    req.chapter,
    req.verse,
  );
  if (cached) return cached;

  const pending = jitInFlight.get(cacheKey);
  if (pending) return pending;

  const promise = (async () => {
    try {
      const res = await fetch('/api/align-es', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(req),
      });
      if (!res.ok) return {};
      const data = (await res.json()) as JitSpanishAlignResponse;
      if (!data?.ok || !data.alignments || typeof data.alignments !== 'object') {
        return {};
      }
      const alignments = data.alignments;
      if (Object.keys(alignments).length > 0) {
        jitMemoryCache.set(cacheKey, alignments);
        if (typeof window !== 'undefined' && window.localStorage) {
          try {
            window.localStorage.setItem(cacheKey, JSON.stringify(alignments));
          } catch {
            /* ignore quota errors */
          }
        }
      }
      return alignments;
    } catch {
      return {};
    } finally {
      jitInFlight.delete(cacheKey);
    }
  })();

  jitInFlight.set(cacheKey, promise);
  return promise;
}
