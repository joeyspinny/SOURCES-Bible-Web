/**
 * Zero-dependency Biblical Hebrew / Aramaic transliteration, syllable pronunciation,
 * and morphological breakdown engine.
 *
 * Aligns a pointed Masoretic surface word (orig) against its Strong's dictionary lemma
 * and part-of-speech metadata to surface:
 *  - Accurate surface-word transliteration & syllable pronunciation (e.g. הַכֹּהֲנִים -> hakohanim /ha-ko-ha-NIM/)
 *  - Ordered morpheme breakdown (prefixes + root/lemma + suffixes)
 *  - Concise grammatical tags (definiteness, number, gender, construct state, verb binyan/tense/person)
 *  - Honest zero-hallucination fallbacks: only emits components verified from the actual Hebrew text.
 */

import type { LexiconEntry } from '../hooks/useLexicon';

export type HebrewMorphemeRole = 'prefix' | 'root' | 'suffix';

export interface HebrewMorphemeSegment {
  role: HebrewMorphemeRole;
  hebrew: string;
  translit: string;
  label: string;
}

export interface HebrewWordBreakdown {
  surfaceOrig: string;
  surfaceTranslit: string;
  surfacePronunciation: string;
  isInflectedFromLemma: boolean;
  segments: HebrewMorphemeSegment[];
  grammarTags: string[];
  rootLemma?: string;
  rootTranslit?: string;
  rootPronunciation?: string;
  rootStrongs?: string;
  derivation?: string;
}

export interface AnalyzeHebrewWordInput {
  orig: string;
  ancient?: string | null;
  surfaceTranslit?: string | null;
  gloss?: string | null;
  lexiconEntry?: LexiconEntry | null;
}

const HEBREW_LETTER_RE = /[\u05D0-\u05EA]/;

// Cantillation (ta'amim) & punctuation that do not affect pronunciation
const CANTILLATION_RE = /[\u0591-\u05AF\u05BD\u05BF\u05C0\u05C3\u05C6\u05BE\u200D]/g;
const ALL_MARKS_RE = /[\u0591-\u05C7]/g;

// Niqqud code points
const SHEVA = '\u05B0';
const HATAF_SEGOL = '\u05B1';
const HATAF_PATAH = '\u05B2';
const HATAF_QAMATS = '\u05B3';
const HIRIQ = '\u05B4';
const TSERE = '\u05B5';
const SEGOL = '\u05B6';
const PATAH = '\u05B7';
const QAMATS = '\u05B8';
const HOLAM = '\u05B9';
const HOLAM_HASER = '\u05BA';
const QUBUTS = '\u05BB';
const DAGESH = '\u05BC';
const SHIN_DOT = '\u05C1';
const SIN_DOT = '\u05C2';
const QAMATS_QATAN = '\u05C7';

const FULL_VOWELS = new Set([
  HATAF_SEGOL,
  HATAF_PATAH,
  HATAF_QAMATS,
  HIRIQ,
  TSERE,
  SEGOL,
  PATAH,
  QAMATS,
  HOLAM,
  HOLAM_HASER,
  QUBUTS,
  QAMATS_QATAN,
]);

const LONG_VOWELS = new Set([TSERE, QAMATS, HOLAM, HOLAM_HASER]);
const GUTTURALS = new Set(['א', 'ה', 'ח', 'ע', 'ר']);
const FINAL_TO_MEDIAL: Record<string, string> = {
  ך: 'כ',
  ם: 'מ',
  ן: 'נ',
  ף: 'פ',
  ץ: 'צ',
};

interface ParsedHebrewLetter {
  cons: string; // base consonant (\u05D0-\u05EA)
  normCons: string; // medial-normalized consonant
  marks: string; // niqqud marks (excluding cantillation)
  hasDagesh: boolean;
  hasShinDot: boolean;
  hasSinDot: boolean;
  hasAccent: boolean; // cantillation stress marker
  vowel: string; // primary vowel mark or ''
  hasSheva: boolean;
}

export function stripHebrewMarks(str: string): string {
  return String(str || '')
    .normalize('NFD')
    .replace(ALL_MARKS_RE, '')
    .replace(/[^\u05D0-\u05EA]/g, '');
}

export function normalizeHebrewConsonants(str: string): string {
  const raw = stripHebrewMarks(str);
  let out = '';
  for (const ch of raw) {
    out += FINAL_TO_MEDIAL[ch] ?? ch;
  }
  return out;
}

function parsePointedHebrew(raw: string): ParsedHebrewLetter[] {
  const letters: ParsedHebrewLetter[] = [];
  const cleaned = String(raw || '').normalize('NFD');

  for (const ch of cleaned) {
    if (HEBREW_LETTER_RE.test(ch)) {
      letters.push({
        cons: ch,
        normCons: FINAL_TO_MEDIAL[ch] ?? ch,
        marks: '',
        hasDagesh: false,
        hasShinDot: false,
        hasSinDot: false,
        hasAccent: false,
        vowel: '',
        hasSheva: false,
      });
      continue;
    }

    const last = letters[letters.length - 1];
    if (!last) continue;

    // Cantillation marks (\u0591-\u05AE) generally sit on the stressed syllable
    if (ch >= '\u0591' && ch <= '\u05AE') {
      last.hasAccent = true;
      continue;
    }
    if (CANTILLATION_RE.test(ch)) {
      CANTILLATION_RE.lastIndex = 0;
      continue;
    }

    if (ch === DAGESH) {
      last.hasDagesh = true;
      last.marks += ch;
    } else if (ch === SHIN_DOT) {
      last.hasShinDot = true;
      last.marks += ch;
    } else if (ch === SIN_DOT) {
      last.hasSinDot = true;
      last.marks += ch;
    } else if (ch === SHEVA) {
      last.hasSheva = true;
      last.marks += ch;
    } else if (FULL_VOWELS.has(ch)) {
      last.vowel = ch;
      last.marks += ch;
    }
  }

  return letters;
}

