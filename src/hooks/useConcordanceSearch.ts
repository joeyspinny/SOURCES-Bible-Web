import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchLexiconEntry, normalizeStrongs, type LexiconEntry } from './useLexicon';
import { fetchHelloAoChapter } from '../utils/liveBibleApi';
import type { ConcordanceTargetSpec } from '../utils/concordanceWordMatch';

export type ConcordanceMode = 'all' | 'english' | 'hebrew' | 'greek' | 'strongs';

export interface SearchIndexBookMeta {
  idx: number;
  id: string;
  name: string;
  abbr: string;
  testament: 'OT' | 'NT';
  category: string;
}

export interface SearchIndexMeta {
  books: SearchIndexBookMeta[];
  totalVerses: number;
  indexedEnglishWords: number;
  indexedStrongsCount: number;
  indexedHebrewKeys?: number;
  indexedGreekKeys?: number;
}

export interface LemmaMeta {
  strongs: string;
  orig: string;
  ancient: string;
  translit: string;
  gloss: string;
  count: number;
  verseCount: number;
}

export interface CandidateLemma {
  strongs: string;
  orig: string;
  translit: string;
  gloss: string;
  count: number;
}

export interface RelatedRootChip {
  strongs: string;
  orig: string;
  translit: string;
  gloss: string;
  count: number;
  language: 'Hebrew' | 'Greek';
}

export interface BookDistributionItem {
  bookIdx: number;
  bookId: string;
  name: string;
  abbr: string;
  testament: 'OT' | 'NT';
  category: string;
  count: number;
}

export type CanonicalBucketId =
  | 'torah'
  | 'history'
  | 'wisdom'
  | 'prophets'
  | 'gospels'
  | 'epistles';

export interface CanonicalSparkBucket {
  id: CanonicalBucketId;
  label: string;
  count: number;
  percentage: number;
  booksCount: number;
}

export interface MatchedRange {
  start: number;
  end: number;
}

export interface ConcordanceVerseResult {
  bookIdx: number;
  bookId: string;
  bookName: string;
  bookAbbr: string;
  testament: 'OT' | 'NT';
  chapter: number;
  verse: number;
  ref: string;
  text: string;
  matchRanges: MatchedRange[];
  originalMatch?: {
    orig: string;
    translit: string;
    gloss: string;
  };
}

export interface UseConcordanceSearchOptions {
  mode: ConcordanceMode;
  translationId?: string;
  bookFilter?: string | null;
  testamentFilter?: 'all' | 'OT' | 'NT';
  selectedStrongsOverride?: string | null;
  pageSize?: number;
}

export interface UseConcordanceSearchResult {
  loading: boolean;
  hydratingMore: boolean;
  error: string | null;
  resolvedKind: 'idle' | 'english' | 'strongs';
  activeLabel: string | null;
  totalCount: number;
  occurrenceCount: number;
  isTruncated: boolean;
  filteredCount: number;
  hasMore: boolean;
  lemmaMeta: LemmaMeta | null;
  lexiconEntry: LexiconEntry | null;
  lexiconLoading: boolean;
  candidateLemmas: CandidateLemma[];
  relatedRoots: RelatedRootChip[];
  translitAlternatives: CandidateLemma[];
  bookCounts: BookDistributionItem[];
  countsByBook: Record<string, number> | null;
  canonicalBuckets: CanonicalSparkBucket[];
  suggestions: string[];
  results: ConcordanceVerseResult[];
  loadMore: () => void;
  meta: SearchIndexMeta | null;
  activeWordToken: string | null;
  activeTargetSpec: ConcordanceTargetSpec | null;
  getHitsForBook: (bookId: string) => Array<{ chapter: number; verse: number }>;
}

type HitTuple = [number, number, number]; // [bookIdx, chapter, verse]
type CountPair = [number, number]; // [bookIdx, count]

type EnShardEntry =
  | HitTuple[]
  | {
      truncatedTotal: number;
      hits: HitTuple[];
      countsByBook?: CountPair[];
    };

interface StrongsShardEntry {
  orig: string;
  ancient: string;
  translit: string;
  gloss: string;
  count: number;
  countsByBook?: CountPair[];
  hits: HitTuple[];
}

interface ScriptLookupTable {
  byScript: Record<string, string[]>;
  byTranslit: Record<string, string[]>;
}

interface EnRootsFile {
  words: Record<string, string[]>;
  roots: Record<string, [string, string, string, number]>;
}

interface OriginalWordLite {
  orig: string;
  ancient: string;
  translit: string;
  gloss: string;
  strongs?: string;
}

interface OriginalVerseLite {
  words?: OriginalWordLite[];
}

const DEFAULT_PAGE_SIZE = 30;
const HEBREW_CHAR_RE = /[\u0590-\u05FF]/;
const GREEK_CHAR_RE = /[\u0370-\u03FF\u1F00-\u1FFF]/;
const STRONGS_QUERY_RE = /^[hgHG]\s*0*(\d{1,4})[a-zA-Z]?$/;
const HEBREW_PREFIXES = ['ב', 'ה', 'ו', 'כ', 'ל', 'מ', 'ש'];

const CANONICAL_BUCKETS: Array<{ id: CanonicalBucketId; label: string }> = [
  { id: 'torah', label: 'Torah' },
  { id: 'history', label: 'History' },
  { id: 'wisdom', label: 'Wisdom' },
  { id: 'prophets', label: 'Prophets' },
  { id: 'gospels', label: 'Gospels' },
  { id: 'epistles', label: 'Epistles' },
];

const GLOSS_STOPWORDS = new Set([
  'a', 'an', 'the', 'of', 'in', 'to', 'for', 'and', 'or', 'by', 'with',
  'from', 'at', 'on', 'as', 'is', 'be', 'that', 'this', 'it', 'he', 'she',
  'they', 'his', 'her', 'their', 'my', 'your', 'our', 'obj', 'marker', 'lit',
  'one', 'who', 'which', 'unto', 'into', 'upon',
]);

// Module-level caches & in-flight deduplication
let metaCache: SearchIndexMeta | null = null;
let metaInFlight: Promise<SearchIndexMeta> | null = null;

let hebrewLookupCache: ScriptLookupTable | null = null;
let hebrewLookupInFlight: Promise<ScriptLookupTable> | null = null;

let greekLookupCache: ScriptLookupTable | null = null;
let greekLookupInFlight: Promise<ScriptLookupTable> | null = null;

let enRootsCache: EnRootsFile | null = null;
let enRootsInFlight: Promise<EnRootsFile> | null = null;

const enShardCache = new Map<string, Record<string, EnShardEntry>>();
const enShardInFlight = new Map<string, Promise<Record<string, EnShardEntry>>>();

const strongsShardCache = new Map<string, Record<string, StrongsShardEntry>>();
const strongsShardInFlight = new Map<string, Promise<Record<string, StrongsShardEntry>>>();

const originalBookCache = new Map<string, Record<string, Record<string, OriginalVerseLite>>>();
const originalChapterInFlight = new Map<string, Promise<Record<string, OriginalVerseLite>>>();

function getSearchIndexBaseUrl(): string {
  const base = import.meta.env.BASE_URL || '/';
  return `${base.endsWith('/') ? base : `${base}/`}search-index`;
}

function getBibleTextBaseUrl(): string {
  const base = import.meta.env.BASE_URL || '/';
  return `${base.endsWith('/') ? base : `${base}/`}bible-text`;
}

