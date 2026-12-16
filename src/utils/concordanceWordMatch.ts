import type { OriginalVerseData, OriginalWord } from '../hooks/useBibleText';
import {
  findBestMatchingWordIndices,
  normalizeStrongsCode,
  type PixelWitnessEntry,
  type PixelWordQuery,
} from '../hooks/usePixelLookup';
import { assetUrl } from './assetUrl';

export interface ConcordanceTargetSpec {
  strongs?: string | null;
  relatedStrongs?: string[];
  orig?: string | null;
  ancient?: string | null;
  translit?: string | null;
  gloss?: string | null;
  englishWords?: string[];
  phraseWords?: string[];
  rawQuery?: string | null;
}

export interface ConcordanceWordMatchResult {
  wordIndex: number | null;
  matchedWord: OriginalWord | null;
  pixelWordQuery: PixelWordQuery;
}

const originalChapterCache = new Map<string, Record<string, OriginalVerseData>>();
const originalChapterInFlight = new Map<string, Promise<Record<string, OriginalVerseData>>>();

function normalizeHebrewConsonants(raw: string): string {
  return String(raw || '')
    .replace(/[\u0591-\u05C7]/g, '')
    .replace(/[^\u05D0-\u05EA]/g, '');
}

function stripHebrewPrefix(heb: string): string {
  if (heb.length <= 3) return heb;
  if (/^[והבלמכש]/.test(heb)) {
    const rest = heb.slice(1);
    if (rest.length >= 3) return rest;
  }
  return heb;
}

function normalizeGreekText(raw: string): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[ςϲ]/g, 'σ')
    .replace(/[^α-ω]/g, '');
}

function normalizeLatinToken(raw: string): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function extractEnglishTokens(raw?: string | null): string[] {
  if (!raw) return [];
  return String(raw)
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\([^)]*\)/g, ' ')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .map((t) => t.trim())
    .filter(Boolean);
}