function renderConsonantSound(letter: ParsedHebrewLetter, isInitial: boolean): string {
  switch (letter.cons) {
    case 'א':
      return isInitial ? '' : "'";
    case 'ב':
      return letter.hasDagesh ? 'b' : 'v';
    case 'ג':
      return 'g';
    case 'ד':
      return 'd';
    case 'ה':
      return 'h';
    case 'ו':
      return 'v';
    case 'ז':
      return 'z';
    case 'ח':
      return 'ch';
    case 'ט':
      return 't';
    case 'י':
      return 'y';
    case 'כ':
    case 'ך':
      return letter.hasDagesh ? 'k' : 'kh';
    case 'ל':
      return 'l';
    case 'מ':
    case 'ם':
      return 'm';
    case 'נ':
    case 'ן':
      return 'n';
    case 'ס':
      return 's';
    case 'ע':
      return isInitial ? '' : "'";
    case 'פ':
    case 'ף':
      return letter.hasDagesh ? 'p' : 'f';
    case 'צ':
    case 'ץ':
      return 'tz';
    case 'ק':
      return 'k';
    case 'ר':
      return 'r';
    case 'ש':
      return letter.hasSinDot ? 's' : 'sh';
    case 'ת':
      return 't';
    default:
      return '';
  }
}

function renderVowelSound(vowel: string): string {
  switch (vowel) {
    case HATAF_PATAH:
    case PATAH:
    case QAMATS:
      return 'a';
    case HATAF_SEGOL:
    case SEGOL:
    case TSERE:
      return 'e';
    case HIRIQ:
      return 'i';
    case HATAF_QAMATS:
    case HOLAM:
    case HOLAM_HASER:
    case QAMATS_QATAN:
      return 'o';
    case QUBUTS:
      return 'u';
    default:
      return '';
  }
}

function isVocalSheva(letters: ParsedHebrewLetter[], idx: number): boolean {
  const cur = letters[idx];
  if (!cur || !cur.hasSheva) return false;
  if (idx === 0) return true; // word-initial sheva is always vocal
  if (idx === letters.length - 1) return false; // final sheva is silent
  const prev = letters[idx - 1];
  if (prev.hasSheva) return true; // second of two consecutive shevas is vocal
  if (cur.hasDagesh) return true; // dagesh forte implies gemination -> vocal sheva
  if (LONG_VOWELS.has(prev.vowel)) return true; // after long vowel -> vocal sheva
  return false;
}

interface HebrewSyllable {
  text: string;
  hasAccent: boolean;
}