export function normalizeEnglishWord(raw?: string): string {
  if (!raw) return '';
  return raw
    .trim()
    .replace(/['’]s?$/i, '')
    .replace(/['’]/g, '')
    .replace(/[^a-zA-Z]/g, '')
    .toLowerCase();
}

export function extractEnglishWords(raw?: string): string[] {
  if (!raw) return [];
  const parts = raw.trim().split(/[^A-Za-z'’]+/);
  const seen = new Set<string>();
  const words: string[] = [];
  for (const part of parts) {
    const norm = normalizeEnglishWord(part);
    if (norm && !seen.has(norm)) {
      seen.add(norm);
      words.push(norm);
    }
  }
  return words;
}

export function extractOrderedEnglishWords(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .trim()
    .split(/[^A-Za-z'’]+/)
    .map((p) => normalizeEnglishWord(p))
    .filter(Boolean);
}

export function stripHebrewMarks(raw: string): string {
  let out = '';
  for (const ch of raw) {
    if (ch >= '\u05D0' && ch <= '\u05EA') {
      out += ch;
    }
  }
  return out;
}

export function normalizeGreekScript(raw: string): string {
  const nfd = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return nfd
    .toLowerCase()
    .replace(/ς/g, 'σ')
    .replace(/ϲ/g, 'σ')
    .replace(/[^α-ω]/g, '');
}

export function normalizeTranslit(raw: string): string {
  const nfd = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return nfd.toLowerCase().replace(/[^a-z]/g, '');
}

export function normalizeStrongsInput(raw?: string | null): string {
  if (!raw) return '';
  const cleaned = raw.trim().replace(/\s+/g, '');
  const m = STRONGS_QUERY_RE.exec(cleaned);
  if (!m) return '';
  const prefix = cleaned[0].toUpperCase();
  const num = Number.parseInt(m[1], 10);
  if (!Number.isFinite(num) || num <= 0) return '';
  return `${prefix}${String(num).padStart(4, '0')}`;
}

function getStrongsShardKey(code: string): string {
  const m = /^([HG])(\d)/.exec(code);
  return m ? `${m[1]}${m[2]}` : 'other';
}

function categoryToBucket(category: string): CanonicalBucketId {
  switch (category) {
    case 'Pentateuch':
      return 'torah';
    case 'Historical':
      return 'history';
    case 'Wisdom & Poetry':
      return 'wisdom';
    case 'Major Prophets':
    case 'Minor Prophets':
      return 'prophets';
    case 'Gospels':
    case 'Acts':
      return 'gospels';
    default:
      return 'epistles';
  }
}

async function fetchMeta(): Promise<SearchIndexMeta> {
  if (metaCache) return metaCache;
  if (metaInFlight) return metaInFlight;

  const url = `${getSearchIndexBaseUrl()}/meta.json`;
  metaInFlight = fetch(url)
    .then(async (res) => {
      if (!res.ok) throw new Error(`Failed to load concordance metadata (${res.status})`);
      const data = (await res.json()) as SearchIndexMeta;
      metaCache = data;
      return data;
    })
    .finally(() => {
      metaInFlight = null;
    });

  return metaInFlight;
}

async function fetchHebrewLookup(): Promise<ScriptLookupTable> {
  if (hebrewLookupCache) return hebrewLookupCache;
  if (hebrewLookupInFlight) return hebrewLookupInFlight;

  const url = `${getSearchIndexBaseUrl()}/hebrew-lookup.json`;
  hebrewLookupInFlight = fetch(url)
    .then(async (res) => {
      if (!res.ok) throw new Error(`Failed to load Hebrew lookup (${res.status})`);
      const data = (await res.json()) as ScriptLookupTable;
      hebrewLookupCache = data;
      return data;
    })
    .finally(() => {
      hebrewLookupInFlight = null;
    });

  return hebrewLookupInFlight;
}

async function fetchGreekLookup(): Promise<ScriptLookupTable> {
  if (greekLookupCache) return greekLookupCache;
  if (greekLookupInFlight) return greekLookupInFlight;

  const url = `${getSearchIndexBaseUrl()}/greek-lookup.json`;
  greekLookupInFlight = fetch(url)
    .then(async (res) => {
      if (!res.ok) throw new Error(`Failed to load Greek lookup (${res.status})`);
      const data = (await res.json()) as ScriptLookupTable;
      greekLookupCache = data;
      return data;
    })
    .finally(() => {
      greekLookupInFlight = null;
    });

  return greekLookupInFlight;
}

async function fetchEnRoots(): Promise<EnRootsFile> {
  if (enRootsCache) return enRootsCache;
  if (enRootsInFlight) return enRootsInFlight;

  const url = `${getSearchIndexBaseUrl()}/en-roots.json`;
  enRootsInFlight = fetch(url)
    .then(async (res) => {
      if (!res.ok) return { words: {}, roots: {} };
      const data = (await res.json()) as EnRootsFile;
      enRootsCache = data;
      return data;
    })
    .catch(() => ({ words: {}, roots: {} }))
    .finally(() => {
      enRootsInFlight = null;
    });

  return enRootsInFlight;
}

async function fetchEnShard(letter: string): Promise<Record<string, EnShardEntry>> {
  const safeLetter = letter.toLowerCase();
  if (!/^[a-z]$/.test(safeLetter)) return {};

  const cached = enShardCache.get(safeLetter);
  if (cached) return cached;

  const existing = enShardInFlight.get(safeLetter);
  if (existing) return existing;

  const url = `${getSearchIndexBaseUrl()}/en/${safeLetter}.json`;
  const promise = fetch(url)
    .then(async (res) => {
      if (!res.ok) {
        throw new Error(`Failed to load English index shard "${safeLetter}" (${res.status})`);
      }
      const data = (await res.json()) as Record<string, EnShardEntry>;
      enShardCache.set(safeLetter, data);
      return data;
    })
    .finally(() => {
      enShardInFlight.delete(safeLetter);
    });

  enShardInFlight.set(safeLetter, promise);
  return promise;
}

async function fetchStrongsShard(shardKey: string): Promise<Record<string, StrongsShardEntry>> {
  const cached = strongsShardCache.get(shardKey);
  if (cached) return cached;

  const existing = strongsShardInFlight.get(shardKey);
  if (existing) return existing;

  const url = `${getSearchIndexBaseUrl()}/strongs/${encodeURIComponent(shardKey)}.json`;
  const promise = fetch(url)
    .then(async (res) => {
      if (!res.ok) {
        throw new Error(`Failed to load Strong's index shard "${shardKey}" (${res.status})`);
      }
      const data = (await res.json()) as Record<string, StrongsShardEntry>;
      strongsShardCache.set(shardKey, data);
      return data;
    })
    .finally(() => {
      strongsShardInFlight.delete(shardKey);
    });

  strongsShardInFlight.set(shardKey, promise);
  return promise;
}

async function fetchStrongsEntries(codes: string[]): Promise<Record<string, StrongsShardEntry>> {
  const uniqueCodes = Array.from(new Set(codes.map((c) => normalizeStrongs(c)).filter(Boolean)));
  if (uniqueCodes.length === 0) return {};
  const shardKeys = Array.from(new Set(uniqueCodes.map(getStrongsShardKey)));
  const shards = await Promise.all(shardKeys.map(fetchStrongsShard));
  const out: Record<string, StrongsShardEntry> = {};
  for (let i = 0; i < shardKeys.length; i += 1) {
    const shard = shards[i];
    for (const code of uniqueCodes) {
      if (shard[code]) {
        out[code] = shard[code];
      }
    }
  }
  return out;
}

async function fetchLiveChapterText(
  bookId: string,
  chapter: number,
  translationId: string,
): Promise<Record<string, string>> {
  const upstreamId = translationId === 'web' ? 'ENGWEBP' : 'BSB';
  try {
    const res = await fetchHelloAoChapter(upstreamId, bookId, chapter);
    return res.verses;
  } catch {
    return {};
  }
}

async function fetchOriginalChapter(
  bookId: string,
  chapter: number,
): Promise<Record<string, OriginalVerseLite>> {
  const chKey = String(chapter);
  const cachedBook = originalBookCache.get(bookId);
  if (cachedBook && cachedBook[chKey]) {
    return cachedBook[chKey];
  }

  const inflightKey = `${bookId}:${chKey}`;
  const existing = originalChapterInFlight.get(inflightKey);
  if (existing) return existing;

  const url = `${getBibleTextBaseUrl()}/original/${encodeURIComponent(bookId)}/${chapter}.json`;
  const promise = fetch(url)
    .then(async (res) => {
      if (!res.ok) {
        return {};
      }
      const data = (await res.json()) as {
        verses?: Record<string, OriginalVerseLite>;
      };
      const verses = data.verses ?? {};
      const prev = originalBookCache.get(bookId) ?? {};
      originalBookCache.set(bookId, { ...prev, [chKey]: verses });
      return verses;
    })
    .catch(() => ({}))
    .finally(() => {
      originalChapterInFlight.delete(inflightKey);
    });

  originalChapterInFlight.set(inflightKey, promise);
  return promise;
}

function unwrapEnHits(entry: EnShardEntry | undefined): {
  hits: HitTuple[];
  totalCount: number;
  isTruncated: boolean;
  countsByBook?: CountPair[];
} {
  if (!entry) {
    return { hits: [], totalCount: 0, isTruncated: false };
  }
  if (Array.isArray(entry)) {
    return { hits: entry, totalCount: entry.length, isTruncated: false };
  }
  return {
    hits: entry.hits ?? [],
    totalCount: entry.truncatedTotal ?? entry.hits?.length ?? 0,
    isTruncated: true,
    countsByBook: entry.countsByBook,
  };
}

function intersectHits(lists: HitTuple[][]): HitTuple[] {
  if (lists.length === 0) return [];
  if (lists.length === 1) return lists[0];

  const sorted = [...lists].sort((a, b) => a.length - b.length);
  const [smallest, ...rest] = sorted;
  const sets = rest.map((list) => new Set(list.map(([b, c, v]) => `${b}:${c}:${v}`)));

  return smallest.filter(([b, c, v]) => {
    const key = `${b}:${c}:${v}`;
    return sets.every((set) => set.has(key));
  });
}

function extractGlossTokens(gloss?: string): string[] {
  if (!gloss) return [];
  const cleaned = gloss.replace(/\[[^\]]*\]|\([^)]*\)/g, ' ');
  const tokens = cleaned.split(/[^A-Za-z'’]+/);
  const result: string[] = [];
  for (const tok of tokens) {
    const norm = normalizeEnglishWord(tok);
    if (norm && norm.length >= 2 && !GLOSS_STOPWORDS.has(norm)) {
      result.push(norm);
    }
  }
  return result;
}

function isTokenMatch(
  normalizedToken: string,
  exactTargets: Set<string>,
  allowInflections: boolean,
): boolean {
  if (!normalizedToken) return false;
  if (exactTargets.has(normalizedToken)) return true;
  if (!allowInflections) return false;

  for (const target of exactTargets) {
    if (target.length < 3) continue;
    if (
      normalizedToken === `${target}s` ||
      normalizedToken === `${target}es` ||
      normalizedToken === `${target}ed` ||
      normalizedToken === `${target}d` ||
      normalizedToken === `${target}ing` ||
      normalizedToken === `${target}eth`
    ) {
      return true;
    }
    if (
      target.length >= 5 &&
      normalizedToken.length >= 4 &&
      (target.startsWith(normalizedToken) || normalizedToken.startsWith(target.slice(0, -1)))
    ) {
      if (Math.abs(target.length - normalizedToken.length) <= 3) {
        return true;
      }
    }
  }
  return false;
}

function findPhraseMatchRanges(text: string, phraseWords: string[]): MatchedRange[] {
  if (!text || phraseWords.length === 0) return [];
  const tokens: Array<{ norm: string; start: number; end: number }> = [];
  const regex = /[A-Za-z]+(?:['’][A-Za-z]+)?/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    tokens.push({
      norm: normalizeEnglishWord(match[0]),
      start: match.index,
      end: match.index + match[0].length,
    });
  }
  const ranges: MatchedRange[] = [];
  for (let i = 0; i <= tokens.length - phraseWords.length; i += 1) {
    let ok = true;
    for (let j = 0; j < phraseWords.length; j += 1) {
      if (tokens[i + j].norm !== phraseWords[j]) {
        ok = false;
        break;
      }
    }
    if (ok) {
      ranges.push({
        start: tokens[i].start,
        end: tokens[i + phraseWords.length - 1].end,
      });
    }
  }
  return ranges;
}

function findMatchRanges(
  text: string,
  targetWords: string[],
  allowInflections: boolean,
  phraseWords?: string[],
): MatchedRange[] {
  if (!text) return [];
  if (phraseWords && phraseWords.length > 1) {
    const phraseRanges = findPhraseMatchRanges(text, phraseWords);
    if (phraseRanges.length > 0) return phraseRanges;
  }
  if (targetWords.length === 0) return [];
  const exactTargets = new Set(targetWords.map((w) => normalizeEnglishWord(w)).filter(Boolean));
  if (exactTargets.size === 0) return [];

  const ranges: MatchedRange[] = [];
  const regex = /[A-Za-z]+(?:['’][A-Za-z]+)?/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const raw = match[0];
    const norm = normalizeEnglishWord(raw);
    if (isTokenMatch(norm, exactTargets, allowInflections)) {
      ranges.push({ start: match.index, end: match.index + raw.length });
    }
  }
  return ranges;
}

function computePrefixSuggestions(
  shard: Record<string, EnShardEntry>,
  word: string,
  limit = 6,
): string[] {
  if (!word || word.length < 2) return [];
  const prefixMatches: Array<{ word: string; count: number }> = [];
  const stem = word.slice(0, Math.min(word.length, 4));
  for (const [candidate, entry] of Object.entries(shard)) {
    if (candidate === word) continue;
    if (candidate.startsWith(word) || (stem.length >= 3 && candidate.startsWith(stem))) {
      const { totalCount } = unwrapEnHits(entry);
      prefixMatches.push({ word: candidate, count: totalCount });
    }
  }
  prefixMatches.sort((a, b) => {
    const aStarts = a.word.startsWith(word) ? 0 : 1;
    const bStarts = b.word.startsWith(word) ? 0 : 1;
    if (aStarts !== bStarts) return aStarts - bStarts;
    return b.count - a.count;
  });
  return prefixMatches.slice(0, limit).map((item) => item.word);
}

function expandTranslitQueries(base: string): string[] {
  if (!base) return [];
  const variants = new Set<string>([base]);
  const swaps: Array<[string, string]> = [
    ['h', 'ch'],
    ['ch', 'h'],
    ['ts', 'tz'],
    ['tz', 'ts'],
    ['k', 'q'],
    ['q', 'k'],
    ['w', 'v'],
    ['v', 'w'],
  ];
  for (const [src, dst] of swaps) {
    if (base.includes(src)) {
      variants.add(base.replace(src, dst));
    }
  }
  return Array.from(variants);
}

function resolveHebrewCodes(table: ScriptLookupTable, rawQuery: string): string[] {
  if (HEBREW_CHAR_RE.test(rawQuery)) {
    const stripped = stripHebrewMarks(rawQuery);
    if (!stripped) return [];
    const direct = table.byScript[stripped];
    if (direct && direct.length > 0) return direct;
    // Fallback: strip leading inseparable Hebrew prefix if present
    if (stripped.length >= 3 && HEBREW_PREFIXES.includes(stripped[0])) {
      const withoutPrefix = table.byScript[stripped.slice(1)];
      if (withoutPrefix && withoutPrefix.length > 0) return withoutPrefix;
    }
    // Prefix scan fallback for partial consonantal typing
    const prefixHits: string[] = [];
    for (const [key, codes] of Object.entries(table.byScript)) {
      if (key.startsWith(stripped)) {
        for (const c of codes) {
          if (!prefixHits.includes(c)) prefixHits.push(c);
          if (prefixHits.length >= 6) return prefixHits;
        }
      }
    }
    return prefixHits;
  }

  const normTr = normalizeTranslit(rawQuery);
  if (!normTr || normTr.length < 2) return [];
  for (const variant of expandTranslitQueries(normTr)) {
    const exact = table.byTranslit[variant];
    if (exact && exact.length > 0) return exact;
  }
  return [];
}

function resolveGreekCodes(table: ScriptLookupTable, rawQuery: string): string[] {
  if (GREEK_CHAR_RE.test(rawQuery)) {
    const norm = normalizeGreekScript(rawQuery);
    if (!norm) return [];
    const direct = table.byScript[norm];
    if (direct && direct.length > 0) return direct;
    const prefixHits: string[] = [];
    for (const [key, codes] of Object.entries(table.byScript)) {
      if (key.startsWith(norm)) {
        for (const c of codes) {
          if (!prefixHits.includes(c)) prefixHits.push(c);
          if (prefixHits.length >= 6) return prefixHits;
        }
      }
    }
    return prefixHits;
  }

  const normTr = normalizeTranslit(rawQuery);
  if (!normTr || normTr.length < 2) return [];
  const exact = table.byTranslit[normTr];
  if (exact && exact.length > 0) return exact;
  return [];
}

interface RawSearchState {
  meta: SearchIndexMeta | null;
  resolvedKind: 'idle' | 'english' | 'strongs';
  activeLabel: string | null;
  hits: HitTuple[];
  explicitBookCounts: CountPair[] | null;
  totalCount: number;
  occurrenceCount: number;
  isTruncated: boolean;
  lemmaMeta: LemmaMeta | null;
  candidateLemmas: CandidateLemma[];
  relatedRoots: RelatedRootChip[];
  translitAlternatives: CandidateLemma[];
  suggestions: string[];
  targetEnglishWords: string[];
  phraseWords: string[];
  activeStrongsCode: string | null;
}

const EMPTY_RAW_STATE: RawSearchState = {
  meta: null,
  resolvedKind: 'idle',
  activeLabel: null,
  hits: [],
  explicitBookCounts: null,
  totalCount: 0,
  occurrenceCount: 0,
  isTruncated: false,
  lemmaMeta: null,
  candidateLemmas: [],
  relatedRoots: [],
  translitAlternatives: [],
  suggestions: [],
  targetEnglishWords: [],
  phraseWords: [],
  activeStrongsCode: null,
};

export function useConcordanceSearch(
  rawQuery: string,
  options: UseConcordanceSearchOptions,
): UseConcordanceSearchResult {
  const {
    mode,
    translationId = 'bsb',
    bookFilter = null,
    testamentFilter = 'all',
    selectedStrongsOverride = null,
    pageSize = DEFAULT_PAGE_SIZE,
  } = options;

  const safeTranslation = translationId.toLowerCase() === 'web' ? 'web' : 'bsb';
  const trimmedQuery = rawQuery.trim();

  const [rawState, setRawState] = useState<RawSearchState>(EMPTY_RAW_STATE);
  const [indexLoading, setIndexLoading] = useState<boolean>(false);
  const [indexError, setIndexError] = useState<string | null>(null);

  const [visibleLimit, setVisibleLimit] = useState<number>(pageSize);
  const [results, setResults] = useState<ConcordanceVerseResult[]>([]);
  const [hydrating, setHydrating] = useState<boolean>(false);
  const [hydratingMore, setHydratingMore] = useState<boolean>(false);

  const [lexiconEntry, setLexiconEntry] = useState<LexiconEntry | null>(null);
  const [lexiconLoading, setLexiconLoading] = useState<boolean>(false);

  // Reset pagination whenever query, mode, override, or filters change
  useEffect(() => {
    setVisibleLimit(pageSize);
  }, [trimmedQuery, mode, selectedStrongsOverride, bookFilter, testamentFilter, pageSize]);

  // Step 1: Resolve query against metadata & lazy-loaded shards
  useEffect(() => {
    if (!trimmedQuery && !selectedStrongsOverride) {
      setRawState(EMPTY_RAW_STATE);
      setIndexLoading(false);
      setIndexError(null);
      return;
    }

    let cancelled = false;
    setIndexLoading(true);
    setIndexError(null);

    async function resolveStrongsCodes(
      meta: SearchIndexMeta,
      codes: string[],
      preferredCode?: string | null,
      fallbackLabel?: string,
    ): Promise<void> {
      const entriesMap = await fetchStrongsEntries(codes);
      if (cancelled) return;

      const availableCodes = codes.filter((c) => Boolean(entriesMap[c]));
      const activeCode =
        (preferredCode && entriesMap[preferredCode] ? preferredCode : availableCodes[0]) ||
        normalizeStrongsInput(preferredCode || codes[0]);

      const entry = activeCode ? entriesMap[activeCode] : undefined;
      if (!entry || !activeCode) {
        setRawState({
          ...EMPTY_RAW_STATE,
          meta,
          resolvedKind: 'strongs',
          activeLabel: fallbackLabel || activeCode || trimmedQuery,
          activeStrongsCode: activeCode || null,
        });
        setIndexLoading(false);
        return;
      }

      const candidates: CandidateLemma[] = availableCodes.map((c) => ({
        strongs: c,
        orig: entriesMap[c].orig,
        translit: entriesMap[c].translit,
        gloss: entriesMap[c].gloss,
        count: entriesMap[c].count,
      }));

      const glossTokens = extractGlossTokens(entry.gloss);
      setRawState({
        meta,
        resolvedKind: 'strongs',
        activeLabel: `${entry.orig} · ${activeCode}`,
        hits: entry.hits,
        explicitBookCounts: entry.countsByBook ?? null,
        totalCount: entry.hits.length,
        occurrenceCount: entry.count,
        isTruncated: false,
        lemmaMeta: {
          strongs: activeCode,
          orig: entry.orig,
          ancient: entry.ancient,
          translit: entry.translit,
          gloss: entry.gloss,
          count: entry.count,
          verseCount: entry.hits.length,
        },
        candidateLemmas: candidates,
        relatedRoots: [],
        translitAlternatives: [],
        suggestions: [],
        targetEnglishWords: glossTokens,
        phraseWords: [],
        activeStrongsCode: activeCode,
      });
      setIndexLoading(false);
    }

    async function runSearch() {
      const meta = await fetchMeta();
      if (cancelled) return;

      // Explicit Strong's override (e.g. clicking a candidate lemma or related root pill)
      if (selectedStrongsOverride) {
        const normOverride = normalizeStrongsInput(selectedStrongsOverride);
        if (normOverride) {
          await resolveStrongsCodes(meta, [normOverride], normOverride);
          return;
        }
      }

      const strongsCode = normalizeStrongsInput(trimmedQuery);
      const isHebScript = HEBREW_CHAR_RE.test(trimmedQuery);
      const isGrkScript = GREEK_CHAR_RE.test(trimmedQuery);

      // 1. Direct Strong's code (H216, H0216, G3056, G26)
      if (strongsCode && (mode === 'all' || mode === 'strongs' || mode === 'hebrew' || mode === 'greek')) {
        await resolveStrongsCodes(meta, [strongsCode], strongsCode);
        return;
      }

      // 2. Hebrew script or Hebrew mode
      if (isHebScript || mode === 'hebrew') {
        const table = await fetchHebrewLookup();
        if (cancelled) return;
        const codes = resolveHebrewCodes(table, trimmedQuery);
        if (codes.length > 0) {
          await resolveStrongsCodes(meta, codes, null, trimmedQuery);
          return;
        }
        setRawState({
          ...EMPTY_RAW_STATE,
          meta,
          resolvedKind: 'strongs',
          activeLabel: trimmedQuery,
        });
        setIndexLoading(false);
        return;
      }

      // 3. Greek script or Greek mode
      if (isGrkScript || mode === 'greek') {
        const table = await fetchGreekLookup();
        if (cancelled) return;
        const codes = resolveGreekCodes(table, trimmedQuery);
        if (codes.length > 0) {
          await resolveStrongsCodes(meta, codes, null, trimmedQuery);
          return;
        }
        setRawState({
          ...EMPTY_RAW_STATE,
          meta,
          resolvedKind: 'strongs',
          activeLabel: trimmedQuery,
        });
        setIndexLoading(false);
        return;
      }

      // 4. Strong's mode with non-code input -> try both Hebrew & Greek lookups
      if (mode === 'strongs') {
        const [hebTable, grkTable] = await Promise.all([fetchHebrewLookup(), fetchGreekLookup()]);
        if (cancelled) return;
        const combined = [
          ...resolveHebrewCodes(hebTable, trimmedQuery),
          ...resolveGreekCodes(grkTable, trimmedQuery),
        ];
        if (combined.length > 0) {
          await resolveStrongsCodes(meta, combined, null, trimmedQuery);
          return;
        }
        setRawState({
          ...EMPTY_RAW_STATE,
          meta,
          resolvedKind: 'strongs',
          activeLabel: trimmedQuery,
        });
        setIndexLoading(false);
        return;
      }

      // 5. English or All mode with Latin text
      const isQuotedPhrase =
        (trimmedQuery.startsWith('"') && trimmedQuery.endsWith('"')) ||
        (trimmedQuery.startsWith('“') && trimmedQuery.endsWith('”'));
      const orderedWords = extractOrderedEnglishWords(trimmedQuery);
      const uniqueWords = extractEnglishWords(trimmedQuery);

      if (uniqueWords.length === 0) {
        setRawState({ ...EMPTY_RAW_STATE, meta, resolvedKind: 'english' });
        setIndexLoading(false);
        return;
      }

      const uniqueLetters = Array.from(new Set(uniqueWords.map((w) => w[0])));
      const [loadedShards, enRootsData, hebTable, grkTable] = await Promise.all([
        Promise.all(uniqueLetters.map((l) => fetchEnShard(l))),
        fetchEnRoots(),
        mode === 'all' && uniqueWords.length === 1 ? fetchHebrewLookup() : Promise.resolve(null),
        mode === 'all' && uniqueWords.length === 1 ? fetchGreekLookup() : Promise.resolve(null),
      ]);
      if (cancelled) return;

      const shardMap = new Map<string, Record<string, EnShardEntry>>();
      uniqueLetters.forEach((l, i) => shardMap.set(l, loadedShards[i]));

      // Single-word English lookup
      if (uniqueWords.length === 1) {
        const word = uniqueWords[0];
        const shard = shardMap.get(word[0]) ?? {};
        const { hits, totalCount, isTruncated, countsByBook } = unwrapEnHits(shard[word]);

        // Also check Hebrew/Greek transliteration matches if in 'all' mode
        const translitCodes: string[] = [];
        if (hebTable) translitCodes.push(...resolveHebrewCodes(hebTable, trimmedQuery));
        if (grkTable) translitCodes.push(...resolveGreekCodes(grkTable, trimmedQuery));

        // If 0 English hits in 'all' mode and transliteration matches Hebrew/Greek (e.g. "logos", "hesed", "ruach")
        if (hits.length === 0 && mode === 'all' && translitCodes.length > 0) {
          await resolveStrongsCodes(meta, translitCodes, null, trimmedQuery);
          return;
        }

        const relatedCodes = enRootsData.words[word] ?? [];
        const relatedRoots: RelatedRootChip[] = relatedCodes
          .map((code): RelatedRootChip | null => {
            const info = enRootsData.roots[code];
            if (!info) return null;
            return {
              strongs: code,
              orig: info[0],
              translit: info[1],
              gloss: info[2],
              count: info[3],
              language: code.startsWith('H') ? 'Hebrew' : 'Greek',
            };
          })
          .filter((x): x is RelatedRootChip => Boolean(x));

        let translitAlternatives: CandidateLemma[] = [];
        if (hits.length > 0 && translitCodes.length > 0) {
          const entriesMap = await fetchStrongsEntries(translitCodes.slice(0, 3));
          if (cancelled) return;
          translitAlternatives = translitCodes
            .slice(0, 3)
            .filter((c) => Boolean(entriesMap[c]))
            .map((c) => ({
              strongs: c,
              orig: entriesMap[c].orig,
              translit: entriesMap[c].translit,
              gloss: entriesMap[c].gloss,
              count: entriesMap[c].count,
            }));
        }

        const suggestions = hits.length === 0 ? computePrefixSuggestions(shard, word) : [];

        setRawState({
          meta,
          resolvedKind: 'english',
          activeLabel: `"${word}"`,
          hits,
          explicitBookCounts: countsByBook ?? null,
          totalCount,
          occurrenceCount: totalCount,
          isTruncated,
          lemmaMeta: null,
          candidateLemmas: [],
          relatedRoots,
          translitAlternatives,
          suggestions,
          targetEnglishWords: [word],
          phraseWords: [],
          activeStrongsCode: null,
        });
        setIndexLoading(false);
        return;
      }

      // Multi-word / Phrase English search:
      // Prefer intersecting non-truncated words first so phrases like "in the beginning" don't truncate on "in"/"the".
      const unwrapped = uniqueWords.map((w) => ({
        word: w,
        ...unwrapEnHits((shardMap.get(w[0]) ?? {})[w]),
      }));

      // If any word literally has 0 hits in BSB, phrase has 0 matches
      if (unwrapped.some((u) => u.hits.length === 0)) {
        setRawState({
          ...EMPTY_RAW_STATE,
          meta,
          resolvedKind: 'english',
          activeLabel: `"${orderedWords.join(' ')}"`,
          targetEnglishWords: uniqueWords,
          phraseWords: orderedWords,
        });
        setIndexLoading(false);
        return;
      }

      const nonTruncated = unwrapped.filter((u) => !u.isTruncated);
      const baseLists = (nonTruncated.length > 0 ? nonTruncated : unwrapped).map((u) => u.hits);
      let candidateHits = intersectHits(baseLists);

      // Verify all words (and exact consecutive phrase if quoted or <= 450 candidates) against live BSB/WEB chapters
      if (candidateHits.length > 0 && (nonTruncated.length < unwrapped.length || isQuotedPhrase || orderedWords.length > 1)) {
        const candidateChapKeys = Array.from(
          new Set(
            candidateHits
              .map(([bookIdx, ch]) => {
                const bId = meta.books[bookIdx]?.id;
                return bId ? `${bId}:${ch}` : null;
              })
              .filter((k): k is string => Boolean(k)),
          ),
        );
        const chapterTexts = await Promise.all(
          candidateChapKeys.map(async (key) => {
            const [bId, chStr] = key.split(':');
            return [key, await fetchLiveChapterText(bId, Number(chStr), safeTranslation)] as const;
          }),
        );
        if (cancelled) return;
        const textMap = new Map(chapterTexts);

        const exactPhraseHits: HitTuple[] = [];
        const allWordsHits: HitTuple[] = [];

        for (const tuple of candidateHits) {
          const [bookIdx, ch, v] = tuple;
          const bId = meta.books[bookIdx]?.id;
          if (!bId) continue;
          const text = textMap.get(`${bId}:${ch}`)?.[String(v)] ?? '';
          if (!text) continue;
          const verseNormWords = new Set(extractOrderedEnglishWords(text));
          if (!uniqueWords.every((w) => verseNormWords.has(w))) continue;

          if (findPhraseMatchRanges(text, orderedWords).length > 0) {
            exactPhraseHits.push(tuple);
          } else {
            allWordsHits.push(tuple);
          }
        }

        candidateHits =
          isQuotedPhrase || exactPhraseHits.length > 0
            ? isQuotedPhrase
              ? exactPhraseHits
              : [...exactPhraseHits, ...allWordsHits]
            : allWordsHits;
      }

      // Collect related roots for the most distinctive word in the phrase
      const anchorWord = (nonTruncated[0] ?? unwrapped[0])?.word;
      const relatedCodes = anchorWord ? enRootsData.words[anchorWord] ?? [] : [];
      const relatedRoots: RelatedRootChip[] = relatedCodes
        .map((code): RelatedRootChip | null => {
          const info = enRootsData.roots[code];
          if (!info) return null;
          return {
            strongs: code,
            orig: info[0],
            translit: info[1],
            gloss: info[2],
            count: info[3],
            language: code.startsWith('H') ? 'Hebrew' : 'Greek',
          };
        })
        .filter((x): x is RelatedRootChip => Boolean(x));

      setRawState({
        meta,
        resolvedKind: 'english',
        activeLabel: `"${orderedWords.join(' ')}"`,
        hits: candidateHits,
        explicitBookCounts: null,
        totalCount: candidateHits.length,
        occurrenceCount: candidateHits.length,
        isTruncated: false,
        lemmaMeta: null,
        candidateLemmas: [],
        relatedRoots,
        translitAlternatives: [],
        suggestions: [],
        targetEnglishWords: uniqueWords,
        phraseWords: orderedWords,
        activeStrongsCode: null,
      });
      setIndexLoading(false);
    }

    runSearch().catch((err: unknown) => {
      if (!cancelled) {
        setIndexError(err instanceof Error ? err.message : 'Unable to search index');
        setRawState(EMPTY_RAW_STATE);
        setIndexLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [trimmedQuery, mode, selectedStrongsOverride, safeTranslation]);

  // Step 1b: Fetch full lexicon definition whenever activeStrongsCode changes
  useEffect(() => {
    const code = rawState.activeStrongsCode;
    if (!code) {
      setLexiconEntry(null);
      setLexiconLoading(false);
      return;
    }
    let cancelled = false;
    setLexiconLoading(true);
    fetchLexiconEntry(code)
      .then((entry) => {
        if (!cancelled) {
          setLexiconEntry(entry);
          setLexiconLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLexiconEntry(null);
          setLexiconLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [rawState.activeStrongsCode]);

  // Step 2: Compute full book distribution & countsByBook map for 3D Heatmap
  const { bookCounts, countsByBook, canonicalBuckets } = useMemo(() => {
    const meta = rawState.meta;
    if (!meta || (rawState.hits.length === 0 && !rawState.explicitBookCounts)) {
      return {
        bookCounts: [] as BookDistributionItem[],
        countsByBook: null as Record<string, number> | null,
        canonicalBuckets: [] as CanonicalSparkBucket[],
      };
    }

    const countsMap = new Map<number, number>();
    if (rawState.explicitBookCounts && rawState.explicitBookCounts.length > 0) {
      for (const [bookIdx, count] of rawState.explicitBookCounts) {
        countsMap.set(bookIdx, count);
      }
    } else {
      for (const [bookIdx] of rawState.hits) {
        countsMap.set(bookIdx, (countsMap.get(bookIdx) ?? 0) + 1);
      }
    }

    const items: BookDistributionItem[] = [];
    const byId: Record<string, number> = {};
    const bucketCounts: Record<CanonicalBucketId, number> = {
      torah: 0,
      history: 0,
      wisdom: 0,
      prophets: 0,
      gospels: 0,
      epistles: 0,
    };
    const bucketBookSets: Record<CanonicalBucketId, Set<number>> = {
      torah: new Set(),
      history: new Set(),
      wisdom: new Set(),
      prophets: new Set(),
      gospels: new Set(),
      epistles: new Set(),
    };

    let grandTotal = 0;
    for (const [bookIdx, count] of countsMap.entries()) {
      const bookMeta = meta.books[bookIdx];
      if (!bookMeta || count <= 0) continue;
      items.push({
        bookIdx,
        bookId: bookMeta.id,
        name: bookMeta.name,
        abbr: bookMeta.abbr,
        testament: bookMeta.testament,
        category: bookMeta.category,
        count,
      });
      byId[bookMeta.id] = count;
      const bucketId = categoryToBucket(bookMeta.category);
      bucketCounts[bucketId] += count;
      bucketBookSets[bucketId].add(bookIdx);
      grandTotal += count;
    }

    items.sort((a, b) => a.bookIdx - b.bookIdx);

    const spark: CanonicalSparkBucket[] = CANONICAL_BUCKETS.map((b) => ({
      id: b.id,
      label: b.label,
      count: bucketCounts[b.id],
      percentage: grandTotal > 0 ? Math.round((bucketCounts[b.id] / grandTotal) * 100) : 0,
      booksCount: bucketBookSets[b.id].size,
    }));

    return {
      bookCounts: items,
      countsByBook: Object.keys(byId).length > 0 ? byId : null,
      canonicalBuckets: spark,
    };
  }, [rawState.meta, rawState.hits, rawState.explicitBookCounts]);

  // Step 3: Filter hits by testament & selected book
  const filteredHits = useMemo<HitTuple[]>(() => {
    const meta = rawState.meta;
    if (!meta || rawState.hits.length === 0) return [];
    if (!bookFilter && testamentFilter === 'all') return rawState.hits;

    return rawState.hits.filter(([bookIdx]) => {
      const b = meta.books[bookIdx];
      if (!b) return false;
      if (testamentFilter !== 'all' && b.testament !== testamentFilter) return false;
      if (bookFilter && b.id !== bookFilter) return false;
      return true;
    });
  }, [rawState.meta, rawState.hits, bookFilter, testamentFilter]);

  // Step 4: Hydrate visible slice with readable English verse text & original match chips
  useEffect(() => {
    const meta = rawState.meta;
    if (!meta || filteredHits.length === 0) {
      setResults([]);
      setHydrating(false);
      setHydratingMore(false);
      return;
    }

    const slice = filteredHits.slice(0, visibleLimit);
    const uniqueTextChapKeys = Array.from(
      new Set(
        slice
          .map(([bookIdx, ch]) => {
            const bId = meta.books[bookIdx]?.id;
            return bId ? `${bId}:${ch}` : null;
          })
          .filter((k): k is string => Boolean(k)),
      ),
    );

    let cancelled = false;
    const isInitialBatch = visibleLimit <= pageSize;
    if (isInitialBatch) {
      setHydrating(true);
    } else {
      setHydratingMore(true);
    }

    const activeMeta = meta;
    async function hydrateVisible() {
      const textEntries = await Promise.all(
        uniqueTextChapKeys.map(async (key) => {
          const [bId, chStr] = key.split(':');
          const verses = await fetchLiveChapterText(bId, Number(chStr), safeTranslation);
          return [key, verses] as const;
        }),
      );
      if (cancelled) return;

      const chapterVersesMap = new Map(textEntries);

      const originalChapterMap = new Map<string, Record<string, OriginalVerseLite>>();
      if (rawState.activeStrongsCode) {
        const uniqueChapKeys = Array.from(
          new Set(
            slice
              .map(([bookIdx, ch]) => {
                const bId = activeMeta.books[bookIdx]?.id;
                return bId ? `${bId}:${ch}` : null;
              })
              .filter((k): k is string => Boolean(k)),
          ),
        );
        const origEntries = await Promise.all(
          uniqueChapKeys.map(async (key) => {
            const [bId, chStr] = key.split(':');
            const verses = await fetchOriginalChapter(bId, Number(chStr));
            return [key, verses] as const;
          }),
        );
        if (cancelled) return;
        for (const [k, v] of origEntries) {
          originalChapterMap.set(k, v);
        }
      }

      const hydrated: ConcordanceVerseResult[] = [];
      for (const [bookIdx, chapter, verse] of slice) {
        const bookMeta = activeMeta.books[bookIdx];
        if (!bookMeta) continue;
        const versesObj = chapterVersesMap.get(`${bookMeta.id}:${chapter}`);
        const text = versesObj?.[String(verse)] ?? '';
        if (!text) continue;

        let targetWords = rawState.targetEnglishWords;
        let originalMatch: ConcordanceVerseResult['originalMatch'];

        if (rawState.activeStrongsCode) {
          const origVerses = originalChapterMap.get(`${bookMeta.id}:${chapter}`);
          const origVerse = origVerses?.[String(verse)];
          const matchedWord = origVerse?.words?.find(
            (w) => normalizeStrongsInput(w.strongs) === rawState.activeStrongsCode,
          );
          if (matchedWord) {
            originalMatch = {
              orig: matchedWord.orig,
              translit: matchedWord.translit,
              gloss: matchedWord.gloss,
            };
            const verseGlossTokens = extractGlossTokens(matchedWord.gloss);
            if (verseGlossTokens.length > 0) {
              targetWords = Array.from(new Set([...verseGlossTokens, ...targetWords]));
            }
          }
        }

        const allowInflections =
          Boolean(rawState.activeStrongsCode) || rawState.phraseWords.length === 0;
        const matchRanges = findMatchRanges(
          text,
          targetWords,
          allowInflections,
          rawState.phraseWords,
        );

        hydrated.push({
          bookIdx,
          bookId: bookMeta.id,
          bookName: bookMeta.name,
          bookAbbr: bookMeta.abbr,
          testament: bookMeta.testament,
          chapter,
          verse,
          ref: `${bookMeta.name} ${chapter}:${verse}`,
          text,
          matchRanges,
          originalMatch,
        });
      }

      if (!cancelled) {
        setResults(hydrated);
        setHydrating(false);
        setHydratingMore(false);
      }
    }

    hydrateVisible().catch((err: unknown) => {
      if (!cancelled) {
        setIndexError(err instanceof Error ? err.message : 'Unable to load verse text');
        setHydrating(false);
        setHydratingMore(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    rawState.meta,
    rawState.activeStrongsCode,
    rawState.targetEnglishWords,
    rawState.phraseWords,
    filteredHits,
    visibleLimit,
    pageSize,
    safeTranslation,
  ]);

  const loadMore = useCallback(() => {
    setVisibleLimit((prev) => prev + pageSize);
  }, [pageSize]);

  const activeWordToken = useMemo(() => {
    if (rawState.activeStrongsCode) return rawState.activeStrongsCode;
    if (rawState.phraseWords.length > 0) return rawState.phraseWords[0];
    if (rawState.targetEnglishWords.length > 0) return rawState.targetEnglishWords[0];
    return trimmedQuery || null;
  }, [rawState.activeStrongsCode, rawState.phraseWords, rawState.targetEnglishWords, trimmedQuery]);

  const activeTargetSpec = useMemo<ConcordanceTargetSpec | null>(() => {
    if (!trimmedQuery && !rawState.activeStrongsCode) return null;
    return {
      strongs: rawState.activeStrongsCode,
      relatedStrongs: rawState.relatedRoots.map((r) => r.strongs),
      orig: rawState.lemmaMeta?.orig ?? lexiconEntry?.lemma ?? null,
      ancient: rawState.lemmaMeta?.ancient ?? null,
      translit: rawState.lemmaMeta?.translit ?? lexiconEntry?.translit ?? null,
      gloss: rawState.lemmaMeta?.gloss ?? lexiconEntry?.shortDef ?? null,
      englishWords: rawState.targetEnglishWords,
      phraseWords: rawState.phraseWords,
      rawQuery: trimmedQuery || null,
    };
  }, [
    trimmedQuery,
    rawState.activeStrongsCode,
    rawState.relatedRoots,
    rawState.lemmaMeta,
    rawState.targetEnglishWords,
    rawState.phraseWords,
    lexiconEntry,
  ]);

  const getHitsForBook = useCallback(
    (targetBookId: string): Array<{ chapter: number; verse: number }> => {
      const meta = rawState.meta;
      if (!meta || !targetBookId) return [];
      const bookMeta = meta.books.find((b) => b.id === targetBookId);
      if (!bookMeta) return [];
      const out: Array<{ chapter: number; verse: number }> = [];
      for (const [bIdx, ch, v] of rawState.hits) {
        if (bIdx === bookMeta.idx) {
          out.push({ chapter: ch, verse: v });
        }
      }
      return out;
    },
    [rawState.meta, rawState.hits],
  );

  return {
    loading: indexLoading || (hydrating && results.length === 0 && filteredHits.length > 0),
    hydratingMore,
    error: indexError,
    resolvedKind: rawState.resolvedKind,
    activeLabel: rawState.activeLabel,
    totalCount: rawState.totalCount,
    occurrenceCount: rawState.occurrenceCount,
    isTruncated: rawState.isTruncated,
    filteredCount: filteredHits.length,
    hasMore: visibleLimit < filteredHits.length,
    lemmaMeta: rawState.lemmaMeta,
    lexiconEntry,
    lexiconLoading,
    candidateLemmas: rawState.candidateLemmas,
    relatedRoots: rawState.relatedRoots,
    translitAlternatives: rawState.translitAlternatives,
    bookCounts,
    countsByBook,
    canonicalBuckets,
    suggestions: rawState.suggestions,
    results,
    loadMore,
    meta: rawState.meta,
    activeWordToken,
    activeTargetSpec,
    getHitsForBook,
  };
}

export function formatStrongsDisplay(code: string): string {
  return code.replace(/^([HG])0+(\d+)$/i, (_, p: string, n: string) => `${p.toUpperCase()}${n}`);
}

export interface UnifiedWordPreviewItem {
  id: string;
  kind: 'strongs' | 'english' | 'suggestion';
  strongs?: string;
  strongsDisplay?: string;
  orig?: string;
  translit?: string;
  gloss?: string;
  englishWord?: string;
  occurrenceCount: number;
  verseCount: number;
  bookCount: number;
  language?: 'Hebrew' | 'Greek' | 'English';
  queryToRun: string;
  modeToRun: ConcordanceMode;
  strongsOverride?: string;
}

function countUniqueBooks(hits: HitTuple[], countsByBook?: CountPair[] | null): number {
  if (countsByBook && countsByBook.length > 0) return countsByBook.length;
  const set = new Set<number>();
  for (const [bIdx] of hits) set.add(bIdx);
  return set.size;
}

export function useConcordancePreview(
  rawQuery: string,
  enabled: boolean,
): { items: UnifiedWordPreviewItem[]; loading: boolean } {
  const [items, setItems] = useState<UnifiedWordPreviewItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const trimmed = rawQuery.trim();
    if (!enabled || !trimmed) {
      setItems([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);

    const timer = window.setTimeout(async () => {
      try {
        const strongsCode = normalizeStrongsInput(trimmed);
        const isHeb = HEBREW_CHAR_RE.test(trimmed);
        const isGrk = GREEK_CHAR_RE.test(trimmed);

        // 1. Direct Strong's ID (H216, G3870)
        if (strongsCode) {
          const entries = await fetchStrongsEntries([strongsCode]);
          if (cancelled) return;
          const entry = entries[strongsCode];
          if (entry) {
            const disp = formatStrongsDisplay(strongsCode);
            setItems([
              {
                id: `strongs:${strongsCode}`,
                kind: 'strongs',
                strongs: strongsCode,
                strongsDisplay: disp,
                orig: entry.orig,
                translit: entry.translit,
                gloss: entry.gloss,
                occurrenceCount: entry.count,
                verseCount: entry.hits.length,
                bookCount: countUniqueBooks(entry.hits, entry.countsByBook),
                language: strongsCode.startsWith('H') ? 'Hebrew' : 'Greek',
                queryToRun: disp,
                modeToRun: 'strongs',
                strongsOverride: strongsCode,
              },
            ]);
          } else {
            setItems([]);
          }
          setLoading(false);
          return;
        }

        // 2. Hebrew script
        if (isHeb) {
          const table = await fetchHebrewLookup();
          if (cancelled) return;
          const codes = resolveHebrewCodes(table, trimmed).slice(0, 4);
          if (codes.length === 0) {
            setItems([]);
            setLoading(false);
            return;
          }
          const entries = await fetchStrongsEntries(codes);
          if (cancelled) return;
          const list: UnifiedWordPreviewItem[] = [];
          for (const c of codes) {
            const entry = entries[c];
            if (!entry) continue;
            const disp = formatStrongsDisplay(c);
            list.push({
              id: `heb:${c}`,
              kind: 'strongs',
              strongs: c,
              strongsDisplay: disp,
              orig: entry.orig,
              translit: entry.translit,
              gloss: entry.gloss,
              occurrenceCount: entry.count,
              verseCount: entry.hits.length,
              bookCount: countUniqueBooks(entry.hits, entry.countsByBook),
              language: 'Hebrew',
              queryToRun: disp,
              modeToRun: 'hebrew',
              strongsOverride: c,
            });
          }
          setItems(list);
          setLoading(false);
          return;
        }

        // 3. Greek script
        if (isGrk) {
          const table = await fetchGreekLookup();
          if (cancelled) return;
          const codes = resolveGreekCodes(table, trimmed).slice(0, 4);
          if (codes.length === 0) {
            setItems([]);
            setLoading(false);
            return;
          }
          const entries = await fetchStrongsEntries(codes);
          if (cancelled) return;
          const list: UnifiedWordPreviewItem[] = [];
          for (const c of codes) {
            const entry = entries[c];
            if (!entry) continue;
            const disp = formatStrongsDisplay(c);
            list.push({
              id: `grk:${c}`,
              kind: 'strongs',
              strongs: c,
              strongsDisplay: disp,
              orig: entry.orig,
              translit: entry.translit,
              gloss: entry.gloss,
              occurrenceCount: entry.count,
              verseCount: entry.hits.length,
              bookCount: countUniqueBooks(entry.hits, entry.countsByBook),
              language: 'Greek',
              queryToRun: disp,
              modeToRun: 'greek',
              strongsOverride: c,
            });
          }
          setItems(list);
          setLoading(false);
          return;
        }

        // 4. Latin text: English word / phrase / Hebrew or Greek transliteration
        const uniqueWords = extractEnglishWords(trimmed);
        if (uniqueWords.length === 0 || (uniqueWords.length === 1 && uniqueWords[0].length < 2)) {
          setItems([]);
          setLoading(false);
          return;
        }

        if (uniqueWords.length === 1) {
          const word = uniqueWords[0];
          const [shard, enRootsData, hebTable, grkTable] = await Promise.all([
            fetchEnShard(word[0]),
            fetchEnRoots(),
            fetchHebrewLookup(),
            fetchGreekLookup(),
          ]);
          if (cancelled) return;

          const { hits, totalCount, countsByBook } = unwrapEnHits(shard[word]);
          const translitCodes = [
            ...resolveHebrewCodes(hebTable, trimmed),
            ...resolveGreekCodes(grkTable, trimmed),
          ];

          const out: UnifiedWordPreviewItem[] = [];

          if (hits.length > 0) {
            out.push({
              id: `en:${word}`,
              kind: 'english',
              englishWord: word,
              occurrenceCount: totalCount,
              verseCount: totalCount,
              bookCount: countUniqueBooks(hits, countsByBook),
              language: 'English',
              queryToRun: word,
              modeToRun: 'all',
            });

            const rootCodes = (enRootsData.words[word] ?? []).slice(0, 3);
            const combinedCodes = Array.from(new Set([...rootCodes, ...translitCodes.slice(0, 2)])).slice(
              0,
              3,
            );
            if (combinedCodes.length > 0) {
              const rootEntries = await fetchStrongsEntries(combinedCodes);
              if (cancelled) return;
              for (const c of combinedCodes) {
                const entry = rootEntries[c];
                if (!entry) continue;
                const disp = formatStrongsDisplay(c);
                out.push({
                  id: `root:${c}`,
                  kind: 'strongs',
                  strongs: c,
                  strongsDisplay: disp,
                  orig: entry.orig,
                  translit: entry.translit,
                  gloss: entry.gloss,
                  occurrenceCount: entry.count,
                  verseCount: entry.hits.length,
                  bookCount: countUniqueBooks(entry.hits, entry.countsByBook),
                  language: c.startsWith('H') ? 'Hebrew' : 'Greek',
                  queryToRun: disp,
                  modeToRun: 'strongs',
                  strongsOverride: c,
                });
              }
            }
          } else if (translitCodes.length > 0) {
            const topCodes = Array.from(new Set(translitCodes)).slice(0, 4);
            const entries = await fetchStrongsEntries(topCodes);
            if (cancelled) return;
            for (const c of topCodes) {
              const entry = entries[c];
              if (!entry) continue;
              const disp = formatStrongsDisplay(c);
              out.push({
                id: `translit:${c}`,
                kind: 'strongs',
                strongs: c,
                strongsDisplay: disp,
                orig: entry.orig,
                translit: entry.translit,
                gloss: entry.gloss,
                occurrenceCount: entry.count,
                verseCount: entry.hits.length,
                bookCount: countUniqueBooks(entry.hits, entry.countsByBook),
                language: c.startsWith('H') ? 'Hebrew' : 'Greek',
                queryToRun: disp,
                modeToRun: 'strongs',
                strongsOverride: c,
              });
            }
          } else {
            const suggestions = computePrefixSuggestions(shard, word, 3);
            for (const sug of suggestions) {
              const res = unwrapEnHits(shard[sug]);
              if (res.hits.length === 0) continue;
              out.push({
                id: `sug:${sug}`,
                kind: 'suggestion',
                englishWord: sug,
                occurrenceCount: res.totalCount,
                verseCount: res.totalCount,
                bookCount: countUniqueBooks(res.hits, res.countsByBook),
                language: 'English',
                queryToRun: sug,
                modeToRun: 'english',
              });
            }
          }

          setItems(out);
          setLoading(false);
          return;
        }

        // Multi-word English query preview
        const orderedWords = extractOrderedEnglishWords(trimmed);
        const uniqueLetters = Array.from(new Set(uniqueWords.map((w) => w[0])));
        const shards = await Promise.all(uniqueLetters.map((l) => fetchEnShard(l)));
        if (cancelled) return;
        const shardMap = new Map<string, Record<string, EnShardEntry>>();
        uniqueLetters.forEach((l, i) => shardMap.set(l, shards[i]));
        const unwrapped = uniqueWords.map((w) => unwrapEnHits((shardMap.get(w[0]) ?? {})[w]));
        if (unwrapped.every((u) => u.hits.length > 0)) {
          const intersected = intersectHits(unwrapped.map((u) => u.hits));
          if (intersected.length > 0) {
            setItems([
              {
                id: `phrase:${orderedWords.join(' ')}`,
                kind: 'english',
                englishWord: orderedWords.join(' '),
                occurrenceCount: intersected.length,
                verseCount: intersected.length,
                bookCount: countUniqueBooks(intersected, null),
                language: 'English',
                queryToRun: trimmed,
                modeToRun: 'all',
              },
            ]);
            setLoading(false);
            return;
          }
        }
        setItems([]);
        setLoading(false);
      } catch {
        if (!cancelled) {
          setItems([]);
          setLoading(false);
        }
      }
    }, 80);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [rawQuery, enabled]);

  return { items, loading };
}