export function buildPixelWordQueryFromTarget(target: ConcordanceTargetSpec): PixelWordQuery {
  const primaryEnglish =
    target.phraseWords?.[0] ||
    target.englishWords?.[0] ||
    (target.rawQuery && /^[a-zA-Z\s"'’]+$/.test(target.rawQuery.trim())
      ? extractEnglishTokens(target.rawQuery)[0]
      : undefined);

  return {
    strongs: target.strongs || undefined,
    orig: target.orig || undefined,
    ancient: target.ancient || undefined,
    translit: target.translit || undefined,
    gloss: target.gloss || undefined,
    englishWord: primaryEnglish || undefined,
    englishPhraseMatch:
      target.phraseWords && target.phraseWords.length > 1
        ? target.phraseWords.join(' ')
        : undefined,
  };
}

export function findConcordanceWordMatchInWords(
  words: OriginalWord[],
  target: ConcordanceTargetSpec,
): ConcordanceWordMatchResult {
  const fallbackQuery = buildPixelWordQueryFromTarget(target);
  if (!Array.isArray(words) || words.length === 0) {
    return { wordIndex: null, matchedWord: null, pixelWordQuery: fallbackQuery };
  }

  // 1. Exact Strong's ID match (G3870 == G03870, H216 == H0216)
  const targetStrongs = normalizeStrongsCode(target.strongs);
  if (targetStrongs) {
    const strongsIdx = words.findIndex(
      (w) => normalizeStrongsCode(w.strongs) === targetStrongs,
    );
    if (strongsIdx >= 0) {
      const w = words[strongsIdx];
      return {
        wordIndex: strongsIdx,
        matchedWord: w,
        pixelWordQuery: {
          strongs: w.strongs || target.strongs || undefined,
          orig: w.orig || target.orig || undefined,
          ancient: w.ancient || target.ancient || undefined,
          translit: w.translit || target.translit || undefined,
          gloss: w.gloss || target.gloss || undefined,
          englishWord: fallbackQuery.englishWord,
        },
      };
    }
  }

  // 1b. Related Strong's root codes for English searches (e.g. "Israel" -> H3478 / H3479 / G2474)
  if (Array.isArray(target.relatedStrongs) && target.relatedStrongs.length > 0) {
    const relatedSet = new Set(
      target.relatedStrongs.map((code) => normalizeStrongsCode(code)).filter(Boolean),
    );
    if (relatedSet.size > 0) {
      const relIdx = words.findIndex((w) => {
        const norm = normalizeStrongsCode(w.strongs);
        return Boolean(norm && relatedSet.has(norm));
      });
      if (relIdx >= 0) {
        const w = words[relIdx];
        return {
          wordIndex: relIdx,
          matchedWord: w,
          pixelWordQuery: {
            strongs: w.strongs || undefined,
            orig: w.orig || undefined,
            ancient: w.ancient || undefined,
            translit: w.translit || undefined,
            gloss: w.gloss || undefined,
            englishWord: fallbackQuery.englishWord,
          },
        };
      }
    }
  }

  // 2. Normalized Hebrew / Greek lemma or surface form (stripping niqqud / diacritics)
  const targetHebForms = Array.from(
    new Set(
      [target.orig, target.ancient, target.rawQuery]
        .map((s) => normalizeHebrewConsonants(s || ''))
        .filter((s) => s.length >= 2),
    ),
  );
  if (targetHebForms.length > 0) {
    for (let i = 0; i < words.length; i += 1) {
      const w = words[i];
      const wOrig = normalizeHebrewConsonants(w.orig);
      const wAnc = normalizeHebrewConsonants(w.ancient);
      const wOrigRoot = stripHebrewPrefix(wOrig);
      const wAncRoot = stripHebrewPrefix(wAnc);
      const matched = targetHebForms.some((tf) => {
        const tfRoot = stripHebrewPrefix(tf);
        return (
          tf === wOrig ||
          tf === wAnc ||
          (tfRoot.length >= 3 && (tfRoot === wOrigRoot || tfRoot === wAncRoot))
        );
      });
      if (matched) {
        return {
          wordIndex: i,
          matchedWord: w,
          pixelWordQuery: {
            strongs: w.strongs || target.strongs || undefined,
            orig: w.orig,
            ancient: w.ancient,
            translit: w.translit || target.translit || undefined,
            gloss: w.gloss || target.gloss || undefined,
            englishWord: fallbackQuery.englishWord,
          },
        };
      }
    }
  }

  const targetGreekForms = Array.from(
    new Set(
      [target.orig, target.ancient, target.rawQuery]
        .map((s) => normalizeGreekText(s || ''))
        .filter((s) => s.length >= 2),
    ),
  );
  if (targetGreekForms.length > 0) {
    for (let i = 0; i < words.length; i += 1) {
      const w = words[i];
      const wOrig = normalizeGreekText(w.orig);
      const wAnc = normalizeGreekText(w.ancient);
      const matched = targetGreekForms.some(
        (tg) =>
          tg === wOrig ||
          tg === wAnc ||
          (tg.length >= 4 && (wOrig.includes(tg) || wAnc.includes(tg))),
      );
      if (matched) {
        return {
          wordIndex: i,
          matchedWord: w,
          pixelWordQuery: {
            strongs: w.strongs || target.strongs || undefined,
            orig: w.orig,
            ancient: w.ancient,
            translit: w.translit || target.translit || undefined,
            gloss: w.gloss || target.gloss || undefined,
            englishWord: fallbackQuery.englishWord,
          },
        };
      }
    }
  }

  // 3. Transliteration match
  const targetTranslit = normalizeLatinToken(target.translit || '');
  if (targetTranslit.length >= 3) {
    const trIdx = words.findIndex((w) => {
      const wt = normalizeLatinToken(w.translit);
      return wt === targetTranslit || (wt.length >= 4 && wt.startsWith(targetTranslit.slice(0, 4)));
    });
    if (trIdx >= 0) {
      const w = words[trIdx];
      return {
        wordIndex: trIdx,
        matchedWord: w,
        pixelWordQuery: {
          strongs: w.strongs || target.strongs || undefined,
          orig: w.orig,
          ancient: w.ancient,
          translit: w.translit,
          gloss: w.gloss,
          englishWord: fallbackQuery.englishWord,
        },
      };
    }
  }

  // 4. English gloss / translation token match (requires a strong match >= 85)
  const englishCandidates = Array.from(
    new Set([
      ...(target.phraseWords ?? []),
      ...(target.englishWords ?? []),
      ...extractEnglishTokens(target.gloss),
      ...(fallbackQuery.englishWord ? [fallbackQuery.englishWord] : []),
    ]),
  ).filter((t) => t.length >= 2);

  if (englishCandidates.length > 0) {
    const syntheticWitness: PixelWitnessEntry = {
      manuscriptId: 'original',
      manuscriptName: 'original',
      siglum: '',
      dateDisplay: '',
      language: '',
      folio: '',
      imagePath: '',
      imageWidth: 1000,
      imageHeight: 1000,
      precision: 'word-exact',
      column: 1,
      lineStart: 1,
      lineEnd: 1,
      verseBoxPx: { x: 0, y: 0, w: 100, h: 100 },
      verseBoxPct: { x: 0, y: 0, w: 100, h: 100 },
      words: words.map((w, idx) => ({
        idx,
        orig: w.orig,
        ancient: w.ancient,
        gloss: w.gloss,
        strongs: w.strongs,
        translit: w.translit,
        px: { x: 0, y: 0, w: 0, h: 0 },
        pct: { x: 0, y: 0, w: 0, h: 0 },
      })),
    };

    for (const candidate of englishCandidates) {
      const matchedIndices = findBestMatchingWordIndices(syntheticWitness, {
        englishWord: candidate,
        gloss: target.gloss || undefined,
      });
      if (matchedIndices.length > 0) {
        const idx = matchedIndices[0];
        const w = words[idx];
        // Verify this isn't a weak accidental match when searching an English word
        const glossTokens = extractEnglishTokens(w.gloss);
        const normCand = normalizeLatinToken(candidate);
        const hasReasonableOverlap = glossTokens.some(
          (gt) =>
            gt === normCand ||
            (normCand.length >= 4 &&
              gt.length >= 4 &&
              (gt.startsWith(normCand.slice(0, 4)) || normCand.startsWith(gt.slice(0, 4)))),
        );

        if (hasReasonableOverlap) {
          return {
            wordIndex: idx,
            matchedWord: w,
            pixelWordQuery: {
              strongs: w.strongs || target.strongs || undefined,
              orig: w.orig,
              ancient: w.ancient,
              translit: w.translit,
              gloss: w.gloss,
              englishWord: candidate,
            },
          };
        }
      }
    }
  }

  return { wordIndex: null, matchedWord: null, pixelWordQuery: fallbackQuery };
}

async function loadOriginalChapterVerses(
  bookId: string,
  chapter: number,
): Promise<Record<string, OriginalVerseData>> {
  const key = `${bookId}:${chapter}`;
  const cached = originalChapterCache.get(key);
  if (cached) return cached;

  const existing = originalChapterInFlight.get(key);
  if (existing) return existing;

  const url = assetUrl(`/bible-text/original/${encodeURIComponent(bookId)}/${chapter}.json`);
  const promise = fetch(url)
    .then(async (res) => {
      if (!res.ok) return {};
      const data = (await res.json()) as { verses?: Record<string, OriginalVerseData> };
      const verses = data.verses ?? {};
      originalChapterCache.set(key, verses);
      return verses;
    })
    .catch(() => ({}))
    .finally(() => {
      originalChapterInFlight.delete(key);
    });

  originalChapterInFlight.set(key, promise);
  return promise;
}

export async function resolveConcordanceWordMatch(
  bookId: string,
  chapter: number,
  verse: number,
  target: ConcordanceTargetSpec,
): Promise<ConcordanceWordMatchResult> {
  const verses = await loadOriginalChapterVerses(bookId, chapter);
  const verseData = verses[String(verse)];
  const words = verseData?.words ?? [];
  return findConcordanceWordMatchInWords(words, target);
}