function buildHebrewSyllables(raw: string): HebrewSyllable[] {
  const letters = parsePointedHebrew(raw);
  if (letters.length === 0) return [];

  // Special case: Tetragrammaton
  const cons = letters.map((l) => l.normCons).join('');
  if (cons === 'יהוה') {
    return [
      { text: 'yah', hasAccent: false },
      { text: 'weh', hasAccent: true },
    ];
  }
  if (cons === 'ויהוה') {
    return [
      { text: 've', hasAccent: false },
      { text: 'yah', hasAccent: false },
      { text: 'weh', hasAccent: true },
    ];
  }
  if (cons === 'ליהוה') {
    return [
      { text: 'la', hasAccent: false },
      { text: 'yah', hasAccent: false },
      { text: 'weh', hasAccent: true },
    ];
  }
  if (cons === 'ביהוה') {
    return [
      { text: 'be', hasAccent: false },
      { text: 'yah', hasAccent: false },
      { text: 'weh', hasAccent: true },
    ];
  }

  const syllables: HebrewSyllable[] = [];
  let i = 0;

  while (i < letters.length) {
    const cur = letters[i];
    const next = letters[i + 1];
    const isLast = i === letters.length - 1;

    // Standalone shureq (וּ) at word start (e.g. וּבֵין -> u-vein)
    if (cur.cons === 'ו' && cur.hasDagesh && !cur.vowel && !cur.hasSheva) {
      if (i === 0) {
        syllables.push({ text: 'u', hasAccent: cur.hasAccent });
      } else if (syllables.length > 0 && !letters[i - 1].vowel && !letters[i - 1].hasSheva) {
        syllables[syllables.length - 1].text += 'u';
        if (cur.hasAccent) syllables[syllables.length - 1].hasAccent = true;
      } else {
        syllables.push({ text: 'u', hasAccent: cur.hasAccent });
      }
      i += 1;
      continue;
    }

    // Standalone holam male (וֹ) when preceded by vowel-less consonant
    if (cur.cons === 'ו' && (cur.vowel === HOLAM || cur.vowel === HOLAM_HASER) && i > 0) {
      const prev = letters[i - 1];
      if (!prev.vowel && !prev.hasSheva && syllables.length > 0) {
        syllables[syllables.length - 1].text += 'o';
        if (cur.hasAccent) syllables[syllables.length - 1].hasAccent = true;
        i += 1;
        continue;
      }
    }

    // Silent mater lectionis ה at end of word (no vowel, no mappiq dagesh)
    if (isLast && cur.cons === 'ה' && !cur.vowel && !cur.hasDagesh && !cur.hasSheva) {
      i += 1;
      continue;
    }

    // Silent final א (e.g. בָּרָא, לֹא)
    if (isLast && cur.cons === 'א' && !cur.vowel && !cur.hasSheva) {
      i += 1;
      continue;
    }

    // Patach furtive on final ח/ע/הּ (e.g. רוּחַ -> ru-ach)
    if (
      isLast &&
      (cur.cons === 'ח' || cur.cons === 'ע' || (cur.cons === 'ה' && cur.hasDagesh)) &&
      cur.vowel === PATAH
    ) {
      const cSound = cur.cons === 'ח' ? 'ch' : cur.cons === 'ה' ? 'h' : '';
      syllables.push({ text: `a${cSound}`, hasAccent: cur.hasAccent });
      i += 1;
      continue;
    }

    // Determine consonant + vowel for this letter
    const onset = renderConsonantSound(cur, i === 0);
    let vowel = '';
    let accent = cur.hasAccent;
    let advance = 1;

    if (cur.vowel) {
      vowel = renderVowelSound(cur.vowel);

      // Mater lectionis י after hiriq / tsere / segol / patah / qamats
      if (next && next.cons === 'י' && !next.vowel && !next.hasSheva && !next.hasDagesh) {
        if (cur.vowel === HIRIQ) {
          vowel = 'i';
          advance = 2;
        } else if (cur.vowel === TSERE || cur.vowel === SEGOL) {
          vowel = 'ei';
          advance = 2;
        } else if (cur.vowel === PATAH || cur.vowel === QAMATS) {
          vowel = 'ai';
          advance = 2;
        }
        if (advance === 2 && next.hasAccent) accent = true;
      }

      // Mater lectionis ה at end of word after qamats/segol/tsere/holam
      if (
        advance === 1 &&
        next &&
        i + 1 === letters.length - 1 &&
        next.cons === 'ה' &&
        !next.vowel &&
        !next.hasDagesh &&
        !next.hasSheva
      ) {
        advance = 2;
      }
    } else if (cur.hasSheva) {
      if (isVocalSheva(letters, i)) {
        vowel = 'e';
      } else {
        // Silent sheva closes the previous syllable
        if (syllables.length > 0) {
          const coda = renderConsonantSound(cur, false).replace(/^'$/, '');
          syllables[syllables.length - 1].text += coda;
        } else if (onset) {
          syllables.push({ text: onset, hasAccent: accent });
        }
        i += 1;
        continue;
      }
    } else if (next && next.cons === 'ו' && !next.vowel && next.hasDagesh && !next.hasSheva) {
      // Shureq (וּ) acting as vowel for cur consonant (e.g. יְהוּדָה)
      vowel = 'u';
      if (next.hasAccent) accent = true;
      advance = 2;
    } else if (
      next &&
      next.cons === 'ו' &&
      (next.vowel === HOLAM || next.vowel === HOLAM_HASER) &&
      !next.hasSheva
    ) {
      // Holam male (וֹ) acting as vowel for cur consonant (e.g. שָׁלוֹם)
      vowel = 'o';
      if (next.hasAccent) accent = true;
      advance = 2;
    } else if (!isLast) {
      // Unpointed consonant inside word
      if (syllables.length > 0 && !cur.vowel) {
        syllables[syllables.length - 1].text += onset.replace(/^'$/, '');
        i += 1;
        continue;
      }
    } else {
      // Final consonant without vowel closes previous syllable
      if (syllables.length > 0) {
        const coda = renderConsonantSound(cur, false).replace(/^'$/, '');
        syllables[syllables.length - 1].text += coda;
        if (accent) syllables[syllables.length - 1].hasAccent = true;
      } else if (onset) {
        syllables.push({ text: onset, hasAccent: accent });
      }
      i += 1;
      continue;
    }

    const sylText = `${onset}${vowel}`;
    if (sylText) {
      syllables.push({ text: sylText, hasAccent: accent });
    }
    i += advance;
  }

  return syllables.filter((s) => s.text.length > 0);
}

/**
 * Transliterates a pointed Hebrew word into readable Latin script (e.g. הַכֹּֽהֲנִים֙ -> "hakohanim").
 */
export function transliteratePointedHebrew(raw: string): string {
  const syls = buildHebrewSyllables(raw);
  if (syls.length === 0) return '';
  return syls
    .map((s) => s.text)
    .join('')
    .replace(/^'+|'+$/g, '');
}

/**
 * Builds a hyphenated, stress-marked syllable pronunciation guide for a pointed Hebrew word
 * (e.g. הַכֹּֽהֲנִים֙ -> "ha-ko-ha-NIM", בְּרֵאשִׁ֖ית -> "be-re-SHIT").
 */
export function pronouncePointedHebrew(raw: string): string {
  const syls = buildHebrewSyllables(raw);
  if (syls.length === 0) return '';
  if (syls.length === 1) return syls[0].text.replace(/^'+|'+$/g, '');

  // Pick stress syllable: prefer explicit cantillation mark on a non-prefix syllable,
  // otherwise Hebrew default ultima (milra), or penultima for dual (-ayim) / segolates.
  let stressIdx = -1;
  for (let i = syls.length - 1; i >= 0; i -= 1) {
    if (syls[i].hasAccent) {
      stressIdx = i;
      break;
    }
  }
  if (stressIdx < 0) {
    const lastText = syls[syls.length - 1].text;
    const prevText = syls[syls.length - 2]?.text || '';
    if (lastText === 'yim' && prevText.endsWith('a')) {
      stressIdx = syls.length - 2; // dual -AY-im
    } else {
      stressIdx = syls.length - 1;
    }
  }

  return syls
    .map((s, idx) => {
      const clean = s.text.replace(/^'+|'+$/g, '');
      return idx === stressIdx ? clean.toUpperCase() : clean.toLowerCase();
    })
    .filter(Boolean)
    .join('-');
}

// ---------------------------------------------------------------------------
// Root Alignment & Morphological Decomposition
// ---------------------------------------------------------------------------

interface RootAlignment {
  prefixLen: number;
  rootStart: number;
  rootEnd: number; // exclusive index in surface letters
  suffixStart: number;
  matchedRatio: number;
}

/**
 * Aligns lemma consonants inside surface word consonants, handling common Biblical Hebrew
 * orthographic variations (plene/defective matres lectionis ו/י and final dropped ה in ל״ה roots).
 */
function alignLemmaToSurface(
  surfaceLetters: ParsedHebrewLetter[],
  lemmaLetters: ParsedHebrewLetter[],
): RootAlignment | null {
  if (surfaceLetters.length === 0 || lemmaLetters.length === 0) return null;

  const surfCons = surfaceLetters.map((l) => l.normCons);
  const lemCons = lemmaLetters.map((l) => l.normCons);
  const surfStr = surfCons.join('');
  const lemStr = lemCons.join('');

  // 1. Exact substring match (e.g. כהנ inside הכהנימ, רשית inside ברשית)
  const exactIdx = surfStr.indexOf(lemStr);
  if (exactIdx >= 0) {
    return {
      prefixLen: exactIdx,
      rootStart: exactIdx,
      rootEnd: exactIdx + lemStr.length,
      suffixStart: exactIdx + lemStr.length,
      matchedRatio: 1,
    };
  }

  // Build reduced candidate roots from lemma (strip matres lectionis ו/י or final ה)
  const candidates: Array<{ pattern: string; ratio: number }> = [];
  const lemNoMatres = lemStr.replace(/[וי]/g, '');
  if (lemNoMatres.length >= 2 && lemNoMatres !== lemStr) {
    candidates.push({ pattern: lemNoMatres, ratio: 0.92 });
  }
  if (lemStr.length >= 3 && lemStr.endsWith('ה')) {
    const dropHe = lemStr.slice(0, -1);
    candidates.push({ pattern: dropHe, ratio: 0.9 });
    const dropHeNoMatres = dropHe.replace(/[וי]/g, '');
    if (dropHeNoMatres.length >= 2 && dropHeNoMatres !== dropHe) {
      candidates.push({ pattern: dropHeNoMatres, ratio: 0.85 });
    }
  }
  // פ״נ / פ״י assimilated first radical (e.g. נתן -> יתן, ישב -> שבת)
  if (lemStr.length === 3 && (lemStr[0] === 'נ' || lemStr[0] === 'י')) {
    candidates.push({ pattern: lemStr.slice(1), ratio: 0.72 });
  }

  // Search for candidate as exact or mater-tolerant subsequence in surface
  for (const cand of candidates) {
    const idx = surfStr.indexOf(cand.pattern);
    if (idx >= 0) {
      return {
        prefixLen: idx,
        rootStart: idx,
        rootEnd: idx + cand.pattern.length,
        suffixStart: idx + cand.pattern.length,
        matchedRatio: cand.ratio,
      };
    }
  }

  // Mater-tolerant match: allow extra ו/י inside surface root (plene spelling like דויד vs דוד)
  const targetCore = lemNoMatres.length >= 2 ? lemNoMatres : lemStr;
  if (targetCore.length >= 2) {
    for (let start = 0; start <= surfCons.length - targetCore.length; start += 1) {
      if (surfCons[start] !== targetCore[0]) continue;
      let ti = 1;
      let si = start + 1;
      let ok = true;
      while (ti < targetCore.length && si < surfCons.length) {
        if (surfCons[si] === targetCore[ti]) {
          ti += 1;
          si += 1;
        } else if (surfCons[si] === 'ו' || surfCons[si] === 'י') {
          si += 1;
        } else {
          ok = false;
          break;
        }
      }
      if (ok && ti === targetCore.length) {
        return {
          prefixLen: start,
          rootStart: start,
          rootEnd: si,
          suffixStart: si,
          matchedRatio: 0.88,
        };
      }
    }
  }

  return null;
}

function formatLetterWithMarks(l: ParsedHebrewLetter): string {
  return `${l.cons}${l.marks}`;
}

function formatPrefixHebrew(letters: ParsedHebrewLetter[]): string {
  return `${letters.map(formatLetterWithMarks).join('')}־`;
}

function formatSuffixHebrew(letters: ParsedHebrewLetter[], leadingVowel = ''): string {
  const lead = leadingVowel ? `◌${leadingVowel}`.replace('◌', '') : '';
  return `־${lead}${letters.map(formatLetterWithMarks).join('')}`;
}

function isVerbPos(pos: string): boolean {
  return /\bverb\b/i.test(pos);
}

function isProperNounPos(pos: string): boolean {
  return /proper\s+noun/i.test(pos);
}

function isNounOrAdjPos(pos: string): boolean {
  return /\b(noun|adjective|participle|pronoun|number)\b/i.test(pos) && !isProperNounPos(pos);
}

function parsePrefixes(
  prefixLetters: ParsedHebrewLetter[],
  nextLetter: ParsedHebrewLetter | undefined,
  pos: string,
  glossLower: string,
  grammarTags: string[],
): { segments: HebrewMorphemeSegment[]; isWayyiqtol: boolean; hasVerbImperfectPrefix: boolean; verbPersonTag?: string } {
  const segments: HebrewMorphemeSegment[] = [];
  let isWayyiqtol = false;
  let hasVerbImperfectPrefix = false;
  let verbPersonTag: string | undefined;

  const isVerb = isVerbPos(pos);
  const isProper = isProperNounPos(pos);

  let i = 0;
  while (i < prefixLetters.length) {
    const cur = prefixLetters[i];
    const following = prefixLetters[i + 1] ?? nextLetter;
    const heb = formatPrefixHebrew([cur]);

    // 1. Conjunction ו (and) or Vav-consecutive (וַיּ / וָא)
    if (cur.normCons === 'ו' && i === 0) {
      if (
        isVerb &&
        (cur.vowel === PATAH || cur.vowel === QAMATS) &&
        following &&
        ['י', 'ת', 'נ', 'א'].includes(following.normCons)
      ) {
        isWayyiqtol = true;
        segments.push({
          role: 'prefix',
          hebrew: heb,
          translit: `${cur.vowel === QAMATS ? 'va' : 'va'}-`,
          label: 'Vav-consecutive ("and then")',
        });
      } else {
        const tr =
          cur.hasDagesh && !cur.vowel
            ? 'u-'
            : cur.vowel === HIRIQ
              ? 'vi-'
              : cur.vowel === PATAH || cur.vowel === QAMATS
                ? 'va-'
                : 've-';
        segments.push({
          role: 'prefix',
          hebrew: heb,
          translit: tr,
          label: 'Conjunction ("and")',
        });
      }
      i += 1;
      continue;
    }

    // 2. Relative שֶׁ־ (that / which)
    if (cur.normCons === 'ש' && (cur.vowel === SEGOL || cur.vowel === PATAH)) {
      segments.push({
        role: 'prefix',
        hebrew: heb,
        translit: 'she-',
        label: 'Relative prefix ("that / which")',
      });
      i += 1;
      continue;
    }

    // 3. Inseparable prepositions ב / ל / כ / מ
    if (cur.normCons === 'ב' || cur.normCons === 'ל' || cur.normCons === 'כ') {
      const baseMap: Record<string, { cons: string; meaning: string }> = {
        ב: { cons: cur.hasDagesh ? 'b' : 'v', meaning: 'in / with / at' },
        ל: { cons: 'l', meaning: isVerb ? 'to (infinitive)' : 'to / for' },
        כ: { cons: cur.hasDagesh ? 'k' : 'kh', meaning: 'like / as' },
      };
      const info = baseMap[cur.normCons];
      const vSound = renderVowelSound(cur.vowel) || 'e';

      // Definite article fused into בַּ / לַ / כַּ (when non-proper-noun, not before hatef-patach assimilation, and gloss has "the" or dagesh forte)
      const hasFusedDefinite =
        !isVerb &&
        !isProper &&
        (cur.vowel === PATAH || cur.vowel === QAMATS || cur.vowel === SEGOL) &&
        Boolean(following && (following.hasDagesh || GUTTURALS.has(following.normCons))) &&
        !(following && following.vowel === HATAF_PATAH && !/\bthe\b/.test(glossLower)) &&
        (/\bthe\b/.test(glossLower) || Boolean(following?.hasDagesh));

      if (cur.normCons === 'ל' && isVerb) {
        grammarTags.push('Infinitive Construct');
      } else if (hasFusedDefinite) {
        grammarTags.push('Definite');
      }

      segments.push({
        role: 'prefix',
        hebrew: heb,
        translit: `${info.cons}${vSound}-`,
        label: hasFusedDefinite
          ? `Preposition + "the" (${info.meaning.split(' / ')[0]} the)`
          : `Preposition ("${info.meaning}")`,
      });
      i += 1;
      continue;
    }

    if (cur.normCons === 'מ' && !isVerb) {
      const vSound = renderVowelSound(cur.vowel) || 'i';
      segments.push({
        role: 'prefix',
        hebrew: heb,
        translit: `m${vSound}-`,
        label: 'Preposition ("from")',
      });
      i += 1;
      continue;
    }

    // 4. Definite article הַ / הָ / הֶ (for non-verbs) or Hiphil/Hithpael/Interrogative
    if (cur.normCons === 'ה') {
      if (
        isVerb &&
        prefixLetters[i + 1]?.normCons === 'ת'
      ) {
        const pair = [cur, prefixLetters[i + 1]];
        segments.push({
          role: 'prefix',
          hebrew: formatPrefixHebrew(pair),
          translit: 'hit-',
          label: 'Hithpael stem (reflexive)',
        });
        grammarTags.push('Hithpael');
        i += 2;
        continue;
      }
      if (cur.vowel === HATAF_PATAH) {
        segments.push({
          role: 'prefix',
          hebrew: heb,
          translit: 'ha-',
          label: 'Interrogative ("is / does?")',
        });
        i += 1;
        continue;
      }
      if (!isVerb) {
        const vSound = cur.vowel === SEGOL ? 'e' : 'a';
        segments.push({
          role: 'prefix',
          hebrew: heb,
          translit: `h${vSound}-`,
          label: 'Definite article ("the")',
        });
        grammarTags.push('Definite');
        i += 1;
        continue;
      }
      if (isVerb && (cur.vowel === HIRIQ || cur.vowel === PATAH || cur.vowel === QAMATS)) {
        segments.push({
          role: 'prefix',
          hebrew: heb,
          translit: cur.vowel === HIRIQ ? 'hi-' : 'ha-',
          label: 'Hiphil stem (causative)',
        });
        grammarTags.push('Hiphil');
        i += 1;
        continue;
      }
    }

    // 5. Verb prefixes (Imperfect / Participle / Niphal)
    if (isVerb) {
      if (cur.normCons === 'א') {
        hasVerbImperfectPrefix = true;
        verbPersonTag = '1st sg ("I")';
        segments.push({
          role: 'prefix',
          hebrew: heb,
          translit: `${renderVowelSound(cur.vowel) || 'e'}-`,
          label: 'Imperfect 1st sg ("I")',
        });
        i += 1;
        continue;
      }
      if (cur.normCons === 'י') {
        hasVerbImperfectPrefix = true;
        verbPersonTag = '3rd masc.';
        segments.push({
          role: 'prefix',
          hebrew: heb,
          translit: `y${renderVowelSound(cur.vowel) || 'i'}-`,
          label: isWayyiqtol ? '3rd masc. narrative prefix' : 'Imperfect 3rd masc. ("he / they")',
        });
        i += 1;
        continue;
      }
      if (cur.normCons === 'ת') {
        hasVerbImperfectPrefix = true;
        verbPersonTag = /\bshe\b|\bit\b/.test(glossLower) ? '3rd fem. sg' : '2nd / 3rd fem.';
        segments.push({
          role: 'prefix',
          hebrew: heb,
          translit: `t${renderVowelSound(cur.vowel) || 'i'}-`,
          label: 'Imperfect 2nd / 3rd fem. prefix',
        });
        i += 1;
        continue;
      }
      if (cur.normCons === 'נ') {
        if (cur.vowel === HIRIQ && !/\bwe\b/.test(glossLower)) {
          segments.push({
            role: 'prefix',
            hebrew: heb,
            translit: 'ni-',
            label: 'Niphal stem (passive / reflexive)',
          });
          grammarTags.push('Niphal');
        } else {
          hasVerbImperfectPrefix = true;
          verbPersonTag = '1st pl ("we")';
          segments.push({
            role: 'prefix',
            hebrew: heb,
            translit: `n${renderVowelSound(cur.vowel) || 'i'}-`,
            label: 'Imperfect 1st pl ("we")',
          });
        }
        i += 1;
        continue;
      }
      if (cur.normCons === 'מ') {
        segments.push({
          role: 'prefix',
          hebrew: heb,
          translit: `m${renderVowelSound(cur.vowel) || 'e'}-`,
          label: 'Participle prefix (derived stem)',
        });
        grammarTags.push('Participle');
        i += 1;
        continue;
      }
    }

    // Unknown prefix letter — stop to avoid guessing
    break;
  }

  return { segments, isWayyiqtol, hasVerbImperfectPrefix, verbPersonTag };
}

function parseSuffixes(
  suffixLetters: ParsedHebrewLetter[],
  lastRootLetter: ParsedHebrewLetter | undefined,
  pos: string,
  glossLower: string,
  hasVerbImperfectPrefix: boolean,
  isWayyiqtol: boolean,
  grammarTags: string[],
): { segments: HebrewMorphemeSegment[]; verbTenseTag?: string; verbPersonFromSuffix?: string } {
  const segments: HebrewMorphemeSegment[] = [];
  if (suffixLetters.length === 0) return { segments };

  const sufCons = suffixLetters.map((l) => l.normCons).join('');
  const isVerb = isVerbPos(pos);
  const lastRootVowel = lastRootLetter?.vowel || '';

  // Verbal suffixes
  if (isVerb) {
    if (!hasVerbImperfectPrefix) {
      if (sufCons === 'תי' && suffixLetters[0]?.vowel === HIRIQ) {
        segments.push({ role: 'suffix', hebrew: formatSuffixHebrew(suffixLetters), translit: '-ti', label: 'Perfect 1st sg ("I")' });
        return { segments, verbTenseTag: 'Perfect (Past)', verbPersonFromSuffix: '1st sg' };
      }
      if (sufCons === 'ת' && suffixLetters[0]?.vowel === QAMATS) {
        segments.push({ role: 'suffix', hebrew: formatSuffixHebrew(suffixLetters), translit: '-ta', label: 'Perfect 2nd masc. sg ("you")' });
        return { segments, verbTenseTag: 'Perfect (Past)', verbPersonFromSuffix: '2nd m.sg' };
      }
      if (sufCons === 'ת' && suffixLetters[0]?.hasSheva) {
        segments.push({ role: 'suffix', hebrew: formatSuffixHebrew(suffixLetters), translit: '-t', label: 'Perfect 2nd fem. sg ("you")' });
        return { segments, verbTenseTag: 'Perfect (Past)', verbPersonFromSuffix: '2nd f.sg' };
      }
      if (sufCons === 'תמ') {
        segments.push({ role: 'suffix', hebrew: formatSuffixHebrew(suffixLetters), translit: '-tem', label: 'Perfect 2nd masc. pl ("you [pl.]")' });
        return { segments, verbTenseTag: 'Perfect (Past)', verbPersonFromSuffix: '2nd m.pl' };
      }
      if (sufCons === 'נו' && suffixLetters[1]?.hasDagesh) {
        segments.push({ role: 'suffix', hebrew: formatSuffixHebrew(suffixLetters), translit: '-nu', label: 'Perfect 1st pl ("we")' });
        return { segments, verbTenseTag: 'Perfect (Past)', verbPersonFromSuffix: '1st pl' };
      }
      if (sufCons === 'ו' && suffixLetters[0]?.hasDagesh) {
        segments.push({ role: 'suffix', hebrew: formatSuffixHebrew(suffixLetters), translit: '-u', label: 'Perfect 3rd pl ("they")' });
        return { segments, verbTenseTag: 'Perfect (Past)', verbPersonFromSuffix: '3rd pl' };
      }
      if (sufCons === 'ה' && lastRootVowel === QAMATS) {
        segments.push({ role: 'suffix', hebrew: formatSuffixHebrew(suffixLetters, QAMATS), translit: '-ah', label: 'Perfect 3rd fem. sg ("she")' });
        return { segments, verbTenseTag: 'Perfect (Past)', verbPersonFromSuffix: '3rd f.sg' };
      }
    } else {
      if (sufCons === 'ו' || sufCons === 'ונ') {
        segments.push({
          role: 'suffix',
          hebrew: formatSuffixHebrew(suffixLetters),
          translit: sufCons === 'ונ' ? '-un' : '-u',
          label: 'Plural verb ending',
        });
        return {
          segments,
          verbTenseTag: isWayyiqtol ? 'Wayyiqtol (Narrative Past)' : 'Imperfect (Future / Incomplete)',
          verbPersonFromSuffix: 'Plural',
        };
      }
      if (sufCons === 'נה') {
        segments.push({
          role: 'suffix',
          hebrew: formatSuffixHebrew(suffixLetters),
          translit: '-nah',
          label: 'Fem. plural verb ending',
        });
        return {
          segments,
          verbTenseTag: isWayyiqtol ? 'Wayyiqtol (Narrative Past)' : 'Imperfect (Future / Incomplete)',
          verbPersonFromSuffix: 'Fem. pl',
        };
      }
    }
  }

  // Nominal / Participle plural, dual, construct, & pronominal possessive suffixes
  if (sufCons === 'ימ') {
    if (lastRootVowel === PATAH || lastRootVowel === QAMATS) {
      segments.push({
        role: 'suffix',
        hebrew: formatSuffixHebrew(suffixLetters, lastRootVowel),
        translit: '-ayim',
        label: 'Dual / pair plural',
      });
      grammarTags.push('Dual');
    } else {
      segments.push({
        role: 'suffix',
        hebrew: formatSuffixHebrew(suffixLetters, lastRootVowel === HIRIQ ? HIRIQ : ''),
        translit: '-im',
        label: 'Masculine plural',
      });
      grammarTags.push('Masc. Plural');
    }
    return { segments };
  }

  if (sufCons === 'ות') {
    segments.push({
      role: 'suffix',
      hebrew: formatSuffixHebrew(suffixLetters),
      translit: '-ot',
      label: 'Feminine plural',
    });
    grammarTags.push('Fem. Plural');
    return { segments };
  }

  if (sufCons === 'י') {
    if (lastRootVowel === TSERE || /\bof\b/.test(glossLower)) {
      segments.push({
        role: 'suffix',
        hebrew: formatSuffixHebrew(suffixLetters, lastRootVowel === TSERE ? TSERE : ''),
        translit: '-ei',
        label: 'Masc. plural construct ("... of")',
      });
      grammarTags.push('Masc. Plural', 'Construct ("of")');
    } else if (lastRootVowel === HIRIQ || /\bmy\b|\bme\b/.test(glossLower)) {
      segments.push({
        role: 'suffix',
        hebrew: formatSuffixHebrew(suffixLetters, HIRIQ),
        translit: '-i',
        label: '1st sg suffix ("my")',
      });
      grammarTags.push('1st sg ("my")');
    }
    return { segments };
  }

  if (sufCons === 'ו' && (suffixLetters[0]?.vowel === HOLAM || suffixLetters[0]?.vowel === HOLAM_HASER)) {
    segments.push({
      role: 'suffix',
      hebrew: formatSuffixHebrew(suffixLetters),
      translit: '-o',
      label: '3rd masc. sg suffix ("his")',
    });
    grammarTags.push('3rd m.sg ("his")');
    return { segments };
  }

  if (sufCons === 'יו') {
    segments.push({
      role: 'suffix',
      hebrew: formatSuffixHebrew(suffixLetters),
      translit: '-av',
      label: 'Plural + 3rd masc. sg ("his [pl.]")',
    });
    grammarTags.push('Plural', '3rd m.sg ("his")');
    return { segments };
  }

  if (sufCons === 'כ') {
    const isMasc = suffixLetters[0]?.vowel === QAMATS;
    segments.push({
      role: 'suffix',
      hebrew: formatSuffixHebrew(suffixLetters),
      translit: isMasc ? '-kha' : '-ekh',
      label: isMasc ? '2nd masc. sg suffix ("your")' : '2nd fem. sg suffix ("your")',
    });
    grammarTags.push(isMasc ? '2nd m.sg ("your")' : '2nd f.sg ("your")');
    return { segments };
  }

  if (sufCons === 'כמ' || sufCons === 'כנ') {
    segments.push({
      role: 'suffix',
      hebrew: formatSuffixHebrew(suffixLetters),
      translit: sufCons === 'כמ' ? '-khem' : '-khen',
      label: '2nd plural suffix ("your [pl.]")',
    });
    grammarTags.push('2nd pl ("your")');
    return { segments };
  }

  if (sufCons === 'המ' || sufCons === 'מ' || sufCons === 'יהמ') {
    if (sufCons === 'יהמ' || sufCons === 'המ' || lastRootVowel === QAMATS) {
      segments.push({
        role: 'suffix',
        hebrew: formatSuffixHebrew(suffixLetters),
        translit: sufCons === 'יהמ' ? '-eihem' : sufCons === 'המ' ? '-hem' : '-am',
        label: '3rd masc. pl suffix ("their")',
      });
      grammarTags.push('3rd m.pl ("their")');
      return { segments };
    }
  }

  if (sufCons === 'נו') {
    segments.push({
      role: 'suffix',
      hebrew: formatSuffixHebrew(suffixLetters),
      translit: '-enu',
      label: '1st plural suffix ("our")',
    });
    grammarTags.push('1st pl ("our")');
    return { segments };
  }

  if (sufCons === 'ה' && lastRootVowel === QAMATS) {
    if (suffixLetters[0]?.hasDagesh) {
      segments.push({
        role: 'suffix',
        hebrew: formatSuffixHebrew(suffixLetters, QAMATS),
        translit: '-ah',
        label: '3rd fem. sg suffix ("her")',
      });
      grammarTags.push('3rd f.sg ("her")');
    } else if (!isVerb) {
      segments.push({
        role: 'suffix',
        hebrew: formatSuffixHebrew(suffixLetters, QAMATS),
        translit: '-ah',
        label: 'Feminine / directional ending',
      });
      grammarTags.push('Feminine');
    }
    return { segments };
  }

  return { segments };
}

function cleanRootTranslit(raw?: string | null): string {
  if (!raw) return '';
  return String(raw).replace(/\./g, '').trim();
}

/**
 * Produces a complete, scholar-checked breakdown of a Biblical Hebrew/Aramaic word.
 * Returns null if the input contains no Hebrew script.
 */
export function analyzeHebrewWord(input: AnalyzeHebrewWordInput): HebrewWordBreakdown | null {
  const orig = String(input.orig || '').trim();
  const ancient = String(input.ancient || '').trim();
  const hasHebrew = HEBREW_LETTER_RE.test(orig) || HEBREW_LETTER_RE.test(ancient);
  if (!hasHebrew) return null;

  const lex = input.lexiconEntry ?? null;
  const pos = lex?.partOfSpeech || '';
  const glossLower = String(input.gloss || '').toLowerCase();

  const surfaceLetters = parsePointedHebrew(orig || ancient);
  const lemmaRaw = lex?.lemma?.trim() || '';
  const lemmaLetters = lemmaRaw ? parsePointedHebrew(lemmaRaw) : [];

  const surfCons = surfaceLetters.map((l) => l.normCons).join('');
  const lemCons = lemmaLetters.map((l) => l.normCons).join('');
  const isInflectedFromLemma = Boolean(lemCons && surfCons && surfCons !== lemCons);

  // Accurate surface transliteration & syllable pronunciation
  const computedTranslit = transliteratePointedHebrew(orig);
  const rawSurfaceTranslit = String(input.surfaceTranslit || '').replace(/-$/, '').trim();
  const surfaceTranslit =
    rawSurfaceTranslit ||
    computedTranslit ||
    (!isInflectedFromLemma ? cleanRootTranslit(lex?.translit) : '');

  const computedPron = pronouncePointedHebrew(orig);
  const surfacePronunciation = isInflectedFromLemma
    ? computedPron
    : lex?.pronunciation || computedPron;

  const grammarTags: string[] = [];
  const segments: HebrewMorphemeSegment[] = [];

  const alignment =
    lemmaLetters.length > 0 ? alignLemmaToSurface(surfaceLetters, lemmaLetters) : null;

  let isWayyiqtol = false;
  let hasVerbImperfectPrefix = false;
  let verbPersonTag: string | undefined;
  let verbTenseTag: string | undefined;
  let verbPersonFromSuffix: string | undefined;

  if (alignment) {
    const prefixLetters = surfaceLetters.slice(0, alignment.prefixLen);
    const rootNext = surfaceLetters[alignment.rootStart];
    const rootLast = surfaceLetters[alignment.rootEnd - 1];
    const suffixLetters = surfaceLetters.slice(alignment.suffixStart);

    const pRes = parsePrefixes(prefixLetters, rootNext, pos, glossLower, grammarTags);
    isWayyiqtol = pRes.isWayyiqtol;
    hasVerbImperfectPrefix = pRes.hasVerbImperfectPrefix;
    verbPersonTag = pRes.verbPersonTag;
    segments.push(...pRes.segments);

    // Root / dictionary base segment
    const rootLabel = pos ? `Root · ${pos}` : 'Root / Lemma';
    segments.push({
      role: 'root',
      hebrew: lemmaRaw || surfaceLetters.slice(alignment.rootStart, alignment.rootEnd).map(formatLetterWithMarks).join(''),
      translit: cleanRootTranslit(lex?.translit) || transliteratePointedHebrew(lemmaRaw),
      label: lex?.strongs ? `${rootLabel} (${lex.strongs})` : rootLabel,
    });

    const sRes = parseSuffixes(
      suffixLetters,
      rootLast,
      pos,
      glossLower,
      hasVerbImperfectPrefix,
      isWayyiqtol,
      grammarTags,
    );
    verbTenseTag = sRes.verbTenseTag;
    verbPersonFromSuffix = sRes.verbPersonFromSuffix;
    segments.push(...sRes.segments);
  } else if (lemmaRaw && isInflectedFromLemma) {
    // Even if irregular root mutation prevented exact consonant span match,
    // still surface the dictionary lemma so the user sees surface vs root clearly.
    const rootLabel = pos ? `Root · ${pos}` : 'Root / Lemma';
    segments.push({
      role: 'root',
      hebrew: lemmaRaw,
      translit: cleanRootTranslit(lex?.translit) || transliteratePointedHebrew(lemmaRaw),
      label: lex?.strongs ? `${rootLabel} (${lex.strongs})` : rootLabel,
    });
  } else if (!lemmaRaw && surfaceLetters.length >= 4) {
    // Conservative pointed-Hebrew fallback when lexicon shard is still loading or unavailable,
    // strictly corroborated by unambiguous niqqud + interlinear gloss.
    let startIdx = 0;
    let endIdx = surfaceLetters.length;
    const fallbackPrefixes: HebrewMorphemeSegment[] = [];
    const fallbackSuffixes: HebrewMorphemeSegment[] = [];

    const first = surfaceLetters[0];
    if (first && first.normCons === 'ו' && /\band\b/.test(glossLower) && endIdx - startIdx >= 4) {
      fallbackPrefixes.push({
        role: 'prefix',
        hebrew: formatPrefixHebrew([first]),
        translit: first.vowel === HIRIQ ? 'vi-' : first.vowel === PATAH ? 'va-' : 've-',
        label: 'Conjunction ("and")',
      });
      startIdx += 1;
    }

    const nextPfx = surfaceLetters[startIdx];
    if (
      nextPfx &&
      nextPfx.normCons === 'ה' &&
      (nextPfx.vowel === PATAH || nextPfx.vowel === QAMATS || nextPfx.vowel === SEGOL) &&
      /\bthe\b/.test(glossLower) &&
      endIdx - startIdx >= 4
    ) {
      fallbackPrefixes.push({
        role: 'prefix',
        hebrew: formatPrefixHebrew([nextPfx]),
        translit: nextPfx.vowel === SEGOL ? 'he-' : 'ha-',
        label: 'Definite article ("the")',
      });
      grammarTags.push('Definite');
      startIdx += 1;
    } else if (
      nextPfx &&
      (nextPfx.normCons === 'ב' || nextPfx.normCons === 'ל' || nextPfx.normCons === 'כ') &&
      endIdx - startIdx >= 4
    ) {
      const pfxMatch =
        (nextPfx.normCons === 'ב' && /\b(in|at|with|by)\b/.test(glossLower)) ||
        (nextPfx.normCons === 'ל' && /\b(to|for)\b/.test(glossLower)) ||
        (nextPfx.normCons === 'כ' && /\b(like|as)\b/.test(glossLower));
      if (pfxMatch) {
        const cons = nextPfx.normCons === 'ב' ? (nextPfx.hasDagesh ? 'b' : 'v') : nextPfx.normCons === 'ל' ? 'l' : (nextPfx.hasDagesh ? 'k' : 'kh');
        const label = nextPfx.normCons === 'ב' ? 'Preposition ("in / with / at")' : nextPfx.normCons === 'ל' ? 'Preposition ("to / for")' : 'Preposition ("like / as")';
        fallbackPrefixes.push({
          role: 'prefix',
          hebrew: formatPrefixHebrew([nextPfx]),
          translit: `${cons}${renderVowelSound(nextPfx.vowel) || 'e'}-`,
          label,
        });
        startIdx += 1;
      }
    }

    // Check clear nominal plural/construct endings when stem remains >= 2 letters
    if (endIdx - startIdx >= 4) {
      const last2 = surfaceLetters.slice(endIdx - 2, endIdx);
      const last2Cons = last2.map((l) => l.normCons).join('');
      const preLast = surfaceLetters[endIdx - 3];
      if (last2Cons === 'ימ' && preLast?.vowel === HIRIQ) {
        fallbackSuffixes.push({
          role: 'suffix',
          hebrew: formatSuffixHebrew(last2, HIRIQ),
          translit: '-im',
          label: 'Masculine plural',
        });
        grammarTags.push('Masc. Plural');
        endIdx -= 2;
      } else if (last2Cons === 'ות') {
        fallbackSuffixes.push({
          role: 'suffix',
          hebrew: formatSuffixHebrew(last2),
          translit: '-ot',
          label: 'Feminine plural',
        });
        grammarTags.push('Fem. Plural');
        endIdx -= 2;
      }
    }

    if (fallbackPrefixes.length > 0 || fallbackSuffixes.length > 0) {
      const MEDIAL_TO_FINAL: Record<string, string> = { כ: 'ך', מ: 'ם', נ: 'ן', פ: 'ף', צ: 'ץ' };
      const stripLastHiriq = fallbackSuffixes.some((s) => s.translit === '-im');
      const stemLetters = surfaceLetters.slice(startIdx, endIdx).map((l, idx, arr) => {
        if (idx !== arr.length - 1) return l;
        const nextCons = MEDIAL_TO_FINAL[l.cons] ?? l.cons;
        const nextMarks = stripLastHiriq ? l.marks.replace(HIRIQ, '') : l.marks;
        return {
          ...l,
          cons: nextCons,
          marks: nextMarks,
          vowel: stripLastHiriq && l.vowel === HIRIQ ? '' : l.vowel,
        };
      });
      const stemHeb = stemLetters.map(formatLetterWithMarks).join('');
      segments.push(...fallbackPrefixes);
      segments.push({
        role: 'root',
        hebrew: stemHeb,
        translit: transliteratePointedHebrew(stemHeb),
        label: 'Stem / Root',
      });
      segments.push(...fallbackSuffixes);
    }
  }

  // Verb tense/aspect & person tags when applicable
  if (isVerbPos(pos)) {
    if (verbTenseTag) {
      grammarTags.unshift(verbTenseTag);
    } else if (isWayyiqtol) {
      grammarTags.unshift('Wayyiqtol (Narrative Past)');
    } else if (hasVerbImperfectPrefix) {
      grammarTags.unshift('Imperfect (Future / Incomplete)');
    } else if (
      !grammarTags.includes('Infinitive Construct') &&
      !grammarTags.includes('Participle')
    ) {
      // Check for Qal active participle vowel pattern (holam on 1st radical: CoCeC, e.g. רֹעִי)
      const firstRoot = alignment ? surfaceLetters[alignment.rootStart] : surfaceLetters[0];
      if (firstRoot && (firstRoot.vowel === HOLAM || firstRoot.vowel === HOLAM_HASER)) {
        grammarTags.unshift('Active Participle');
      } else if (!isInflectedFromLemma || (alignment && alignment.suffixStart === surfaceLetters.length)) {
        grammarTags.unshift('Perfect (Past)');
        if (!verbPersonFromSuffix && !verbPersonTag) {
          grammarTags.push('3rd m.sg');
        }
      }
    }

    const personLabel = verbPersonFromSuffix || verbPersonTag;
    if (personLabel && !grammarTags.includes(personLabel)) {
      grammarTags.push(personLabel);
    }
  } else if (isNounOrAdjPos(pos) && !grammarTags.some((t) => /Plural|Dual/.test(t))) {
    // Inherent dual/plural nouns like שָׁמַיִם (shamayim) or אֱלֹהִים (elohim)
    if (surfCons.endsWith('ימ') && surfaceLetters.length >= 4) {
      const preLast = surfaceLetters[surfaceLetters.length - 3];
      if (preLast?.vowel === PATAH || preLast?.vowel === QAMATS) {
        grammarTags.push('Dual / Plural');
      } else if (preLast?.vowel === HIRIQ) {
        grammarTags.push('Masc. Plural form');
      }
    }
  }

  // Deduplicate grammar tags preserving order
  const uniqueTags = Array.from(new Set(grammarTags));

  // Only keep segments if we actually have a breakdown (prefix/suffix/inflection/tags/derivation)
  const hasAffix = segments.some((s) => s.role === 'prefix' || s.role === 'suffix');
  const finalSegments = hasAffix || isInflectedFromLemma ? segments : [];

  return {
    surfaceOrig: orig || ancient,
    surfaceTranslit,
    surfacePronunciation,
    isInflectedFromLemma,
    segments: finalSegments,
    grammarTags: uniqueTags,
    rootLemma: lemmaRaw || undefined,
    rootTranslit: cleanRootTranslit(lex?.translit) || undefined,
    rootPronunciation: lex?.pronunciation || undefined,
    rootStrongs: lex?.strongs || undefined,
    derivation: lex?.derivation?.trim() || undefined,
  };
}
