import { useEffect, useState } from 'react';
import { assetUrl } from '../utils/assetUrl';

export interface PixelBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PixelWordSegment {
  line?: number;
  px: PixelBox;
  pct: PixelBox;
}

export interface PixelWordEntry {
  idx: number;
  orig: string;
  ancient: string;
  gloss: string;
  strongs?: string;
  line?: number;
  px: PixelBox;
  pct: PixelBox;
  fullAncient?: string;
  part?: number;
  parts?: number;
  translit?: string;
  englishPhraseMatch?: string;
  letterGuide?: string;
  label?: string;
  segments?: PixelWordSegment[];
  boxes?: PixelWordSegment[];
  confidence?: number;
  alignerMethod?: string;
  status?: 'moe_consensus' | 'needs_review' | 'human_verified' | string;
  paleographyResolution?: string;
}

export interface PixelWitnessEntry {
  manuscriptId: string;
  manuscriptName: string;
  siglum: string;
  dateDisplay: string;
  language: string;
  folio: string;
  imagePath: string;
  imageWidth: number;
  imageHeight: number;
  precision: string;
  column: number;
  lineStart: number;
  lineEnd: number;
  verseBoxPx: PixelBox;
  verseBoxPct: PixelBox;
  words: PixelWordEntry[];
}

export interface ChapterPixelMap {
  bookId: string;
  chapter: number;
  verses: Record<string, PixelWitnessEntry[]>;
  omittedInWitnesses?: Record<string, string[]>;
}

export interface PixelWordQuery {
  strongs?: string;
  orig?: string;
  ancient?: string;
  englishWord?: string;
  gloss?: string;
  translit?: string;
  englishPhraseMatch?: string;
  occurrenceIndex?: number;
}

export interface UseVersePixelsResult {
  witnesses: PixelWitnessEntry[];
  omittedInWitnesses: string[];
  chapterData: ChapterPixelMap | null;
  loading: boolean;
  error: string | null;
}

const chapterPixelCache = new Map<string, ChapterPixelMap>();
const chapterInFlight = new Map<string, Promise<ChapterPixelMap>>();
let apiBackendUnavailable = false;

function getStaticChapterPixelUrl(bookId: string, chapter: number): string {
  return assetUrl(`/pixel-map/${encodeURIComponent(bookId)}/${chapter}.json`);
}

function canUseLocalPixelApiFallback(): boolean {
  if (apiBackendUnavailable) return false;
  if (typeof window === 'undefined') return false;
  const base = import.meta.env.BASE_URL || '/';
  if (base !== '/') return false;
  return /^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname);
}

function hasPopulatedPixelData(data: ChapterPixelMap): boolean {
  if (data.verses) {
    for (const list of Object.values(data.verses)) {
      if (Array.isArray(list) && list.length > 0) return true;
    }
  }
  return Boolean(data.omittedInWitnesses && Object.keys(data.omittedInWitnesses).length > 0);
}

async function fetchJsonStrict<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const contentType = res.headers.get('content-type') || '';
  const text = await res.text();
  if (!text || !text.trim() || (!contentType.includes('json') && text.trim().startsWith('<'))) {
    throw new Error('Non-JSON response');
  }
  const parsed = JSON.parse(text) as T;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid JSON payload');
  }
  return parsed;
}

async function loadChapterPixelMap(bookId: string, chapter: number): Promise<ChapterPixelMap> {
  const key = `${bookId}:${chapter}`;
  const cached = chapterPixelCache.get(key);
  if (cached) return cached;

  const existing = chapterInFlight.get(key);
  if (existing) return existing;

  const staticUrl = getStaticChapterPixelUrl(bookId, chapter);
  const apiUrl = `/api/pixels/${encodeURIComponent(bookId)}/${chapter}`;

  const promise = (async (): Promise<ChapterPixelMap> => {
    let emptyFallback: ChapterPixelMap | null = null;

    // Static-first: loads directly from BASE_URL/pixel-map/<book>/<ch>.json
    // with zero backend dependency and zero /api/pixels 404 console errors on GitHub Pages.
    try {
      const staticData = await fetchJsonStrict<ChapterPixelMap>(staticUrl);
      if (staticData && staticData.verses) {
        if (hasPopulatedPixelData(staticData)) {
          chapterPixelCache.set(key, staticData);
          return staticData;
        }
        emptyFallback = staticData;
      }
    } catch {
      // Fall through to optional local API fallback if running locally at root
    }

    if (canUseLocalPixelApiFallback()) {
      try {
        const apiData = await fetchJsonStrict<ChapterPixelMap>(apiUrl);
        if (apiData && apiData.verses && (hasPopulatedPixelData(apiData) || !emptyFallback)) {
          chapterPixelCache.set(key, apiData);
          return apiData;
        }
      } catch {
        apiBackendUnavailable = true;
      }
    }

    const resolved = emptyFallback ?? { bookId, chapter, verses: {} };
    chapterPixelCache.set(key, resolved);
    return resolved;
  })().finally(() => {
    chapterInFlight.delete(key);
  });

  chapterInFlight.set(key, promise);
  return promise;
}

export function useVersePixels(
  bookId: string | null | undefined,
  chapter: number | null | undefined,
  verse: number | null | undefined,
): UseVersePixelsResult {
  const normBook = typeof bookId === 'string' ? bookId.trim().toLowerCase() : '';
  const normChapter =
    typeof chapter === 'number' && Number.isInteger(chapter) && chapter > 0 ? chapter : 0;
  const normVerse =
    typeof verse === 'number' && Number.isInteger(verse) && verse > 0 ? verse : 0;

  const cacheKey = normBook && normChapter ? `${normBook}:${normChapter}` : '';

  const [chapterData, setChapterData] = useState<ChapterPixelMap | null>(() =>
    cacheKey ? (chapterPixelCache.get(cacheKey) ?? null) : null,
  );
  const [loading, setLoading] = useState<boolean>(() =>
    Boolean(cacheKey && !chapterPixelCache.has(cacheKey)),
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!normBook || !normChapter || !cacheKey) {
      setChapterData(null);
      setLoading(false);
      setError(null);
      return;
    }

    const cached = chapterPixelCache.get(cacheKey);
    if (cached) {
      setChapterData(cached);
      setLoading(false);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    loadChapterPixelMap(normBook, normChapter)
      .then((data) => {
        if (!cancelled) {
          setChapterData(data);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setChapterData(null);
          setError(err instanceof Error ? err.message : 'Unable to load verse pixel map');
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [normBook, normChapter, cacheKey]);

  const isCurrentChapterData = Boolean(
    chapterData &&
      normBook &&
      normChapter &&
      chapterData.bookId.toLowerCase() === normBook &&
      chapterData.chapter === normChapter,
  );
  const effectiveChapterData = isCurrentChapterData
    ? chapterData
    : cacheKey
      ? (chapterPixelCache.get(cacheKey) ?? null)
      : null;
  const effectiveLoading = effectiveChapterData
    ? false
    : Boolean(cacheKey) && (loading || !isCurrentChapterData);

  const vKey = normVerse > 0 ? String(normVerse) : '';
  const witnesses = (vKey && effectiveChapterData?.verses?.[vKey]) || [];
  const omittedInWitnesses: string[] = [];
  if (vKey && effectiveChapterData?.omittedInWitnesses) {
    for (const [mid, verseList] of Object.entries(effectiveChapterData.omittedInWitnesses)) {
      if (Array.isArray(verseList) && verseList.includes(vKey)) {
        omittedInWitnesses.push(mid);
      }
    }
  }

  return {
    witnesses,
    omittedInWitnesses,
    chapterData: effectiveChapterData,
    loading: effectiveLoading,
    error,
  };
}

// ---------------------------------------------------------------------------
// Multilingual Word Matching Helpers
// ---------------------------------------------------------------------------

const GREEK_LATIN_MAP: Record<string, string> = {
  α: 'a',
  β: 'b',
  γ: 'g',
  δ: 'd',
  ε: 'e',
  ζ: 'z',
  η: 'e',
  θ: 'th',
  ι: 'i',
  κ: 'k',
  λ: 'l',
  μ: 'm',
  ν: 'n',
  ξ: 'x',
  ο: 'o',
  π: 'p',
  ρ: 'r',
  σ: 's',
  ς: 's',
  ϲ: 's',
  τ: 't',
  υ: 'u',
  φ: 'ph',
  χ: 'ch',
  ψ: 'ps',
  ω: 'o',
};

const HEBREW_LATIN_MAP: Record<string, string> = {
  א: '',
  ב: 'b',
  ג: 'g',
  ד: 'd',
  ה: 'h',
  ו: 'w',
  ז: 'z',
  ח: 'h',
  ט: 't',
  י: 'y',
  כ: 'k',
  ך: 'k',
  ל: 'l',
  מ: 'm',
  ם: 'm',
  נ: 'n',
  ן: 'n',
  ס: 's',
  ע: '',
  פ: 'p',
  ף: 'p',
  צ: 'ts',
  ץ: 'ts',
  ק: 'q',
  ר: 'r',
  ש: 'sh',
  ת: 't',
};

const ENGLISH_SYNONYMS: Record<string, string[]> = {
  sky: ['heaven', 'heavens'],
  heaven: ['sky', 'heavens'],
  heavens: ['sky', 'heaven'],
  lord: ['yahweh', 'jehovah', 'adonai', 'god'],
  god: ['elohim', 'theos', 'lord'],
  earth: ['land', 'ground', 'world'],
  land: ['earth', 'ground'],
  galilee: ['galilean', 'galileans'],
  galileans: ['galilee', 'galilean'],
  children: ['sons', 'people', 'descendants'],
  people: ['children', 'sons', 'nation'],
  sons: ['children', 'people'],
  spirit: ['wind', 'breath'],
  breath: ['spirit', 'wind'],
  wind: ['spirit', 'breath'],
  word: ['logos', 'saying', 'speech'],
  love: ['charity', 'mercy', 'steadfast', 'lovingkindness'],
  mercy: ['love', 'compassion', 'steadfast'],
  grace: ['favor', 'kindness'],
  covenant: ['testament', 'treaty'],
  stood: ['stand', 'standing'],
  stand: ['stood', 'standing'],
  looking: ['look', 'seeing', 'gazing', 'beholding'],
  look: ['looking', 'see', 'seeing'],
  seen: ['see', 'saw', 'seeing'],
  saw: ['see', 'seen', 'beheld'],
  come: ['coming', 'go', 'arrive'],
  go: ['going', 'come', 'depart'],
  said: ['say', 'spoke', 'spoken'],
  spoke: ['said', 'say', 'speak'],
  taken: ['received', 'lifted', 'up'],
  same: ['this', 'thus'],
  way: ['manner', 'path', 'road'],
  man: ['men', 'person', 'husband'],
  men: ['man', 'people', 'males'],
};

const ENGLISH_STOP_WORDS = new Set([
  'a',
  'an',
  'the',
  'and',
  'or',
  'but',
  'of',
  'to',
  'in',
  'on',
  'at',
  'by',
  'for',
  'with',
  'from',
  'into',
  'unto',
  'upon',
  'is',
  'are',
  'was',
  'were',
  'be',
  'been',
  'has',
  'have',
  'had',
  'will',
  'shall',
  'do',
  'did',
  'this',
  'that',
  'these',
  'those',
  'they',
  'them',
  'their',
  'he',
  'him',
  'his',
  'she',
  'her',
  'it',
  'its',
  'you',
  'your',
  'we',
  'our',
  'who',
  'whom',
  'which',
]);

function stripDiacritics(str: string): string {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f\u0591-\u05c7]/g, '')
    .replace(/[\u02bc\u02bd\u1fbd\u1fbf\u2019'-]/g, '')
    .toLowerCase()
    .trim();
}

function normalizeGreek(str: string): string {
  return stripDiacritics(str)
    .replace(/[ςϲ]/g, 'σ')
    .replace(/[^\p{L}\p{N}]/gu, '');
}

function normalizeGreekItacism(str: string): string {
  return normalizeGreek(str)
    .replace(/ει/g, 'ι')
    .replace(/αι/g, 'ε');
}

function normalizeHebrew(str: string): string {
  return stripDiacritics(str).replace(/[^\u05d0-\u05ea\p{L}\p{N}]/gu, '');
}

function stripHebrewPrefix(heb: string): string {
  if (heb.length <= 3) return heb;
  if (/^[והבלמכש]/.test(heb)) {
    const one = heb.slice(1);
    if (one.length >= 3) return one;
  }
  return heb;
}

function greekToLatin(str: string): string {
  const norm = normalizeGreek(str);
  let out = '';
  for (const ch of norm) {
    out += GREEK_LATIN_MAP[ch] ?? ch;
  }
  return out;
}

function hebrewToLatin(str: string): string {
  const norm = normalizeHebrew(str);
  let out = '';
  for (const ch of norm) {
    out += HEBREW_LATIN_MAP[ch] ?? ch;
  }
  return out;
}

function stemEnglish(word: string): string {
  let w = stripDiacritics(word).replace(/[^a-z0-9]/g, '');
  if (w.length <= 3) return w;
  for (const suffix of [
    'ians',
    'eans',
    'ing',
    'ies',
    'ied',
    'ers',
    'est',
    'ans',
    'ian',
    'ean',
    'ees',
    'ed',
    'es',
    'ly',
    'er',
    'ee',
    's',
    'e',
  ]) {
    if (w.length > suffix.length + 2 && w.endsWith(suffix)) {
      w = w.slice(0, -suffix.length);
      break;
    }
  }
  return w;
}

function commonPrefixLen(a: string, b: string): number {
  const len = Math.min(a.length, b.length);
  let i = 0;
  while (i < len && a[i] === b[i]) i += 1;
  return i;
}

export function normalizeStrongsCode(s?: string | null): string {
  const m = String(s || '')
    .trim()
    .toUpperCase()
    .match(/^([GH])0*(\d+)$/);
  if (!m) return '';
  return `${m[1]}${Number(m[2])}`;
}

function cleanEnglishTokens(text: string): string[] {
  return stripDiacritics(
    String(text || '')
      .replace(/\[[^\]]*\]/g, ' ')
      .replace(/\([^)]*\)/g, ' '),
  )
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function scoreSingleWord(wd: PixelWordEntry, query: PixelWordQuery): number {
  // 1. Strong's code exact match (highest confidence across all editions & spelling variants)
  const qStrongs = normalizeStrongsCode(query.strongs);
  const wStrongs = normalizeStrongsCode(wd.strongs);
  if (qStrongs && wStrongs && qStrongs === wStrongs) {
    return 100;
  }

  // 2. Normalized Greek / Hebrew script match
  const qGreek = normalizeGreek(query.ancient || query.orig || '');
  const qOrigGreek = normalizeGreek(query.orig || '');
  const qHeb = normalizeHebrew(query.ancient || query.orig || '');
  const qOrigHeb = normalizeHebrew(query.orig || '');

  const wAncientText = wd.fullAncient || wd.ancient || '';
  const wOrigText = wd.orig || '';

  const wAncGreek = normalizeGreek(wAncientText);
  const wOrigGreek = normalizeGreek(wOrigText);
  const wAncHeb = normalizeHebrew(wAncientText);
  const wOrigHeb = normalizeHebrew(wOrigText);

  if (qGreek && (qGreek === wAncGreek || qGreek === wOrigGreek)) {
    return 98;
  }
  if (qOrigGreek && (qOrigGreek === wOrigGreek || qOrigGreek === wAncGreek)) {
    return 98;
  }
  if (qHeb && (qHeb === wAncHeb || qHeb === wOrigHeb)) {
    return 98;
  }
  if (qOrigHeb && (qOrigHeb === wOrigHeb || qOrigHeb === wAncHeb)) {
    return 98;
  }

  // Greek itacism tolerance (e.g., ΓΑΛΕΙΛΑΙΟΙ <-> ΓΑΛΙΛΑΙΟΙ)
  if (qGreek.length >= 3) {
    const qItac = normalizeGreekItacism(qGreek);
    if (
      qItac === normalizeGreekItacism(wAncGreek) ||
      qItac === normalizeGreekItacism(wOrigGreek)
    ) {
      return 95;
    }
  }

  // Hebrew prefix-tolerant & ancient substring match
  if (qHeb.length >= 3) {
    const qHebRoot = stripHebrewPrefix(qHeb);
    const wHebRoot = stripHebrewPrefix(wAncHeb || wOrigHeb);
    if (qHebRoot === wHebRoot) {
      return 93;
    }
    if (wAncHeb.includes(qHeb) || wOrigHeb.includes(qHeb) || qHeb.includes(wAncHeb)) {
      if (Math.min(qHeb.length, wAncHeb.length || wOrigHeb.length) >= 3) {
        return 88;
      }
    }
  }

  if (qGreek.length >= 3) {
    if (
      wAncGreek.includes(qGreek) ||
      wOrigGreek.includes(qGreek) ||
      (wAncGreek.length >= 3 && qGreek.includes(wAncGreek))
    ) {
      return 88;
    }
  }

  // 3. English word / gloss / phrase / translit match
  const rawQueryEnglish = [query.englishWord, query.gloss, query.englishPhraseMatch]
    .filter((v): v is string => Boolean(v && v.trim()))
    .join(' ');
  const qTokensRaw = cleanEnglishTokens(rawQueryEnglish);
  const qPrimarySingle = cleanEnglishTokens(query.englishWord || '')[0] || '';
  const qTranslitTokens = cleanEnglishTokens(query.translit || '');

  if (qTokensRaw.length === 0 && qTranslitTokens.length === 0) {
    return 0;
  }

  const glossClean = cleanEnglishTokens(wd.gloss).join(' ');
  const phraseClean = cleanEnglishTokens(wd.englishPhraseMatch || '').join(' ');
  const translitClean = cleanEnglishTokens(wd.translit || '').join(' ');

  const glossTokens = cleanEnglishTokens(wd.gloss);
  const phraseTokens = cleanEnglishTokens(wd.englishPhraseMatch || '');
  const allTargetTokens = [...glossTokens, ...phraseTokens];
  const translitTokens = cleanEnglishTokens(wd.translit || '');

  let best = 0;
  const consider = (s: number) => {
    if (s > best) best = s;
  };

  if (qPrimarySingle) {
    if (glossClean === qPrimarySingle) consider(96);
    if (phraseClean === qPrimarySingle || translitClean === qPrimarySingle) consider(94);
    if (glossTokens.includes(qPrimarySingle)) consider(93);
    if (phraseTokens.includes(qPrimarySingle)) consider(90);
    if (translitTokens.includes(qPrimarySingle)) consider(89);

    // Check synonyms for clicked English words (e.g. "sky" -> "heaven", "galilee" -> "galileans")
    const syns = ENGLISH_SYNONYMS[qPrimarySingle] || [];
    for (const syn of syns) {
      if (glossTokens.includes(syn) || phraseTokens.includes(syn)) {
        consider(89);
      }
    }
  }

  const contentQTokens = qTokensRaw.filter(
    (t) => t.length >= 3 && !ENGLISH_STOP_WORDS.has(t),
  );
  const activeQTokens = contentQTokens.length > 0 ? contentQTokens : qTokensRaw;

  for (const qt of activeQTokens) {
    const qStem = stemEnglish(qt);
    const syns = ENGLISH_SYNONYMS[qt] || [];

    for (const gt of allTargetTokens) {
      if (qt === gt) {
        consider(glossTokens.includes(gt) ? 92 : 89);
        continue;
      }
      if (syns.includes(gt)) {
        consider(88);
        continue;
      }
      if (qt.length < 3 || gt.length < 2) continue;

      const gStem = stemEnglish(gt);
      if (qStem && gStem && qStem === gStem) {
        consider(88);
      } else {
        const pfx = commonPrefixLen(qt, gt);
        const minLen = Math.min(qt.length, gt.length);
        if (pfx >= 5 || (minLen >= 4 && pfx / Math.max(qt.length, gt.length) >= 0.6)) {
          consider(77 + Math.min(9, pfx));
        } else if (qt.length >= 4 && gt.includes(qt)) {
          consider(78);
        }
      }
    }

    for (const tt of translitTokens) {
      if (qt === tt) {
        consider(90);
      } else if (qt.length >= 3 && tt.length >= 3) {
        const pfx = commonPrefixLen(qt, tt);
        if (pfx >= 5 || pfx / Math.max(qt.length, tt.length) >= 0.6) {
          consider(78 + Math.min(9, pfx));
        }
      }
    }
  }

  // Transliteration-to-transliteration match
  for (const qt of qTranslitTokens) {
    if (qt.length < 3) continue;
    for (const tt of translitTokens) {
      if (qt === tt) consider(91);
      else if (commonPrefixLen(qt, tt) >= 4) consider(82);
    }
  }

  // Phonetic Greek/Hebrew -> Latin check (e.g., "galilee" vs ΓΑΛΕΙΛΑΙΟΙ)
  const phoneticTargets = [greekToLatin(wAncientText || wOrigText), hebrewToLatin(wAncientText || wOrigText)].filter(
    (s) => s.length >= 3,
  );
  for (const qt of activeQTokens) {
    if (qt.length < 3) continue;
    const qStem = stemEnglish(qt);
    for (const lat of phoneticTargets) {
      if (lat === qt) {
        consider(91);
      } else if (lat.includes(qt) && qt.length >= 4) {
        consider(82);
      } else if (qStem.length >= 4) {
        const pfx = commonPrefixLen(qStem, lat);
        if (pfx >= 5 || pfx / Math.max(qStem.length, lat.length) >= 0.6) {
          consider(75 + Math.min(9, pfx));
        }
      }
    }
  }

  // Numeric manuscript aliases (666 / 616)
  if (qPrimarySingle === '666') {
    if (['χξσ', 'χξϛ', 'χξ'].some((tok) => wAncGreek.includes(tok) || wOrigGreek.includes(tok))) {
      consider(92);
    } else if (glossClean.includes('six hundred')) {
      consider(84);
    }
  } else if (qPrimarySingle === '616') {
    if (wAncGreek.includes('χισ') || wOrigGreek.includes('χισ')) {
      consider(92);
    }
  }

  return best;
}

export function getSplitSiblingIndices(witness: PixelWitnessEntry, targetIndex: number): number[] {
  const words = witness.words || [];
  const target = words[targetIndex];
  if (!target) return [targetIndex];

  const siblings = new Set<number>([targetIndex]);
  const targetFull = normalizeGreek(target.fullAncient || '') || normalizeHebrew(target.fullAncient || '');
  const targetOrig = target.orig;
  const targetStrongs = normalizeStrongsCode(target.strongs);
  const targetIsSplitPart =
    Boolean(target.fullAncient) ||
    Boolean(target.parts && target.parts > 1) ||
    target.ancient.endsWith('-') ||
    target.ancient.startsWith('-');

  for (let i = 0; i < words.length; i += 1) {
    if (i === targetIndex) continue;
    const candidate = words[i];
    const nearIdx = Math.abs(i - targetIndex) <= 2;

    if (targetFull && candidate.fullAncient) {
      const candFull =
        normalizeGreek(candidate.fullAncient) || normalizeHebrew(candidate.fullAncient);
      if (candFull === targetFull && nearIdx) {
        siblings.add(i);
        continue;
      }
    }

    if (
      nearIdx &&
      candidate.orig === targetOrig &&
      (!targetStrongs || normalizeStrongsCode(candidate.strongs) === targetStrongs)
    ) {
      const candIsSplitPart =
        Boolean(candidate.fullAncient) ||
        Boolean(candidate.parts && candidate.parts > 1) ||
        candidate.ancient.endsWith('-') ||
        candidate.ancient.startsWith('-');
      if (targetIsSplitPart || candIsSplitPart || Math.abs(i - targetIndex) === 1) {
        siblings.add(i);
      }
    }
  }

  return Array.from(siblings).sort((a, b) => a - b);
}

export interface MatchedWordOccurrence {
  indices: number[];
  score: number;
}

/**
 * Finds all distinct logical word occurrences in `witness` that best match `query`.
 * Each occurrence bundles true multi-line split siblings together via `getSplitSiblingIndices`,
 * while keeping repeated occurrences of the same word in a verse (e.g. both "Judah" tokens
 * in Isaiah 1:1) strictly separate.
 */
export function findMatchingWordOccurrences(
  witness: PixelWitnessEntry | null | undefined,
  query: PixelWordQuery | null | undefined,
): MatchedWordOccurrence[] {
  if (!witness || !Array.isArray(witness.words) || witness.words.length === 0 || !query) {
    return [];
  }

  const scored = witness.words.map((wd, idx) => ({
    idx,
    score: scoreSingleWord(wd, query),
  }));

  let maxScore = 0;
  for (const item of scored) {
    if (item.score > maxScore) maxScore = item.score;
  }

  if (maxScore <= 0) return [];

  const threshold = maxScore >= 95 ? maxScore - 2 : maxScore;
  const clustersByStart = new Map<number, { indices: Set<number>; score: number }>();

  for (const item of scored) {
    if (item.score < threshold) continue;
    const sibs = getSplitSiblingIndices(witness, item.idx);
    const startIdx = sibs[0] ?? item.idx;
    const existing = clustersByStart.get(startIdx);
    if (existing) {
      for (const s of sibs) existing.indices.add(s);
      if (item.score > existing.score) existing.score = item.score;
    } else {
      clustersByStart.set(startIdx, {
        indices: new Set(sibs),
        score: item.score,
      });
    }
  }

  return Array.from(clustersByStart.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([, cluster]) => ({
      indices: Array.from(cluster.indices).sort((a, b) => a - b),
      score: cluster.score,
    }));
}

/**
 * Returns the 0-based occurrence ordinal of `wordIndex` among logical occurrences
 * of the same word (by Strong's code or normalized script) within `witness`.
 */
export function getWordOccurrenceIndex(
  witness: PixelWitnessEntry | null | undefined,
  wordIndex: number,
): number {
  if (!witness || !Array.isArray(witness.words)) return 0;
  const target = witness.words[wordIndex];
  if (!target) return 0;

  const targetSibs = getSplitSiblingIndices(witness, wordIndex);
  const targetCanonical = targetSibs[0] ?? wordIndex;

  const targetStrongs = normalizeStrongsCode(target.strongs);
  const targetHeb = normalizeHebrew(target.fullAncient || target.ancient || target.orig || '');
  const targetGreek = normalizeGreek(target.fullAncient || target.ancient || target.orig || '');

  const seenStarts = new Set<number>();
  let ordinal = 0;

  for (let i = 0; i < targetCanonical; i += 1) {
    const sibs = getSplitSiblingIndices(witness, i);
    const start = sibs[0] ?? i;
    if (start >= targetCanonical || seenStarts.has(start)) continue;
    seenStarts.add(start);

    const cand = witness.words[start];
    if (!cand) continue;

    if (targetStrongs) {
      if (normalizeStrongsCode(cand.strongs) === targetStrongs) {
        ordinal += 1;
      }
      continue;
    }
    if (targetHeb) {
      const candHeb = normalizeHebrew(cand.fullAncient || cand.ancient || cand.orig || '');
      if (candHeb && candHeb === targetHeb) {
        ordinal += 1;
      }
      continue;
    }
    if (targetGreek) {
      const candGreek = normalizeGreek(cand.fullAncient || cand.ancient || cand.orig || '');
      if (candGreek && candGreek === targetGreek) {
        ordinal += 1;
      }
    }
  }

  return ordinal;
}

export function findBestMatchingWordIndicesWithScore(
  witness: PixelWitnessEntry | null | undefined,
  query: PixelWordQuery | null | undefined,
): { indices: number[]; score: number } {
  const occurrences = findMatchingWordOccurrences(witness, query);
  if (occurrences.length === 0) {
    return { indices: [], score: 0 };
  }

  const occIdx = query?.occurrenceIndex;
  if (typeof occIdx === 'number' && Number.isInteger(occIdx) && occIdx >= 0) {
    const picked = occurrences[Math.min(occIdx, occurrences.length - 1)];
    return { indices: picked.indices, score: picked.score };
  }

  let best = occurrences[0];
  for (let i = 1; i < occurrences.length; i += 1) {
    if (occurrences[i].score > best.score) {
      best = occurrences[i];
    }
  }
  return { indices: best.indices, score: best.score };
}

export function findBestMatchingWordIndices(
  witness: PixelWitnessEntry | null | undefined,
  query: PixelWordQuery | null | undefined,
): number[] {
  return findBestMatchingWordIndicesWithScore(witness, query).indices;
}

export function getWordEntryBoxes(word: PixelWordEntry): PixelWordSegment[] {
  if (Array.isArray(word.segments) && word.segments.length > 0) {
    return word.segments;
  }
  if (Array.isArray(word.boxes) && word.boxes.length > 0) {
    return word.boxes;
  }
  return [{ line: word.line, px: word.px, pct: word.pct }];
}
