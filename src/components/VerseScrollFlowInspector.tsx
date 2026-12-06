import React, { useEffect, useMemo, useState } from 'react';
import { assetUrl } from '../utils/assetUrl';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  EyeOff,
  History,
  KeyRound,
  Languages,
  Layers,
  MapPin,
  Maximize2,
  ScrollText,
  Sparkles,
  X,
  ZoomIn,
} from 'lucide-react';
import type {
  BookAnalysis,
  Manuscript,
  ManuscriptTradition,
  VerseProvenance,
} from '../types/bible';
import type { OriginalVerseData } from '../hooks/useBibleText';
import {
  useFolioIndex,
  resolveHebrewFolioForVerse,
  resolveGreekFolioForVerse,
  type ResolvedVerseFolio,
} from '../hooks/useFolioIndex';
import {
  useVersePixels,
  findBestMatchingWordIndices,
  getWordEntryBoxes,
  getSplitSiblingIndices,
  normalizeStrongsCode,
  type PixelBox,
  type PixelWitnessEntry,
  type PixelWordEntry,
  type PixelWordQuery,
} from '../hooks/usePixelLookup';
import { useLexiconEntry, normalizeStrongs } from '../hooks/useLexicon';
import { useHistoricalVerseExamples } from '../hooks/useHistoricalTranslations';
import { TRADITION_META, getTraditionColor } from '../constants/traditions';
import {
  getExactFolioHighlightsForVerse,
  type ExactFolioHighlight,
  type ScrollHighlightBox,
  type ScrollWordRegion,
} from '../data/scrollHighlights';
import {
  INTERMEDIARY_SOURCE_CATEGORY_LABELS,
  getContributingBookshelfForVerse,
  getIntermediarySourceById,
  type IntermediarySourceBook,
} from '../data/intermediarySources';
import {
  extractQumranCaveBadge,
  formatAgeAdvantageLabel,
  getEarliestAttestingManuscriptsForVerse,
  getManuscriptMidYear,
  getSameManuscriptColumns,
  getWitnessPriorityBadge,
  isDeadSeaScrollSource,
  isQumranManuscript,
  isUltraAncientSource,
  sortBookshelfSourcesOldestFirst,
  sortExactHighlightsOldestFirst,
  sortPixelWitnessesOldestFirst,
} from '../utils/sourcePriority';
import {
  ESV_COPYRIGHT_NOTICE,
  ESV_ORG_URL,
  requestOpenEsvModal,
} from '../utils/esvApi';
import '../styles/verseScrollFlow.css';

export interface VerseScrollFlowInspectorProps {
  book: BookAnalysis;
  chapter: number;
  verse: number;
  englishText: string | null;
  translationLabel: string;
  isEsvLive?: boolean;
  isEsvFallback?: boolean;
  esvError?: string | null;
  onOpenEsvModal?: () => void;
  originalVerse: OriginalVerseData | null;
  curatedProvenance: VerseProvenance | null;
  manuscripts: Manuscript[];
  manuscriptsById: Map<string, Manuscript>;
  onSelectManuscript: (manuscriptId: string) => void;
  onSelectTradition?: (tradition: ManuscriptTradition) => void;
}

interface KeyWordBridgeItem {
  id: string;
  orig: string;
  ancient: string;
  translit: string;
  gloss: string;
  englishPhraseMatch?: string;
  region?: ScrollWordRegion;
  regionNumber?: number;
  strongs?: string;
  pixelIndices?: number[];
  lineLabel?: string;
}

type WordSelectionState =
  | { source: 'default' }
  | { source: 'chip'; keyWordId: string; query: PixelWordQuery }
  | { source: 'english'; englishWord: string; tokenIdx: number; query: PixelWordQuery }
  | {
      source: 'pixel';
      witnessManuscriptId: string;
      pixelIndices: number[];
      query: PixelWordQuery;
    };

interface EnglishToken {
  text: string;
  isWord: boolean;
  clean: string;
  tokenIdx: number;
}

const ENGLISH_STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'from',
  'that',
  'this',
  'into',
  'unto',
  'upon',
  'was',
  'were',
  'are',
  'not',
  'but',
  'his',
  'her',
  'its',
  'you',
  'your',
  'who',
  'whom',
  'one',
  'all',
  'out',
  'she',
  'him',
  'they',
  'them',
  'their',
]);

const VSF_ENGLISH_ALIASES: Record<string, string[]> = {
  lord: ['yahweh', 'yhwh', 'adonai', 'kyrios', 'lorde', 'jehovah', 'iehovah'],
  god: ['elohim', 'el', 'theos'],
  galilee: ['galileans', 'galilean', 'galile'],
  galilean: ['galilee', 'galileans', 'galile'],
  galileans: ['galilee', 'galilean', 'galile'],
  heaven: ['sky', 'ouranos', 'heauen', 'heave', 'heauens', 'heavens'],
  word: ['worde', 'words', 'logos'],
  shepherd: ['shepheard', 'shepeherd', 'pastor', 'pastour', 'feedeth', 'tend'],
  joshua: ['ioshua', 'iosua', 'jehoshua', 'yehoshua'],
  jesus: ['iesus'],
  john: ['iohn'],
  said: ['sayde', 'sayd', 'saith', 'spake'],
  light: ['lyght', 'illumination'],
};

function normalizeEarlyModernToken(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z]/g, '')
    .replace(/j/g, 'i')
    .replace(/v/g, 'u');
}

function buildHistoricalHighlightTerms(sources: Array<string | null | undefined>): string[] {
  const terms = new Set<string>();
  for (const src of sources) {
    if (!src) continue;
    const words = src
      .replace(/\[[^\]]*\]/g, ' ')
      .replace(/\([^)]*\)/g, ' ')
      .toLowerCase()
      .split(/[^a-z]+/)
      .filter((w) => w.length >= 2 && !ENGLISH_STOP_WORDS.has(w));
    for (const w of words) {
      terms.add(w);
      terms.add(normalizeEarlyModernToken(w));
      const aliases = VSF_ENGLISH_ALIASES[w];
      if (aliases) {
        for (const a of aliases) {
          terms.add(a);
          terms.add(normalizeEarlyModernToken(a));
        }
      }
    }
  }
  return Array.from(terms).filter((t) => t.length >= 3);
}

function renderHighlightedHistoricalVerse(
  text: string,
  terms: string[],
): React.ReactNode {
  if (!text || terms.length === 0) return text;
  const parts = text.split(/([A-Za-z]+|[^A-Za-z]+)/g).filter(Boolean);
  let matchedAny = false;

  const nodes = parts.map((part, idx) => {
    if (!/^[A-Za-z]+$/.test(part)) {
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    }
    const lower = part.toLowerCase();
    const norm = normalizeEarlyModernToken(part);
    const isHit = terms.some((term) => {
      if (lower === term || norm === term) return true;
      if (norm.length >= 5 && term.length >= 5) {
        return norm.startsWith(term.slice(0, 5)) || term.startsWith(norm.slice(0, 5));
      }
      return false;
    });

    if (isHit) {
      matchedAny = true;
      return (
        <mark key={idx} className="vsf-hist-mark">
          {part}
        </mark>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });

  return matchedAny ? nodes : text;
}

const OT_HEBREW_TRADITIONS = new Set<ManuscriptTradition>([
  'pre_dss_hebrew',
  'dead_sea_scrolls',
  'masoretic',
  'samaritan_pentateuch',
]);

const NT_GREEK_TRADITIONS = new Set<ManuscriptTradition>([
  'nt_papyri',
  'alexandrian_uncials',
  'byzantine_western',
]);

function isSameLanguageManuscript(ms: Manuscript | undefined, isOT: boolean): boolean {
  if (!ms) return false;
  const lang = ms.language.toLowerCase();
  if (isOT) {
    if (!OT_HEBREW_TRADITIONS.has(ms.tradition)) return false;
    return lang.includes('hebrew') || lang.includes('aramaic');
  }
  if (!NT_GREEK_TRADITIONS.has(ms.tradition)) return false;
  return lang.includes('greek');
}

function isGreekPixelWitness(
  witness: PixelWitnessEntry,
  manuscriptsById: Map<string, Manuscript>,
): boolean {
  const lang = (witness.language || '').toLowerCase();
  if (lang.includes('greek')) return true;
  const ms = manuscriptsById.get(witness.manuscriptId);
  return Boolean(
    ms && (ms.tradition === 'septuagint' || ms.tradition === 'alexandrian_uncials'),
  );
}

function buildIntermediarySourceFromManuscript(
  ms: Manuscript,
  bookName: string,
  chapter: number,
  verse: number,
): IntermediarySourceBook {
  const isDss = isDeadSeaScrollSource(ms.id, ms.tradition);
  const isPreDss = ms.tradition === 'pre_dss_hebrew';
  const isPapyrus = ms.tradition === 'nt_papyri';
  const isLxx = ms.tradition === 'septuagint';
  const shortSiglum = ms.siglum.split('(')[0].trim() || ms.name;
  const traditionLabel = TRADITION_META[ms.tradition]?.label ?? ms.tradition;

  const spineColor = isDss || isPreDss ? '#8b5a2b' : isPapyrus ? '#8c6520' : isLxx ? '#1e565c' : '#3a4a5e';
  const coverColor = isDss || isPreDss ? '#653f1c' : isPapyrus ? '#634614' : isLxx ? '#143d42' : '#263342';

  const cov = ms.coverage.find((c) => c.bookId.toLowerCase() === bookName.toLowerCase().replace(/\s+/g, '-'))
    ?? ms.coverage[0];
  const rangeSummary = cov?.verseRanges?.length ? cov.verseRanges.join(', ') : `${bookName} ${chapter}:${verse}`;

  const roleInTranslation = isDss
    ? `As a Second Temple Dead Sea Scroll witness (${ms.dateDisplay}), ${ms.name} pushes our surviving Hebrew text roughly a millennium earlier than the medieval Leningrad Codex—informing critical editions (BHS/BHQ) and modern translation footnotes on ${bookName} ${chapter}:${verse}.`
    : isPreDss
      ? `Dating prior to the Qumran library (${ms.dateDisplay}), ${ms.name} provides direct archaeological confirmation of ancient Hebrew wording.`
      : isPapyrus
        ? `As an early pre-4th-century Egyptian papyrus (${ms.dateDisplay}), ${ms.name} helps anchor Nestle-Aland NA28 / UBS5 readings more than a century before the great parchment uncials (Vaticanus & Sinaiticus).`
        : `Provides early ${traditionLabel} witness evidence used alongside primary-language manuscripts in modern critical editions.`;

  return {
    id: ms.id,
    shortTitle: shortSiglum,
    spineLabel: `${shortSiglum} · ${ms.dateDisplay}`.toUpperCase(),
    title: `${ms.name} (${ms.siglum})`,
    subtitle: `${traditionLabel} · Earliest Surviving Witness for ${bookName} ${chapter}:${verse}`,
    category: isDss || isPreDss ? 'corpus' : 'codex',
    dateDisplay: ms.dateDisplay,
    language: `${ms.language} (${ms.script})`,
    location: ms.repository,
    spineColor,
    coverColor,
    accentColor: '#f6c85f',
    bookWidth: 0.52,
    bookHeight: 0.74,
    bookDepth: 0.2,
    summary: ms.summary,
    history: `Discovered at ${ms.discoveryLocation}. Currently preserved at ${ms.repository}. Preserves ${rangeSummary}.`,
    uniqueInsights: [
      ms.significance,
      `Directly attests ${bookName} ${chapter}:${verse} in ${ms.language} (${ms.script}).`,
      `Dated to ${ms.dateDisplay} (~${Math.round(ms.ageYears2026).toLocaleString()} years old).`,
    ],
    roleInTranslation,
    archiveUrl: ms.sourceUrl || undefined,
    sampleImagePath: ms.imagePath,
  };
}

function formatPixelWitnessTabLabel(
  witness: PixelWitnessEntry,
  ms: Manuscript | undefined,
): string {
  const folioShort =
    witness.folio && witness.folio.length <= 16
      ? witness.manuscriptId === 'codex-sinaiticus' || witness.manuscriptId === 'leningrad-codex'
        ? witness.folio.startsWith('fol.')
          ? witness.folio
          : `fol. ${witness.folio}`
        : witness.folio
      : '';

  if (witness.manuscriptId === '1qisa-a') {
    const meta = [ms?.siglum || '1QIsaᵃ', witness.dateDisplay, folioShort]
      .filter(Boolean)
      .join(' · ');
    return `Great Isaiah Scroll (${meta})`;
  }

  const baseName =
    witness.manuscriptId === 'codex-vaticanus'
      ? 'Codex Vaticanus'
      : witness.manuscriptId === 'codex-sinaiticus'
        ? 'Codex Sinaiticus'
        : witness.manuscriptId === 'leningrad-codex'
          ? 'Leningrad Codex'
          : witness.manuscriptId === 'ketef-hinnom'
            ? 'Ketef Hinnom'
            : ms
              ? ms.siglum.split('(')[0].trim() || ms.name
              : witness.manuscriptName;

  const metaParts = [witness.dateDisplay, folioShort].filter(Boolean).join(' · ');
  return metaParts ? `${baseName} (${metaParts})` : baseName;
}

function normalizeGreekChar(ch: string): string {
  const nfd = ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return nfd.toUpperCase().replace(/ς/g, 'Σ').replace(/Ϲ/g, 'Σ');
}

function isHebrewConsonant(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return code >= 0x05d0 && code <= 0x05ea;
}

function isHebrewMark(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return code >= 0x0591 && code <= 0x05c7;
}

function isHebrewWordSep(ch: string): boolean {
  return /\s/.test(ch) || ch === '\u05BE';
}

function isGreekLetter(ch: string): boolean {
  const norm = normalizeGreekChar(ch);
  const code = norm.charCodeAt(0);
  return (code >= 0x0391 && code <= 0x03a9) || norm === 'Ϛ' || norm === 'Ϝ';
}

type MatchMode = 'hebrew-ancient' | 'hebrew-pointed' | 'greek-ancient' | 'greek-accented';

function normalizeForMatch(
  text: string,
  mode: MatchMode,
  preserveWordSpaces: boolean,
): { norm: string; spans: Array<{ start: number; end: number }> } {
  const chars = Array.from(text);
  let norm = '';
  const spans: Array<{ start: number; end: number }> = [];
  let offset = 0;

  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    const chLen = ch.length;
    const start = offset;
    const end = offset + chLen;
    offset = end;

    if (mode === 'hebrew-ancient' || mode === 'hebrew-pointed') {
      if (isHebrewMark(ch)) {
        if (spans.length > 0 && norm[norm.length - 1] !== ' ') {
          spans[spans.length - 1].end = end;
        }
        continue;
      }
      if (isHebrewConsonant(ch)) {
        norm += ch;
        spans.push({ start, end });
        continue;
      }
      if (preserveWordSpaces && isHebrewWordSep(ch)) {
        if (norm.length > 0 && norm[norm.length - 1] !== ' ') {
          norm += ' ';
          spans.push({ start, end });
        }
      }
      continue;
    }

    if (isGreekLetter(ch)) {
      norm += normalizeGreekChar(ch);
      spans.push({ start, end });
      continue;
    }
    if (preserveWordSpaces && /\s/.test(ch)) {
      if (norm.length > 0 && norm[norm.length - 1] !== ' ') {
        norm += ' ';
        spans.push({ start, end });
      }
    }
  }

  return { norm, spans };
}

function findScriptMatchRange(
  haystack: string,
  needle: string,
  mode: MatchMode,
  minNormIndex = 0,
): { start: number; end: number; nextNormIndex: number } | null {
  if (!haystack || !needle) return null;

  const isAncient = mode === 'hebrew-ancient' || mode === 'greek-ancient';
  const hay = normalizeForMatch(haystack, mode, !isAncient);
  const ndl = normalizeForMatch(needle, mode, !isAncient);

  const cleanNeedle = ndl.norm.trim();
  if (!cleanNeedle) return null;

  let matchIdx = -1;

  if (!isAncient && !cleanNeedle.includes(' ')) {
    let searchFrom = Math.max(0, minNormIndex);
    while (searchFrom <= hay.norm.length - cleanNeedle.length) {
      const idx = hay.norm.indexOf(cleanNeedle, searchFrom);
      if (idx === -1) break;
      const beforeOk = idx === 0 || hay.norm[idx - 1] === ' ';
      const afterIdx = idx + cleanNeedle.length;
      const afterOk = afterIdx === hay.norm.length || hay.norm[afterIdx] === ' ';
      if (beforeOk && afterOk) {
        matchIdx = idx;
        break;
      }
      searchFrom = idx + 1;
    }
  }

  if (matchIdx === -1) {
    matchIdx = hay.norm.indexOf(cleanNeedle, Math.max(0, minNormIndex));
  }

  if (matchIdx === -1 && minNormIndex > 0) {
    return findScriptMatchRange(haystack, needle, mode, 0);
  }

  if (matchIdx === -1 && !isAncient) {
    const hayNoSpace = normalizeForMatch(haystack, mode, false);
    const ndlNoSpace = normalizeForMatch(needle, mode, false);
    const compactNeedle = ndlNoSpace.norm.trim();
    if (compactNeedle) {
      const idx = hayNoSpace.norm.indexOf(compactNeedle);
      if (idx !== -1 && idx + compactNeedle.length <= hayNoSpace.spans.length) {
        return {
          start: hayNoSpace.spans[idx].start,
          end: hayNoSpace.spans[idx + compactNeedle.length - 1].end,
          nextNormIndex: idx + compactNeedle.length,
        };
      }
    }
    return null;
  }

  if (matchIdx === -1) return null;
  const endPos = matchIdx + cleanNeedle.length - 1;
  if (endPos >= hay.spans.length) return null;

  return {
    start: hay.spans[matchIdx].start,
    end: hay.spans[endPos].end,
    nextNormIndex: endPos + 1,
  };
}

function computeSequentialRanges(
  haystack: string,
  needles: string[],
  mode: MatchMode,
): Array<{ start: number; end: number } | null> {
  if (!haystack || needles.length === 0) return [];
  let cursor = 0;
  return needles.map((needle) => {
    const found = findScriptMatchRange(haystack, needle, mode, cursor);
    if (!found) return null;
    cursor = found.nextNormIndex;
    return { start: found.start, end: found.end };
  });
}

function renderHighlightedScript(
  text: string,
  needle: string | null | undefined,
  mode: MatchMode,
  explicitRange?: { start: number; end: number } | null,
  fallbackNeedles?: Array<string | null | undefined>,
): React.ReactNode {
  if (!text) return null;
  let range = explicitRange ?? (needle ? findScriptMatchRange(text, needle, mode) : null);

  if (!range && !explicitRange && fallbackNeedles) {
    for (const fb of fallbackNeedles) {
      if (!fb) continue;
      range = findScriptMatchRange(text, fb, mode);
      if (range) break;
      const tokens = fb
        .replace(/[()[\]]/g, ' ')
        .split(/\s+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 2);
      for (const tok of tokens) {
        range = findScriptMatchRange(text, tok, mode);
        if (range) break;
      }
      if (range) break;
    }
  }

  if (!range) return text;

  const before = text.slice(0, range.start);
  const match = text.slice(range.start, range.end);
  const after = text.slice(range.end);

  return (
    <>
      {before}
      <mark className="vsf-highlight-mark">{match}</mark>
      {after}
    </>
  );
}

function pickDefaultWordIndex(words: Array<{ ancient: string; gloss: string }>): number {
  const idx = words.findIndex((w) => {
    const clean = w.gloss
      .replace(/\[[^\]]*\]/g, ' ')
      .replace(/\([^)]*\)/g, ' ')
      .replace(/[^a-zA-Z\s]/g, '')
      .trim()
      .toLowerCase();
    const firstToken = clean.split(/\s+/)[0] ?? '';
    return w.ancient.length >= 3 && firstToken.length >= 3 && !ENGLISH_STOP_WORDS.has(firstToken);
  });
  return idx >= 0 ? idx : 0;
}

function buildEnglishCandidates(
  englishPhraseMatch: string | undefined,
  gloss: string,
): string[] {
  const candidates: string[] = [];
  if (englishPhraseMatch && englishPhraseMatch.trim()) {
    candidates.push(englishPhraseMatch.trim());
  }

  const cleanedGloss = gloss
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleanedGloss) {
    candidates.push(cleanedGloss);
    const parts = cleanedGloss
      .split(/[,;/]+/)
      .map((p) => p.trim())
      .filter(Boolean);
    for (const part of parts) {
      candidates.push(part);
      const words = part.split(/\s+/).filter((w) => {
        const alpha = w.toLowerCase().replace(/[^a-z]/g, '');
        return alpha.length >= 3 && !ENGLISH_STOP_WORDS.has(alpha);
      });
      for (const w of words) {
        candidates.push(w);
      }
    }
  }

  return Array.from(new Set(candidates));
}

function tokenizeEnglishText(text: string): EnglishToken[] {
  const tokens: EnglishToken[] = [];
  const regex = /([A-Za-z0-9]+(?:['’][A-Za-z0-9]+)*)/g;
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
      clean: rawWord.toLowerCase().replace(/[^a-z0-9]/g, ''),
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

function deriveAncientFallback(text: string, isHebrew: boolean): string {
  if (!text) return '';
  if (isHebrew) {
    return text.replace(/[\u0591-\u05C7]/g, '').replace(/\u05BE/g, ' ');
  }
  return Array.from(text)
    .filter((ch) => isGreekLetter(ch))
    .map((ch) => normalizeGreekChar(ch))
    .join('');
}

function computeLoupeGeometry(
  box: ScrollHighlightBox,
  imgAspect: number,
  loupeAspect = 16 / 9,
): {
  cx: number;
  cy: number;
  scale: number;
  reticleWidthPct: number;
  reticleHeightPct: number;
} {
  const safeW = Math.max(2.5, Math.min(100, box.width));
  const safeH = Math.max(1.8, Math.min(100, box.height));
  const cx = Math.max(0, Math.min(100, box.x + safeW / 2));
  const cy = Math.max(0, Math.min(100, box.y + safeH / 2));

  const scaleX = 56 / safeW;
  const scaleY = (52 * imgAspect) / (safeH * loupeAspect);
  const scale = Math.max(1.8, Math.min(11.5, Math.min(scaleX, scaleY)));

  const reticleWidthPct = Math.min(92, safeW * scale);
  const reticleHeightPct = Math.min(92, (safeH * scale * loupeAspect) / imgAspect);

  return { cx, cy, scale, reticleWidthPct, reticleHeightPct };
}

interface ZoomCropGeometry {
  cropX: number;
  cropY: number;
  cropW: number;
  cropH: number;
  cropAspect: number;
  zoomFactor: number;
}

function computeZoomCropGeometry(
  witness: PixelWitnessEntry,
  activeWordIndices: number[],
  imgAspect: number,
): ZoomCropGeometry {
  const activeBoxes: PixelBox[] = [];
  for (const idx of activeWordIndices) {
    const wd = witness.words[idx];
    if (!wd) continue;
    for (const seg of getWordEntryBoxes(wd)) {
      if (seg.pct && seg.pct.w > 0 && seg.pct.h > 0) {
        activeBoxes.push(seg.pct);
      }
    }
  }

  const unionBoxes = (boxes: PixelBox[]): PixelBox => {
    let minX = 100;
    let minY = 100;
    let maxX = 0;
    let maxY = 0;
    for (const b of boxes) {
      minX = Math.min(minX, b.x);
      minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.x + b.w);
      maxY = Math.max(maxY, b.y + b.h);
    }
    return {
      x: Math.max(0, minX),
      y: Math.max(0, minY),
      w: Math.max(1, maxX - minX),
      h: Math.max(1, maxY - minY),
    };
  };

  const vb = witness.verseBoxPct;
  const vbValid = Boolean(vb && vb.w > 0 && vb.h > 0);
  const vbCompact = vbValid && vb.w <= 44 && vb.h <= 22;

  let core: PixelBox;
  if (activeBoxes.length > 0) {
    const activeUnion = unionBoxes(activeBoxes);
    const activeTall = activeUnion.h > 14 || activeUnion.w > 34;

    if (activeTall) {
      // Anchor tightly around the first active segment and nearby lines
      const primary = activeBoxes[0];
      const nearby = witness.words
        .flatMap((w) => getWordEntryBoxes(w).map((s) => s.pct))
        .filter(
          (b) =>
            b.w > 0 &&
            b.h > 0 &&
            Math.abs(b.x + b.w / 2 - (primary.x + primary.w / 2)) <= 16 &&
            Math.abs(b.y + b.h / 2 - (primary.y + primary.h / 2)) <= 6.5,
        );
      core = unionBoxes([primary, ...nearby]);
    } else if (vbCompact) {
      // Use the full compact verse box if it comfortably encompasses the active word(s)
      core = vb;
    } else {
      // Multi-column or tall verse (e.g. Gen 1:10 or P66): cluster around active word(s)
      const cx = activeUnion.x + activeUnion.w / 2;
      const cy = activeUnion.y + activeUnion.h / 2;
      const nearby = witness.words
        .flatMap((w) => getWordEntryBoxes(w).map((s) => s.pct))
        .filter(
          (b) =>
            b.w > 0 &&
            b.h > 0 &&
            Math.abs(b.x + b.w / 2 - cx) <= 16 &&
            Math.abs(b.y + b.h / 2 - cy) <= 7.5,
        );
      core = unionBoxes([...activeBoxes, ...nearby]);
    }
  } else if (
    vbValid &&
    vb.h <= 35 &&
    (vb.w <= 55 || imgAspect < 0.75 || isDeadSeaScrollSource(witness.manuscriptId))
  ) {
    core = vb;
  } else if (witness.words.length > 0) {
    const first = getWordEntryBoxes(witness.words[0])[0]?.pct;
    core = first || { x: 15, y: 15, w: 30, h: 16 };
  } else {
    core = { x: 15, y: 15, w: 30, h: 16 };
  }

  // Pad cleanly by ~5-7% around the core text so ancient letters are large and legible
  const padX = Math.max(4.5, Math.min(7.5, core.w * 0.28));
  const padY = Math.max(3.8, Math.min(6.5, core.h * 0.32));

  let cropW = Math.min(100, Math.max(24, core.w + padX * 2));
  let cropH = Math.min(100, Math.max(14, core.h + padY * 2));

  // Keep viewport aspect ratio balanced between 1.28 and 1.95 without shrinking below core
  const minAspect = 1.28;
  const maxAspect = 1.95;
  let aspect = (cropW / cropH) * imgAspect;

  if (aspect < minAspect) {
    const desiredW = (minAspect * cropH) / imgAspect;
    cropW = Math.min(100, desiredW);
  } else if (aspect > maxAspect) {
    const desiredH = (cropW * imgAspect) / maxAspect;
    cropH = Math.min(100, desiredH);
  }

  // Recompute center anchored around activeBoxes[0] or core
  const targetCenter =
    activeBoxes.length > 0 && (activeBoxes[0].w < cropW && activeBoxes[0].h < cropH)
      ? {
          x:
            core.w <= cropW
              ? core.x + core.w / 2
              : activeBoxes[0].x + activeBoxes[0].w / 2,
          y:
            core.h <= cropH
              ? core.y + core.h / 2
              : activeBoxes[0].y + activeBoxes[0].h / 2,
        }
      : { x: core.x + core.w / 2, y: core.y + core.h / 2 };

  let cropX = Math.max(0, Math.min(100 - cropW, targetCenter.x - cropW / 2));
  let cropY = Math.max(0, Math.min(100 - cropH, targetCenter.y - cropH / 2));

  // Ensure primary active box is comfortably inside the crop viewport
  if (activeBoxes.length > 0) {
    const p = activeBoxes[0];
    const marginX = Math.min(2.5, (cropW - p.w) / 2);
    const marginY = Math.min(2.2, (cropH - p.h) / 2);
    if (p.x < cropX + marginX) {
      cropX = Math.max(0, p.x - marginX);
    } else if (p.x + p.w > cropX + cropW - marginX) {
      cropX = Math.min(100 - cropW, p.x + p.w + marginX - cropW);
    }
    if (p.y < cropY + marginY) {
      cropY = Math.max(0, p.y - marginY);
    } else if (p.y + p.h > cropY + cropH - marginY) {
      cropY = Math.min(100 - cropH, p.y + p.h + marginY - cropH);
    }
  }

  aspect = (cropW / cropH) * imgAspect;
  return {
    cropX,
    cropY,
    cropW,
    cropH,
    cropAspect: Math.max(0.8, Math.min(2.4, aspect)),
    zoomFactor: 100 / cropW,
  };
}

interface SecondaryLxxWitness {
  manuscript: Manuscript;
  exactHighlight: ExactFolioHighlight | null;
  pixelWitness: PixelWitnessEntry | null;
  tabLabel: string;
}

function selectSecondaryGreekLxxWitness(
  book: BookAnalysis,
  manuscriptsById: Map<string, Manuscript>,
  allExactHighlights: ExactFolioHighlight[],
  lxxPixelWitnesses: PixelWitnessEntry[],
): SecondaryLxxWitness | null {
  if (book.testament !== 'OT') return null;

  const formatLxxLabel = (ms: Manuscript): string => {
    if (ms.id === 'codex-vaticanus') {
      return 'Greek Translation Note (Septuagint · Vaticanus)';
    }
    if (ms.id === 'codex-sinaiticus') {
      return 'Greek Translation Note (Septuagint · Sinaiticus)';
    }
    if (ms.id === 'codex-alexandrinus') {
      return 'Greek Translation Note (Septuagint · Alexandrinus)';
    }
    const shortName = ms.siglum.split('(')[0].trim() || ms.name;
    return `Greek Translation Note (Septuagint · ${shortName})`;
  };

  if (lxxPixelWitnesses.length > 0) {
    const pw = lxxPixelWitnesses[0];
    const ms = manuscriptsById.get(pw.manuscriptId);
    if (ms) {
      return {
        manuscript: ms,
        exactHighlight: null,
        pixelWitness: pw,
        tabLabel: formatLxxLabel(ms),
      };
    }
  }

  for (const h of allExactHighlights) {
    const ms = manuscriptsById.get(h.manuscriptId);
    if (ms && (ms.tradition === 'septuagint' || ms.tradition === 'alexandrian_uncials')) {
      return {
        manuscript: ms,
        exactHighlight: h,
        pixelWitness: null,
        tabLabel: formatLxxLabel(ms),
      };
    }
  }

  return null;
}

function getColumnBoxForOverride(
  resolved: ResolvedVerseFolio,
  overrideColIndex: number | null,
  isRtl: boolean,
): { box: ScrollHighlightBox; label: string; colIndex: number } {
  if (overrideColIndex === null || overrideColIndex === resolved.columnIndex) {
    return {
      box: resolved.estimatedBox,
      label: resolved.columnLabel,
      colIndex: resolved.columnIndex,
    };
  }

  const colCount = resolved.columns === 2 ? 2 : resolved.columns === 1 ? 1 : 3;
  const clampedIdx = Math.min(colCount - 1, Math.max(0, overrideColIndex));
  let x = resolved.estimatedBox.x;
  let width = resolved.estimatedBox.width;
  let label = resolved.columnLabel;

  if (colCount === 3) {
    if (isRtl) {
      if (clampedIdx === 0) {
        x = 65;
        width = 25;
        label = 'Right column';
      } else if (clampedIdx === 1) {
        x = 36;
        width = 26;
        label = 'Center column';
      } else {
        x = 8;
        width = 26;
        label = 'Left column';
      }
    } else {
      if (clampedIdx === 0) {
        x = 8;
        width = 26;
        label = 'Left column';
      } else if (clampedIdx === 1) {
        x = 36;
        width = 26;
        label = 'Center column';
      } else {
        x = 65;
        width = 25;
        label = 'Right column';
      }
    }
  } else if (colCount === 2) {
    if (isRtl) {
      if (clampedIdx === 0) {
        x = 52;
        width = 35;
        label = 'Right column';
      } else {
        x = 13;
        width = 35;
        label = 'Left column';
      }
    } else {
      if (clampedIdx === 0) {
        x = 13;
        width = 35;
        label = 'Left column';
      } else {
        x = 52;
        width = 35;
        label = 'Right column';
      }
    }
  }

  return {
    box: { x, y: 24, width, height: 34 },
    label,
    colIndex: clampedIdx,
  };
}

export const VerseScrollFlowInspector: React.FC<VerseScrollFlowInspectorProps> = ({
  book,
  chapter,
  verse,
  englishText,
  translationLabel,
  isEsvLive = false,
  isEsvFallback = false,
  esvError = null,
  onOpenEsvModal,
  originalVerse,
  curatedProvenance,
  manuscripts,
  manuscriptsById,
  onSelectManuscript,
  onSelectTradition,
}) => {
  const openEsvModal = onOpenEsvModal ?? requestOpenEsvModal;
  const isOT = book.testament === 'OT';
  const { index: folioIndex, loading: folioLoading } = useFolioIndex();
  const {
    witnesses: rawPixelWitnesses,
    omittedInWitnesses,
    loading: pixelsLoading,
  } = useVersePixels(book.id, chapter, verse);
  const { examples: historicalExamples, loading: historicalLoading } = useHistoricalVerseExamples(
    book.id,
    chapter,
    verse,
  );

  // Deduplicate & sort strictly oldest extant source first
  const deduplicatedPixelWitnesses = useMemo(
    () => sortPixelWitnessesOldestFirst(rawPixelWitnesses, isOT),
    [rawPixelWitnesses, isOT],
  );

  // Separate primary-language witnesses from OT Greek Septuagint translation notes
  const primaryPixelWitnesses = useMemo(() => {
    const filtered = !isOT
      ? deduplicatedPixelWitnesses
      : deduplicatedPixelWitnesses.filter((w) => !isGreekPixelWitness(w, manuscriptsById));
    return sortPixelWitnessesOldestFirst(filtered, isOT);
  }, [deduplicatedPixelWitnesses, isOT, manuscriptsById]);

  const lxxPixelWitnesses = useMemo(() => {
    if (!isOT) return [];
    const filtered = deduplicatedPixelWitnesses.filter((w) =>
      isGreekPixelWitness(w, manuscriptsById),
    );
    return sortPixelWitnessesOldestFirst(filtered, false);
  }, [deduplicatedPixelWitnesses, isOT, manuscriptsById]);

  const allExactHighlights: ExactFolioHighlight[] = useMemo(
    () => getExactFolioHighlightsForVerse(book.id, chapter, verse),
    [book.id, chapter, verse],
  );

  const sameLanguageExactHighlights: ExactFolioHighlight[] = useMemo(() => {
    const filtered = allExactHighlights.filter((h) =>
      isSameLanguageManuscript(manuscriptsById.get(h.manuscriptId), isOT),
    );
    return sortExactHighlightsOldestFirst(filtered, manuscriptsById);
  }, [allExactHighlights, manuscriptsById, isOT]);

  const resolvedPrimaryFolio: ResolvedVerseFolio | null = useMemo(
    () =>
      isOT
        ? resolveHebrewFolioForVerse(folioIndex, book.id, chapter, verse)
        : resolveGreekFolioForVerse(folioIndex, book.id, chapter, verse),
    [folioIndex, isOT, book.id, chapter, verse],
  );

  const secondaryGreekLxxWitness: SecondaryLxxWitness | null = useMemo(
    () =>
      selectSecondaryGreekLxxWitness(
        book,
        manuscriptsById,
        allExactHighlights,
        lxxPixelWitnesses,
      ),
    [book, manuscriptsById, allExactHighlights, lxxPixelWitnesses],
  );

  const earliestAttestingManuscripts = useMemo(
    () => getEarliestAttestingManuscriptsForVerse(book.id, chapter, verse, manuscripts),
    [book.id, chapter, verse, manuscripts],
  );

  const ultraEarlyAttesting = useMemo(
    () =>
      earliestAttestingManuscripts.filter((ms) => {
        if (isDeadSeaScrollSource(ms.id, ms.tradition)) return true;
        if (ms.tradition === 'pre_dss_hebrew') return true;
        const mid =
          typeof ms.dateMidYear === 'number' && Number.isFinite(ms.dateMidYear)
            ? ms.dateMidYear
            : getManuscriptMidYear(ms.id, ms.dateDisplay);
        return mid <= 310;
      }),
    [earliestAttestingManuscripts],
  );

  const oldestExactPhotoInfo = useMemo(() => {
    if (primaryPixelWitnesses.length > 0) {
      const w = primaryPixelWitnesses[0];
      const ms = manuscriptsById.get(w.manuscriptId);
      return {
        manuscriptId: w.manuscriptId,
        midYear: getManuscriptMidYear(w.manuscriptId, w.dateDisplay),
        name: ms?.name || w.manuscriptName,
      };
    }
    if (sameLanguageExactHighlights.length > 0) {
      const h = sameLanguageExactHighlights[0];
      const ms = manuscriptsById.get(h.manuscriptId);
      return {
        manuscriptId: h.manuscriptId,
        midYear: ms?.dateMidYear ?? getManuscriptMidYear(h.manuscriptId, ms?.dateDisplay),
        name: ms?.name || h.folioLabel,
      };
    }
    if (resolvedPrimaryFolio) {
      return {
        manuscriptId: resolvedPrimaryFolio.manuscriptId,
        midYear: getManuscriptMidYear(
          resolvedPrimaryFolio.manuscriptId,
          resolvedPrimaryFolio.dateDisplay,
        ),
        name: resolvedPrimaryFolio.manuscriptName,
      };
    }
    return {
      manuscriptId: null as string | null,
      midYear: Infinity,
      name: isOT ? 'Leningrad Codex' : 'Codex Vaticanus',
    };
  }, [primaryPixelWitnesses, sameLanguageExactHighlights, resolvedPrimaryFolio, manuscriptsById, isOT]);

  const hasExactPixelDss = useMemo(
    () =>
      primaryPixelWitnesses.some((w) =>
        isDeadSeaScrollSource(w.manuscriptId, manuscriptsById.get(w.manuscriptId)?.tradition),
      ) ||
      sameLanguageExactHighlights.some((h) =>
        isDeadSeaScrollSource(h.manuscriptId, manuscriptsById.get(h.manuscriptId)?.tradition),
      ),
    [primaryPixelWitnesses, sameLanguageExactHighlights, manuscriptsById],
  );

  const additionalQumranWitnesses = useMemo(() => {
    if (!hasExactPixelDss) return [];
    const exactIds = new Set<string>([
      ...primaryPixelWitnesses.map((w) => w.manuscriptId.toLowerCase()),
      ...sameLanguageExactHighlights.map((h) => h.manuscriptId.toLowerCase()),
    ]);
    return ultraEarlyAttesting.filter(
      (ms) => isQumranManuscript(ms) && !exactIds.has(ms.id.toLowerCase()),
    );
  }, [hasExactPixelDss, primaryPixelWitnesses, sameLanguageExactHighlights, ultraEarlyAttesting]);

  const earliestSurvivingBanner = useMemo(() => {
    if (ultraEarlyAttesting.length === 0) return null;
    if (hasExactPixelDss) return null;

    const dssAttesting = ultraEarlyAttesting.filter((ms) =>
      isDeadSeaScrollSource(ms.id, ms.tradition),
    );
    const imagedDss = dssAttesting.filter((ms) => Boolean(ms.imagePath && ms.imagePath.trim()));
    const qumranLxxImaged = ultraEarlyAttesting.find(
      (ms) => ms.id.toLowerCase() === '4qlxxlev-b' && Boolean(ms.imagePath && ms.imagePath.trim()),
    );

    // Always prefer an attesting Qumran Dead Sea Scroll with a verified authentic photograph,
    // then oldest primary-language witness (Pre-DSS / text-only DSS for OT, Early NT Papyrus for NT).
    const primaryCandidate =
      imagedDss[0] ??
      ultraEarlyAttesting.find((ms) =>
        isOT
          ? ms.tradition === 'pre_dss_hebrew' || ms.tradition === 'dead_sea_scrolls'
          : ms.tradition === 'nt_papyri',
      ) ??
      qumranLxxImaged;
    const candidate = primaryCandidate ?? ultraEarlyAttesting[0];
    if (!candidate) return null;

    const candidateMidYear =
      typeof candidate.dateMidYear === 'number' && Number.isFinite(candidate.dateMidYear)
        ? candidate.dateMidYear
        : getManuscriptMidYear(candidate.id, candidate.dateDisplay);

    if (
      candidate.id === oldestExactPhotoInfo.manuscriptId ||
      candidateMidYear >= oldestExactPhotoInfo.midYear
    ) {
      return null;
    }

    const baselineMidYear = Number.isFinite(oldestExactPhotoInfo.midYear)
      ? oldestExactPhotoInfo.midYear
      : isOT
        ? 1008
        : 325;
    const baselineName = Number.isFinite(oldestExactPhotoInfo.midYear)
      ? oldestExactPhotoInfo.name
      : isOT
        ? 'Leningrad Codex'
        : 'Codex Vaticanus';

    const ageAdvantage = formatAgeAdvantageLabel(candidateMidYear, baselineMidYear, baselineName);
    const badge = getWitnessPriorityBadge(candidate.id, candidate.tradition, candidate.dateDisplay);
    const otherEarlyWitnesses = ultraEarlyAttesting
      .filter((ms) => ms.id !== candidate.id)
      .slice(0, 4);
    const hasAuthenticQumranImage =
      isQumranManuscript(candidate) && Boolean(candidate.imagePath && candidate.imagePath.trim());
    const caveBadge = extractQumranCaveBadge(candidate.discoveryLocation);
    const bookCov = candidate.coverage.find(
      (c) => c.bookId.toLowerCase() === book.id.toLowerCase(),
    );
    const coverageSummary =
      bookCov?.verseRanges && bookCov.verseRanges.length > 0
        ? bookCov.verseRanges.join('; ')
        : bookCov?.chapters && bookCov.chapters.length > 0
          ? `Chapters ${bookCov.chapters[0]}–${bookCov.chapters[bookCov.chapters.length - 1]}`
          : `${book.name} ${chapter}:${verse}`;

    return {
      manuscript: candidate,
      badge,
      ageAdvantage,
      baselineName,
      otherEarlyWitnesses,
      hasAuthenticQumranImage,
      caveBadge,
      coverageSummary,
    };
  }, [ultraEarlyAttesting, hasExactPixelDss, oldestExactPhotoInfo, isOT, book.id, book.name, chapter, verse]);

  const getWitnessAgeComparison = (
    witnessId: string,
    witnessDateDisplay?: string | null,
  ): string | null => {
    const ms = manuscriptsById.get(witnessId);
    const olderMid =
      ms?.dateMidYear ?? getManuscriptMidYear(witnessId, witnessDateDisplay || ms?.dateDisplay);

    // Find oldest non-ultra-ancient primary witness in current verse's witnesses, or fallback to canonical baseline
    let baselineMid = isOT ? 1008 : 325;
    let baselineName = isOT ? 'Leningrad Codex' : 'Codex Vaticanus';

    const laterPixel = primaryPixelWitnesses.find(
      (pw) =>
        pw.manuscriptId !== witnessId &&
        !isUltraAncientSource(
          pw.manuscriptId,
          manuscriptsById.get(pw.manuscriptId)?.tradition,
          pw.dateDisplay,
        ),
    );
    if (laterPixel) {
      const laterMs = manuscriptsById.get(laterPixel.manuscriptId);
      baselineMid = getManuscriptMidYear(laterPixel.manuscriptId, laterPixel.dateDisplay);
      baselineName =
        laterPixel.manuscriptId === 'leningrad-codex'
          ? 'Leningrad Codex'
          : laterPixel.manuscriptId === 'codex-vaticanus'
            ? 'Codex Vaticanus'
            : laterPixel.manuscriptId === 'codex-sinaiticus'
              ? 'Codex Sinaiticus'
              : laterMs?.name || laterPixel.manuscriptName;
    } else if (!isOT && resolvedPrimaryFolio && !isUltraAncientSource(resolvedPrimaryFolio.manuscriptId)) {
      baselineMid = getManuscriptMidYear(
        resolvedPrimaryFolio.manuscriptId,
        resolvedPrimaryFolio.dateDisplay,
      );
      baselineName = resolvedPrimaryFolio.manuscriptName;
    } else if (isOT) {
      baselineMid = 1008;
      baselineName = 'Leningrad Codex';
    }

    return formatAgeAdvantageLabel(olderMid, baselineMid, baselineName);
  };

  const [witnessMode, setWitnessMode] = useState<'primary' | 'resolved-folio' | 'secondary-lxx'>(
    'primary',
  );
  const [selectedWitnessIdx, setSelectedWitnessIdx] = useState(0);
  const [selectedColumnIdx, setSelectedColumnIdx] = useState(0);
  const [viewMode, setViewMode] = useState<'zoomed' | 'full'>('zoomed');
  const [wordSelection, setWordSelection] = useState<WordSelectionState>({ source: 'default' });
  const [showAllWords, setShowAllWords] = useState(false);
  const [stage4Mode, setStage4Mode] = useState<'selected' | 'esv'>('selected');
  const [imgAspectMap, setImgAspectMap] = useState<Record<string, number>>({});
  const [showColumnLocator, setShowColumnLocator] = useState(true);
  const [columnOverride, setColumnOverride] = useState<number | null>(null);
  const [expandedLexiconDef, setExpandedLexiconDef] = useState(false);
  const [activeBookshelfSourceId, setActiveBookshelfSourceId] = useState<string | null>(null);
  const [enlargedQumranManuscript, setEnlargedQumranManuscript] = useState<Manuscript | null>(null);

  useEffect(() => {
    setWitnessMode('primary');
    setSelectedWitnessIdx(0);
    setSelectedColumnIdx(0);
    setViewMode('zoomed');
    setWordSelection({ source: 'default' });
    setShowAllWords(false);
    setStage4Mode('selected');
    setColumnOverride(null);
    setExpandedLexiconDef(false);
    setActiveBookshelfSourceId(null);
    setEnlargedQumranManuscript(null);
  }, [book.id, chapter, verse]);

  useEffect(() => {
    setSelectedColumnIdx(0);
  }, [witnessMode, selectedWitnessIdx]);

  useEffect(() => {
    if (!activeBookshelfSourceId && !enlargedQumranManuscript) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (enlargedQumranManuscript) {
          setEnlargedQumranManuscript(null);
        } else {
          setActiveBookshelfSourceId(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeBookshelfSourceId, enlargedQumranManuscript]);

  const basePixelWitness: PixelWitnessEntry | null = useMemo(() => {
    if (witnessMode === 'secondary-lxx') {
      return secondaryGreekLxxWitness?.pixelWitness ?? null;
    }
    if (witnessMode === 'primary' && primaryPixelWitnesses.length > 0) {
      return primaryPixelWitnesses[selectedWitnessIdx] ?? primaryPixelWitnesses[0];
    }
    return null;
  }, [witnessMode, secondaryGreekLxxWitness, primaryPixelWitnesses, selectedWitnessIdx]);

  const activeWitnessColumns: PixelWitnessEntry[] = useMemo(() => {
    if (!basePixelWitness) return [];
    if (witnessMode !== 'primary') return [basePixelWitness];
    const cols = getSameManuscriptColumns(rawPixelWitnesses, basePixelWitness.manuscriptId);
    return cols.length > 0 ? cols : [basePixelWitness];
  }, [basePixelWitness, witnessMode, rawPixelWitnesses]);

  const activePixelWitness: PixelWitnessEntry | null = useMemo(() => {
    if (activeWitnessColumns.length === 0) return basePixelWitness;
    return activeWitnessColumns[selectedColumnIdx] ?? activeWitnessColumns[0] ?? basePixelWitness;
  }, [activeWitnessColumns, selectedColumnIdx, basePixelWitness]);

  const activeHighlight: ExactFolioHighlight | null = useMemo(() => {
    if (activePixelWitness) return null;
    if (witnessMode === 'secondary-lxx') {
      return secondaryGreekLxxWitness?.exactHighlight ?? null;
    }
    if (witnessMode === 'primary' && sameLanguageExactHighlights.length > 0) {
      return sameLanguageExactHighlights[selectedWitnessIdx] ?? sameLanguageExactHighlights[0];
    }
    return null;
  }, [
    activePixelWitness,
    witnessMode,
    secondaryGreekLxxWitness,
    sameLanguageExactHighlights,
    selectedWitnessIdx,
  ]);

  const scriptLanguage =
    originalVerse?.language || (book.testament === 'OT' ? 'Hebrew' : 'Greek');
  const isHebrewOrAramaic =
    scriptLanguage === 'Hebrew' ||
    scriptLanguage === 'Aramaic' ||
    (scriptLanguage !== 'Greek' && book.testament === 'OT');

  // Build lookup map of transliteration from originalVerse.words so pixel word-exact items display translit
  const origWordByStrongsOrForm = useMemo(() => {
    const byStrongs = new Map<string, string>();
    const byOrig = new Map<string, string>();
    for (const ow of originalVerse?.words ?? []) {
      const s = normalizeStrongsCode(ow.strongs);
      if (s && ow.translit && !byStrongs.has(s)) {
        byStrongs.set(s, ow.translit);
      }
      if (ow.orig && ow.translit && !byOrig.has(ow.orig)) {
        byOrig.set(ow.orig, ow.translit);
      }
    }
    return { byStrongs, byOrig };
  }, [originalVerse]);

  // Logical words for active pixel witness (merges hyphenated multi-line splits into one chip)
  const logicalPixelWords: KeyWordBridgeItem[] = useMemo(() => {
    if (!activePixelWitness || activePixelWitness.words.length === 0) return [];
    const items: KeyWordBridgeItem[] = [];
    const seenIndices = new Set<number>();

    for (let i = 0; i < activePixelWitness.words.length; i += 1) {
      if (seenIndices.has(i)) continue;
      const w: PixelWordEntry = activePixelWitness.words[i];
      const siblings = getSplitSiblingIndices(activePixelWitness, i);
      siblings.forEach((si) => seenIndices.add(si));

      const siblingAncients = siblings
        .map((si) => activePixelWitness.words[si]?.ancient || '')
        .filter(Boolean);
      const allIdenticalUnmarked =
        siblingAncients.length > 1 &&
        !siblingAncients.some((s) => s.includes('-')) &&
        siblingAncients.every((s) => s === siblingAncients[0]);
      const ancientCombined =
        w.fullAncient ||
        (allIdenticalUnmarked
          ? siblingAncients[0]
          : siblingAncients.map((s) => s.replace(/^-|-$/g, '')).join(''));

      const lines = Array.from(
        new Set(
          siblings
            .map((si) => activePixelWitness.words[si]?.line)
            .filter((ln): ln is number => typeof ln === 'number' && ln > 0),
        ),
      );
      const lineLabel =
        lines.length > 1
          ? `Lines ${lines[0]}–${lines[lines.length - 1]}`
          : lines.length === 1
            ? `Line ${lines[0]}`
            : undefined;

      const sNorm = normalizeStrongsCode(w.strongs);
      const translit =
        w.translit ||
        (sNorm ? origWordByStrongsOrForm.byStrongs.get(sNorm) : undefined) ||
        origWordByStrongsOrForm.byOrig.get(w.orig) ||
        '';

      items.push({
        id: `px-${activePixelWitness.manuscriptId}-${i}`,
        orig: w.orig,
        ancient: ancientCombined || w.ancient,
        translit,
        gloss: w.gloss,
        englishPhraseMatch: w.englishPhraseMatch,
        strongs: w.strongs,
        pixelIndices: siblings,
        lineLabel,
      });
    }

    return items;
  }, [activePixelWitness, origWordByStrongsOrForm]);

  const allKeyWordItems: KeyWordBridgeItem[] = useMemo(() => {
    if (logicalPixelWords.length > 0) {
      return logicalPixelWords;
    }

    if (activeHighlight && activeHighlight.regions.length > 0) {
      return activeHighlight.regions.map((region, idx) => ({
        id: region.id,
        orig: region.originalWord,
        ancient: region.ancientLetters,
        translit: region.transliteration,
        gloss: region.englishGloss,
        englishPhraseMatch: region.englishPhraseMatch,
        region,
        regionNumber: idx + 1,
      }));
    }

    const rawWords = originalVerse?.words ?? [];
    return rawWords.map((w, idx) => ({
      id: `word-${idx}-${w.orig}`,
      orig: w.orig,
      ancient: w.ancient,
      translit: w.translit,
      gloss: w.gloss,
      strongs: w.strongs,
    }));
  }, [logicalPixelWords, activeHighlight, originalVerse]);

  // Resolve the active Key Word index from wordSelection
  const activeWordIndex = useMemo(() => {
    if (allKeyWordItems.length === 0) return 0;

    if (wordSelection.source === 'default') {
      return pickDefaultWordIndex(allKeyWordItems);
    }

    if (wordSelection.source === 'chip') {
      const idxById = allKeyWordItems.findIndex((item) => item.id === wordSelection.keyWordId);
      if (idxById >= 0) return idxById;
    }

    if (wordSelection.source === 'pixel' && activePixelWitness) {
      if (wordSelection.witnessManuscriptId === activePixelWitness.manuscriptId) {
        const targetIdx = wordSelection.pixelIndices[0];
        const idx = allKeyWordItems.findIndex((item) =>
          item.pixelIndices?.includes(targetIdx),
        );
        if (idx >= 0) return idx;
      }
    }

    // Match via query (works seamlessly across witness switches & English word clicks!)
    if (activePixelWitness) {
      const matchedPx = findBestMatchingWordIndices(activePixelWitness, wordSelection.query);
      if (matchedPx.length > 0) {
        const idx = allKeyWordItems.findIndex((item) =>
          item.pixelIndices?.includes(matchedPx[0]),
        );
        if (idx >= 0) return idx;
      }
    }

    // Fallback: match against allKeyWordItems using synthetic witness
    const syntheticWitness: PixelWitnessEntry = {
      manuscriptId: 'synthetic',
      manuscriptName: 'synthetic',
      siglum: '',
      dateDisplay: '',
      language: scriptLanguage,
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
      words: allKeyWordItems.map((item, idx) => ({
        idx,
        orig: item.orig,
        ancient: item.ancient,
        gloss: item.gloss,
        strongs: item.strongs,
        translit: item.translit,
        englishPhraseMatch: item.englishPhraseMatch,
        px: { x: 0, y: 0, w: 0, h: 0 },
        pct: { x: 0, y: 0, w: 0, h: 0 },
      })),
    };
    const fallbackMatched = findBestMatchingWordIndices(syntheticWitness, wordSelection.query);
    if (fallbackMatched.length > 0) {
      return fallbackMatched[0];
    }

    return pickDefaultWordIndex(allKeyWordItems);
  }, [allKeyWordItems, wordSelection, activePixelWitness, scriptLanguage]);

  const activeWord: KeyWordBridgeItem | null = allKeyWordItems[activeWordIndex] ?? null;

  // Ensure the active chip is visible even when > 12 words are collapsed
  const visibleKeyWordItems = useMemo(() => {
    if (showAllWords || allKeyWordItems.length <= 12) {
      return allKeyWordItems.map((item, idx) => ({ item, idx }));
    }
    const base = allKeyWordItems.slice(0, 12).map((item, idx) => ({ item, idx }));
    if (activeWordIndex >= 12 && allKeyWordItems[activeWordIndex]) {
      base.push({ item: allKeyWordItems[activeWordIndex], idx: activeWordIndex });
    }
    return base;
  }, [allKeyWordItems, showAllWords, activeWordIndex]);

  // Active word query used to highlight exact pixels across ANY witness
  const activePixelQuery: PixelWordQuery | null = useMemo(() => {
    if (wordSelection.source !== 'default') {
      return wordSelection.query;
    }
    if (activeWord) {
      return {
        strongs: activeWord.strongs,
        orig: activeWord.orig,
        ancient: activeWord.ancient,
        gloss: activeWord.gloss,
        translit: activeWord.translit,
        englishPhraseMatch: activeWord.englishPhraseMatch,
      };
    }
    return null;
  }, [wordSelection, activeWord]);

  const activePixelWordIndices: number[] = useMemo(() => {
    if (!activePixelWitness || activePixelWitness.words.length === 0) return [];
    if (
      wordSelection.source === 'pixel' &&
      wordSelection.witnessManuscriptId === activePixelWitness.manuscriptId &&
      wordSelection.pixelIndices.length > 0
    ) {
      return wordSelection.pixelIndices;
    }
    if (activePixelQuery) {
      const matched = findBestMatchingWordIndices(activePixelWitness, activePixelQuery);
      if (matched.length > 0) return matched;
    }
    if (wordSelection.source === 'default') {
      return getSplitSiblingIndices(activePixelWitness, 0);
    }
    return [];
  }, [activePixelWitness, wordSelection, activePixelQuery]);

  const activePixelWord: PixelWordEntry | null =
    activePixelWitness && activePixelWordIndices.length > 0
      ? activePixelWitness.words[activePixelWordIndices[0]] ?? null
      : null;

  const activeStrongsCode =
    activePixelWord?.strongs || activeWord?.strongs || activePixelQuery?.strongs || null;
  const canonicalActiveStrongs = normalizeStrongs(activeStrongsCode);
  const { entry: lexiconEntry, loading: lexiconLoading } = useLexiconEntry(activeStrongsCode);

  useEffect(() => {
    setExpandedLexiconDef(false);
  }, [activeStrongsCode]);

  const lexiconIsHebrew =
    lexiconEntry?.language === 'Hebrew' ||
    lexiconEntry?.language === 'Aramaic' ||
    (canonicalActiveStrongs ? canonicalActiveStrongs.startsWith('H') : isHebrewOrAramaic);
  const fullDefText = lexiconEntry?.fullDef?.trim() || '';
  const shouldTruncateFullDef = fullDefText.length > 260;
  const visibleFullDef =
    shouldTruncateFullDef && !expandedLexiconDef
      ? `${fullDefText.slice(0, 250).trimEnd()}…`
      : fullDefText;

  const historicalHighlightTerms = useMemo(
    () =>
      buildHistoricalHighlightTerms([
        wordSelection.source === 'english' ? wordSelection.englishWord : null,
        activePixelWord?.englishPhraseMatch,
        activePixelWord?.gloss,
        activeWord?.englishPhraseMatch,
        activeWord?.gloss,
        lexiconEntry?.shortDef,
      ]),
    [
      wordSelection,
      activePixelWord?.englishPhraseMatch,
      activePixelWord?.gloss,
      activeWord?.englishPhraseMatch,
      activeWord?.gloss,
      lexiconEntry?.shortDef,
    ],
  );

  const hasExactPixelMatchForSelection =
    Boolean(activePixelWitness) && activePixelWordIndices.length > 0;

  const activeRegion: ScrollWordRegion | null = useMemo(() => {
    if (!activeHighlight || activeHighlight.regions.length === 0) return null;
    if (activeWord?.region) return activeWord.region;
    return activeHighlight.regions[0];
  }, [activeHighlight, activeWord]);

  const activeRegionIndex = useMemo(() => {
    if (!activeHighlight || !activeRegion) return 0;
    const idx = activeHighlight.regions.findIndex((r) => r.id === activeRegion.id);
    return idx >= 0 ? idx : 0;
  }, [activeHighlight, activeRegion]);

  const { contributingBookshelf, exactIntermediaryIdSet } = useMemo(() => {
    const exactIds = new Set<string>();
    for (const w of primaryPixelWitnesses) exactIds.add(w.manuscriptId);
    for (const w of lxxPixelWitnesses) exactIds.add(w.manuscriptId);
    for (const h of sameLanguageExactHighlights) exactIds.add(h.manuscriptId);
    if (secondaryGreekLxxWitness?.exactHighlight) {
      exactIds.add(secondaryGreekLxxWitness.exactHighlight.manuscriptId);
    }
    if (resolvedPrimaryFolio) {
      exactIds.add(resolvedPrimaryFolio.manuscriptId);
    }
    const baseShelf: IntermediarySourceBook[] = getContributingBookshelfForVerse(
      book,
      chapter,
      verse,
      exactIds,
    );

    const combinedShelf = [...baseShelf];
    const existingIds = new Set(combinedShelf.map((s) => s.id));

    // Include the earliest attesting Pre-DSS Hebrew (OT) or early NT papyrus (NT) spine directly on the shelf
    const ultraPrimaryMs = ultraEarlyAttesting.find((ms) =>
      isOT ? ms.tradition === 'pre_dss_hebrew' : ms.tradition === 'nt_papyri',
    );
    if (ultraPrimaryMs && !existingIds.has(ultraPrimaryMs.id)) {
      combinedShelf.unshift(
        buildIntermediarySourceFromManuscript(ultraPrimaryMs, book.name, chapter, verse),
      );
      existingIds.add(ultraPrimaryMs.id);
    }

    // Also ensure any exact-match ultra-ancient pixel/highlight witness (e.g. P75, P45, 1QIsa-a) is represented
    if (!isOT) {
      for (const w of primaryPixelWitnesses) {
        const ms = manuscriptsById.get(w.manuscriptId);
        if (ms && ms.tradition === 'nt_papyri' && !existingIds.has(ms.id)) {
          combinedShelf.unshift(
            buildIntermediarySourceFromManuscript(ms, book.name, chapter, verse),
          );
          existingIds.add(ms.id);
        }
      }
    }

    const sortedShelf = sortBookshelfSourcesOldestFirst(combinedShelf);

    const hasAnyExactDss = Array.from(exactIds).some((id) => isDeadSeaScrollSource(id));
    const hasAnyExactLxx = Array.from(exactIds).some((id) => {
      const m = manuscriptsById.get(id);
      return Boolean(
        m &&
          (m.tradition === 'septuagint' ||
            (isOT && m.tradition === 'alexandrian_uncials')),
      );
    });

    const exactMatchedShelfIds = new Set<string>();
    for (const src of sortedShelf) {
      if (exactIds.has(src.id)) {
        exactMatchedShelfIds.add(src.id);
      } else if (src.id === 'dead-sea-scrolls' && hasAnyExactDss) {
        exactMatchedShelfIds.add(src.id);
      } else if (src.id === 'septuagint-lxx' && hasAnyExactLxx) {
        exactMatchedShelfIds.add(src.id);
      }
    }
    return { contributingBookshelf: sortedShelf, exactIntermediaryIdSet: exactMatchedShelfIds };
  }, [
    book,
    chapter,
    verse,
    isOT,
    manuscriptsById,
    ultraEarlyAttesting,
    primaryPixelWitnesses,
    lxxPixelWitnesses,
    sameLanguageExactHighlights,
    secondaryGreekLxxWitness,
    resolvedPrimaryFolio,
  ]);

  const activeBookshelfSource = useMemo(() => {
    if (!activeBookshelfSourceId) return null;
    const direct = getIntermediarySourceById(activeBookshelfSourceId);
    if (direct) return direct;
    const ms = manuscriptsById.get(activeBookshelfSourceId);
    if (ms) {
      return buildIntermediarySourceFromManuscript(ms, book.name, chapter, verse);
    }
    return null;
  }, [activeBookshelfSourceId, manuscriptsById, book.name, chapter, verse]);

  const criticalTextDisplay =
    originalVerse?.text ||
    curatedProvenance?.originalScrolls.find((w) => w.readingOriginal)?.readingOriginal ||
    '';

  const ancientScriptDisplay =
    originalVerse?.ancientScript ||
    (criticalTextDisplay ? deriveAncientFallback(criticalTextDisplay, isHebrewOrAramaic) : '');

  const activeAncientTarget = activePixelWord
    ? activePixelWord.fullAncient || activePixelWord.ancient.replace(/^-|-$/g, '')
    : activeWord?.ancient;
  const activeCriticalTarget = activePixelWord ? activePixelWord.orig : activeWord?.orig;

  const sequentialRanges = useMemo(() => {
    const ancientMode: MatchMode = isHebrewOrAramaic ? 'hebrew-ancient' : 'greek-ancient';
    const criticalMode: MatchMode = isHebrewOrAramaic ? 'hebrew-pointed' : 'greek-accented';
    return {
      ancient: computeSequentialRanges(
        ancientScriptDisplay,
        allKeyWordItems.map((k) => k.ancient),
        ancientMode,
      ),
      critical: computeSequentialRanges(
        criticalTextDisplay,
        allKeyWordItems.map((k) => k.orig),
        criticalMode,
      ),
    };
  }, [ancientScriptDisplay, criticalTextDisplay, isHebrewOrAramaic, allKeyWordItems]);

  const activeAncientRange = sequentialRanges.ancient?.[activeWordIndex] ?? null;
  const activeCriticalRange = sequentialRanges.critical?.[activeWordIndex] ?? null;

  const stage2Badge =
    book.testament === 'OT'
      ? `BHS (${scriptLanguage})`
      : 'NA28 / UBS5 (Greek)';

  const hasAssumption = Boolean(curatedProvenance?.hasTextualAssumption);
  const assumptionNote =
    curatedProvenance?.assumptionSummary ||
    curatedProvenance?.consolidatedSolution.assumptionsRequired[0] ||
    null;

  const canShowEsvToggle =
    Boolean(curatedProvenance?.esvText) &&
    !translationLabel.toUpperCase().startsWith('ESV');

  const displayedEnglishText =
    stage4Mode === 'esv' && curatedProvenance?.esvText
      ? curatedProvenance.esvText
      : englishText ?? curatedProvenance?.esvText ?? null;

  const activeEnglishLabel =
    stage4Mode === 'esv' && curatedProvenance?.esvText ? 'ESV (Curated)' : translationLabel;

  const englishTokens = useMemo(
    () => (displayedEnglishText ? tokenizeEnglishText(displayedEnglishText) : []),
    [displayedEnglishText],
  );

  const englishCandidates = useMemo(() => {
    const targetGloss = activePixelWord?.gloss ?? activeWord?.gloss ?? '';
    const targetPhrase = activePixelWord?.englishPhraseMatch ?? activeWord?.englishPhraseMatch;
    if (!targetGloss && !targetPhrase) return [];
    return buildEnglishCandidates(targetPhrase, targetGloss);
  }, [activePixelWord, activeWord]);

  const relatedEnglishTokenIndices = useMemo(() => {
    const set = new Set<number>();
    if (!displayedEnglishText || englishCandidates.length === 0) return set;

    const cleanCandidates = englishCandidates
      .flatMap((c) => c.toLowerCase().split(/\s+/))
      .map((c) => c.replace(/[^a-z0-9]/g, ''))
      .filter((c) => c.length >= 2);

    for (const tok of englishTokens) {
      if (!tok.isWord || !tok.clean) continue;
      if (cleanCandidates.includes(tok.clean)) {
        set.add(tok.tokenIdx);
        continue;
      }
      if (tok.clean.length >= 4) {
        for (const cand of cleanCandidates) {
          if (cand.length >= 4 && (cand.startsWith(tok.clean.slice(0, 5)) || tok.clean.startsWith(cand.slice(0, 5)))) {
            set.add(tok.tokenIdx);
            break;
          }
        }
      }
    }
    return set;
  }, [displayedEnglishText, englishCandidates, englishTokens]);

  const handleClickEnglishWord = (tok: EnglishToken) => {
    if (!tok.isWord || !tok.clean) return;

    let query: PixelWordQuery = { englishWord: tok.clean };

    const enrichFromWordEntry = (wd: {
      strongs?: string;
      orig?: string;
      ancient?: string;
      fullAncient?: string;
      gloss?: string;
      translit?: string;
      englishPhraseMatch?: string;
    }) => {
      query = {
        englishWord: tok.clean,
        strongs: wd.strongs || query.strongs,
        orig: wd.orig || query.orig,
        ancient: wd.fullAncient || wd.ancient || query.ancient,
        gloss: wd.gloss || query.gloss,
        translit: wd.translit || query.translit,
        englishPhraseMatch: wd.englishPhraseMatch || query.englishPhraseMatch,
      };
    };

    // Helper: enrich query from critical originalVerse.words (read-only) so Strong's & Hebrew root
    // can match Qumran orthography even when an English translation word differs from a wordBox gloss.
    const tryEnrichFromOriginalVerse = () => {
      if (!originalVerse?.words || originalVerse.words.length === 0) return;
      const synthetic: PixelWitnessEntry = {
        manuscriptId: 'orig',
        manuscriptName: 'orig',
        siglum: '',
        dateDisplay: '',
        language: scriptLanguage,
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
        words: originalVerse.words.map((w, idx) => ({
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
      const matched = findBestMatchingWordIndices(synthetic, query);
      if (matched.length > 0 && originalVerse.words[matched[0]]) {
        enrichFromWordEntry(originalVerse.words[matched[0]]);
      }
    };

    if (activePixelWitness) {
      // 1. Direct match on the currently displayed witness column (e.g. 1QIsa-a Col. 26)
      let matched = findBestMatchingWordIndices(activePixelWitness, query);
      if (matched.length > 0 && activePixelWitness.words[matched[0]]) {
        enrichFromWordEntry(activePixelWitness.words[matched[0]]);
      } else {
        // 2. Enrich via originalVerse / read-only Strong's lookup (NEVER switching away from active witness!)
        tryEnrichFromOriginalVerse();
        if (!query.strongs) {
          for (const otherWitness of primaryPixelWitnesses) {
            if (otherWitness.manuscriptId === activePixelWitness.manuscriptId) continue;
            const otherMatched = findBestMatchingWordIndices(otherWitness, query);
            if (otherMatched.length > 0 && otherWitness.words[otherMatched[0]]) {
              enrichFromWordEntry(otherWitness.words[otherMatched[0]]);
              break;
            }
          }
        }

        // Retry matching on the active witness column using enriched Strong's / Hebrew root
        matched = findBestMatchingWordIndices(activePixelWitness, query);
        if (matched.length > 0 && activePixelWitness.words[matched[0]]) {
          enrichFromWordEntry(activePixelWitness.words[matched[0]]);
        } else if (activeWitnessColumns.length > 1) {
          // 3. If the verse spans two columns on the SAME scroll (e.g. 1QIsa-a Col. 26 -> Col. 27),
          // stay on the exact same Qumran manuscript and pan to its sibling column.
          for (let colIdx = 0; colIdx < activeWitnessColumns.length; colIdx += 1) {
            if (colIdx === selectedColumnIdx) continue;
            const siblingCol = activeWitnessColumns[colIdx];
            const colMatch = findBestMatchingWordIndices(siblingCol, query);
            if (colMatch.length > 0 && siblingCol.words[colMatch[0]]) {
              setSelectedColumnIdx(colIdx);
              enrichFromWordEntry(siblingCol.words[colMatch[0]]);
              break;
            }
          }
        }
      }
    } else {
      tryEnrichFromOriginalVerse();
    }

    setWordSelection({
      source: 'english',
      englishWord: tok.text,
      tokenIdx: tok.tokenIdx,
      query,
    });
  };

  const handleSelectWordChip = (item: KeyWordBridgeItem) => {
    setWordSelection({
      source: 'chip',
      keyWordId: item.id,
      query: {
        strongs: item.strongs,
        orig: item.orig,
        ancient: item.ancient,
        gloss: item.gloss,
        translit: item.translit,
        englishPhraseMatch: item.englishPhraseMatch,
      },
    });
  };

  const handleSelectPixelWord = (witness: PixelWitnessEntry, wordIdx: number) => {
    const siblings = getSplitSiblingIndices(witness, wordIdx);
    const wd = witness.words[siblings[0] ?? wordIdx];
    if (!wd) return;
    setWordSelection({
      source: 'pixel',
      witnessManuscriptId: witness.manuscriptId,
      pixelIndices: siblings,
      query: {
        strongs: wd.strongs,
        orig: wd.orig,
        ancient: wd.fullAncient || wd.ancient,
        gloss: wd.gloss,
        translit: wd.translit,
        englishPhraseMatch: wd.englishPhraseMatch,
      },
    });
  };

  const handleStepLogicalWord = (delta: number) => {
    if (allKeyWordItems.length === 0) return;
    const nextIdx = (activeWordIndex + delta + allKeyWordItems.length) % allKeyWordItems.length;
    handleSelectWordChip(allKeyWordItems[nextIdx]);
  };

  const handleStepRegion = (delta: number) => {
    if (!activeHighlight || activeHighlight.regions.length === 0) return;
    const len = activeHighlight.regions.length;
    const nextIdx = (activeRegionIndex + delta + len) % len;
    const targetItem = allKeyWordItems[nextIdx];
    if (targetItem) handleSelectWordChip(targetItem);
  };

  const handleImageLoad = (imagePath: string, e: React.SyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth, naturalHeight } = e.currentTarget;
    if (naturalWidth > 0 && naturalHeight > 0) {
      const aspect = naturalWidth / naturalHeight;
      setImgAspectMap((prev) =>
        prev[imagePath] && Math.abs(prev[imagePath] - aspect) < 0.01
          ? prev
          : { ...prev, [imagePath]: aspect },
      );
    }
  };

  const hasExactPixelWitnesses = primaryPixelWitnesses.length > 0;

  const hasResolvedTabToShow = Boolean(
    resolvedPrimaryFolio &&
      !hasExactPixelWitnesses &&
      (sameLanguageExactHighlights.length === 0 ||
        sameLanguageExactHighlights[0].manuscriptId !== resolvedPrimaryFolio.manuscriptId),
  );

  const renderWitnessSwitcher = () => {
    const primaryCount = hasExactPixelWitnesses
      ? primaryPixelWitnesses.length
      : sameLanguageExactHighlights.length;
    const totalTabs =
      primaryCount + (hasResolvedTabToShow ? 1 : 0) + (secondaryGreekLxxWitness ? 1 : 0);

    if (totalTabs <= 1) return null;

    return (
      <div className="vsf-folio-switcher" role="tablist" aria-label="Manuscript Witnesses">
        {hasExactPixelWitnesses
          ? primaryPixelWitnesses.map((pw, idx) => {
              const folioMs = manuscriptsById.get(pw.manuscriptId);
              const isSelected = witnessMode === 'primary' && idx === selectedWitnessIdx;
              const priorityBadge = getWitnessPriorityBadge(
                pw.manuscriptId,
                folioMs?.tradition,
                pw.dateDisplay || folioMs?.dateDisplay,
              );
              const ageCompare = priorityBadge
                ? getWitnessAgeComparison(pw.manuscriptId, pw.dateDisplay)
                : null;
              return (
                <button
                  key={`${pw.manuscriptId}-${pw.folio}-${idx}`}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  data-testid={`vsf-witness-tab-${pw.manuscriptId}`}
                  className={`vsf-folio-switch-btn${
                    priorityBadge ? ` is-ultra-ancient-tab is-${priorityBadge.kind}` : ''
                  }${isSelected ? ' is-active' : ''}`}
                  title={ageCompare ? `${priorityBadge?.shortTag} · ${ageCompare}` : undefined}
                  onClick={() => {
                    setWitnessMode('primary');
                    setSelectedWitnessIdx(idx);
                  }}
                >
                  {priorityBadge ? (
                    <span className={`vsf-tab-priority-badge is-${priorityBadge.kind}`}>
                      {priorityBadge.tabBadgeText}
                    </span>
                  ) : (
                    <Sparkles size={13} />
                  )}
                  <span>{formatPixelWitnessTabLabel(pw, folioMs)}</span>
                </button>
              );
            })
          : sameLanguageExactHighlights.map((folio, idx) => {
              const folioMs = manuscriptsById.get(folio.manuscriptId);
              const isSelected = witnessMode === 'primary' && idx === selectedWitnessIdx;
              const priorityBadge = getWitnessPriorityBadge(
                folio.manuscriptId,
                folioMs?.tradition,
                folioMs?.dateDisplay,
              );
              const ageCompare = priorityBadge
                ? getWitnessAgeComparison(folio.manuscriptId, folioMs?.dateDisplay)
                : null;
              return (
                <button
                  key={`${folio.manuscriptId}-${folio.folioLabel}`}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  data-testid={`vsf-witness-tab-${folio.manuscriptId}`}
                  className={`vsf-folio-switch-btn${
                    priorityBadge ? ` is-ultra-ancient-tab is-${priorityBadge.kind}` : ''
                  }${isSelected ? ' is-active' : ''}`}
                  title={ageCompare ? `${priorityBadge?.shortTag} · ${ageCompare}` : undefined}
                  onClick={() => {
                    setWitnessMode('primary');
                    setSelectedWitnessIdx(idx);
                  }}
                >
                  {priorityBadge ? (
                    <span className={`vsf-tab-priority-badge is-${priorityBadge.kind}`}>
                      {priorityBadge.tabBadgeText}
                    </span>
                  ) : (
                    <Sparkles size={13} />
                  )}
                  <span>
                    {folioMs ? `${folioMs.siglum} (${folioMs.dateDisplay})` : folio.folioLabel}
                  </span>
                </button>
              );
            })}

        {hasResolvedTabToShow && resolvedPrimaryFolio && (
          <button
            type="button"
            role="tab"
            aria-selected={
              witnessMode === 'resolved-folio' ||
              (witnessMode === 'primary' && primaryCount === 0)
            }
            className={`vsf-folio-switch-btn ${
              witnessMode === 'resolved-folio' ||
              (witnessMode === 'primary' && primaryCount === 0)
                ? 'is-active'
                : ''
            }`}
            onClick={() => setWitnessMode('resolved-folio')}
          >
            <ScrollText size={13} />
            <span>
              {isOT
                ? `Actual Hebrew Folio — Leningrad Codex (${resolvedPrimaryFolio.dateDisplay})`
                : `Actual ${resolvedPrimaryFolio.language} Folio (${resolvedPrimaryFolio.dateDisplay})`}
            </span>
          </button>
        )}

        {secondaryGreekLxxWitness && (
          <button
            type="button"
            role="tab"
            aria-selected={witnessMode === 'secondary-lxx'}
            className={`vsf-folio-switch-btn is-secondary ${
              witnessMode === 'secondary-lxx' ? 'is-active' : ''
            }`}
            onClick={() => setWitnessMode('secondary-lxx')}
          >
            <Languages size={13} />
            <span>{secondaryGreekLxxWitness.tabLabel}</span>
          </button>
        )}
      </div>
    );
  };

  const renderEarliestSurvivingBanner = () => {
    if (!earliestSurvivingBanner) return null;
    const {
      manuscript: ems,
      badge,
      ageAdvantage,
      baselineName,
      otherEarlyWitnesses,
      hasAuthenticQumranImage,
      caveBadge,
      coverageSummary,
    } = earliestSurvivingBanner;
    const kindClass = badge ? `is-${badge.kind}` : 'is-dss';
    const shortSiglum = ems.siglum.split('(')[0].trim() || ems.name;
    const conciseNote = ems.significance || ems.summary;

    if (hasAuthenticQumranImage && ems.imagePath) {
      return (
        <aside
          className={`vsf-earliest-banner vsf-qumran-priority-card ${kindClass}`}
          aria-label="Qumran Dead Sea Scroll Authentic Photograph"
          data-testid="vsf-earliest-surviving-banner"
          data-qumran-photo="true"
          data-manuscript-id={ems.id}
        >
          <figure className="vsf-qumran-photo-figure">
            <button
              type="button"
              className="vsf-qumran-photo-trigger"
              data-testid="vsf-qumran-photo-trigger"
              onClick={() => setEnlargedQumranManuscript(ems)}
              aria-label={`Enlarge authentic Qumran photograph of ${ems.name} (${ems.siglum})`}
            >
              <img
                src={assetUrl(ems.imagePath)}
                alt={`${ems.name} (${ems.siglum}) — authentic Qumran Dead Sea Scroll photograph attesting ${book.name} ${chapter}:${verse}`}
                className="vsf-qumran-photo-img"
                data-testid="vsf-qumran-priority-img"
                loading="eager"
              />
              <span className="vsf-qumran-photo-zoom-pill" aria-hidden="true">
                <ZoomIn size={12} />
                <span>Inspect Scroll Photo</span>
              </span>
            </button>
            <figcaption className="vsf-qumran-photo-caption">
              <strong>Surviving Qumran Scroll Photograph:</strong> Authentic archival image of{' '}
              {shortSiglum} (unmapped to individual word pixels), paired with the complete{' '}
              {baselineName} exact-pixel folio below.
              {ems.imageCredit && (
                <span className="vsf-qumran-photo-credit">{ems.imageCredit}</span>
              )}
            </figcaption>
          </figure>

          <div className="vsf-qumran-card-content">
            <div className="vsf-earliest-banner-top">
              <span className={`vsf-priority-badge ${kindClass}`}>
                ★ QUMRAN · {badge?.shortTag.toUpperCase() || 'DEAD SEA SCROLL'}
              </span>
              <span className="vsf-qumran-siglum-chip">{shortSiglum}</span>
              {caveBadge && (
                <span className="vsf-qumran-cave-chip">
                  <MapPin size={11} aria-hidden="true" />
                  <span>{caveBadge}</span>
                </span>
              )}
              <span className="vsf-earliest-date-chip">{ems.dateDisplay}</span>
              {ageAdvantage && (
                <span className="vsf-age-compare-chip" data-testid="vsf-earliest-age-chip">
                  {ageAdvantage}
                </span>
              )}
            </div>

            <div className="vsf-earliest-banner-title-row">
              <h4 className="vsf-earliest-banner-title">
                {ems.name} ({ems.siglum}) — Attests {book.name} {chapter}:{verse}
              </h4>
            </div>

            <div className="vsf-qumran-coverage-row">
              <span className="vsf-qumran-coverage-badge">
                <ScrollText size={12} aria-hidden="true" />
                <span>
                  Preserves {book.name}: <strong>{coverageSummary}</strong>
                </span>
              </span>
              <span className="vsf-qumran-lang-pill">
                {ems.language} · {ems.script}
              </span>
            </div>

            <p className="vsf-earliest-banner-note">{conciseNote}</p>

            {otherEarlyWitnesses.length > 0 && (
              <div className="vsf-earliest-also-row">
                <span className="vsf-earliest-also-label">Also attested in:</span>
                {otherEarlyWitnesses.map((other) => (
                  <button
                    key={other.id}
                    type="button"
                    className="vsf-earliest-also-chip"
                    onClick={() =>
                      isQumranManuscript(other) && other.imagePath
                        ? setEnlargedQumranManuscript(other)
                        : setActiveBookshelfSourceId(other.id)
                    }
                    title={
                      isQumranManuscript(other) && other.imagePath
                        ? `View authentic Qumran photograph of ${other.name}`
                        : `Inspect ${other.name}`
                    }
                  >
                    {other.siglum.split('(')[0].trim()} · {other.dateDisplay}
                  </button>
                ))}
              </div>
            )}

            <div className="vsf-qumran-card-actions">
              <button
                type="button"
                className="vsf-earliest-cta-btn"
                data-testid="vsf-qumran-enlarge-btn"
                onClick={() => setEnlargedQumranManuscript(ems)}
              >
                <Maximize2 size={14} aria-hidden="true" />
                <span>Enlarge Scroll Photo</span>
              </button>
              <button
                type="button"
                className="vsf-qumran-secondary-btn"
                data-testid="vsf-earliest-modal-btn"
                onClick={() => setActiveBookshelfSourceId(ems.id)}
              >
                <BookOpen size={14} aria-hidden="true" />
                <span>Inspect {shortSiglum} Record</span>
                <ArrowUpRight size={14} aria-hidden="true" />
              </button>
            </div>
          </div>
        </aside>
      );
    }

    return (
      <aside
        className={`vsf-earliest-banner ${kindClass}`}
        aria-label="Earliest Surviving Source Priority Notice"
        data-testid="vsf-earliest-surviving-banner"
        data-qumran-photo="false"
      >
        <div className="vsf-earliest-banner-main">
          <div className="vsf-earliest-banner-top">
            <span className={`vsf-priority-badge ${kindClass}`}>
              ★ EARLIEST SURVIVING SOURCE · {badge?.shortTag.toUpperCase() || 'ANCIENT WITNESS'}
            </span>
            {caveBadge && (
              <span className="vsf-qumran-cave-chip">
                <MapPin size={11} aria-hidden="true" />
                <span>{caveBadge}</span>
              </span>
            )}
            <span className="vsf-earliest-date-chip">{ems.dateDisplay}</span>
            {ageAdvantage && (
              <span className="vsf-age-compare-chip" data-testid="vsf-earliest-age-chip">
                {ageAdvantage}
              </span>
            )}
          </div>

          <div className="vsf-earliest-banner-title-row">
            <h4 className="vsf-earliest-banner-title">
              {ems.name} ({ems.siglum}) — Attests {book.name} {chapter}:{verse}
            </h4>
          </div>

          <p className="vsf-earliest-banner-note">{conciseNote}</p>

          {otherEarlyWitnesses.length > 0 && (
            <div className="vsf-earliest-also-row">
              <span className="vsf-earliest-also-label">Also attested in:</span>
              {otherEarlyWitnesses.map((other) => (
                <button
                  key={other.id}
                  type="button"
                  className="vsf-earliest-also-chip"
                  onClick={() => setActiveBookshelfSourceId(other.id)}
                >
                  {other.siglum.split('(')[0].trim()} · {other.dateDisplay}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="vsf-earliest-banner-actions">
          <button
            type="button"
            className="vsf-earliest-cta-btn"
            data-testid="vsf-earliest-modal-btn"
            onClick={() => setActiveBookshelfSourceId(ems.id)}
          >
            <BookOpen size={14} aria-hidden="true" />
            <span>Inspect {shortSiglum} Source</span>
            <ArrowUpRight size={14} aria-hidden="true" />
          </button>
          {isQumranManuscript(ems) && !ems.imagePath && ems.sourceUrl && (
            <a
              href={ems.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="vsf-qumran-iaa-link"
              data-testid="vsf-qumran-iaa-link"
              title={`Open official Israel Antiquities Authority (IAA) fragment photograph for ${ems.name} (${ems.siglum})`}
            >
              <ExternalLink size={13} aria-hidden="true" />
              <span>View Official IAA Photo ↗</span>
            </a>
          )}
        </div>
      </aside>
    );
  };

  const renderOmissionNotice = () => {
    if (omittedInWitnesses.length === 0) return null;
    const names = omittedInWitnesses
      .map((id) => manuscriptsById.get(id)?.name || id)
      .join(', ');
    return (
      <div className="vsf-omitted-callout" role="note">
        <AlertTriangle size={14} />
        <span>
          <strong>Manuscript Textual Note:</strong> {book.name} {chapter}:{verse} is omitted in
          firsthand <strong>{names}</strong> (canonical verses preserved in surviving witnesses).
        </span>
      </div>
    );
  };

  // =========================================================================
  // WAVE 6: Exact-Pixel Zoomed Scroll Text Viewer (All 31,102 Verses)
  // =========================================================================
  const renderExactPixelScrollSection = (witness: PixelWitnessEntry) => {
    const ms = manuscriptsById.get(witness.manuscriptId) ?? null;
    const traditionMeta = ms ? TRADITION_META[ms.tradition] : null;
    const isSecondaryLxxView = witnessMode === 'secondary-lxx' && Boolean(secondaryGreekLxxWitness);
    const witnessIsGreek = isSecondaryLxxView || witness.language.toLowerCase().includes('greek');
    const priorityBadge = !isSecondaryLxxView
      ? getWitnessPriorityBadge(
          witness.manuscriptId,
          ms?.tradition,
          witness.dateDisplay || ms?.dateDisplay,
        )
      : null;
    const ageComparisonLabel = priorityBadge
      ? getWitnessAgeComparison(witness.manuscriptId, witness.dateDisplay)
      : null;

    const imgAspect =
      imgAspectMap[witness.imagePath] ??
      (witness.imageWidth > 0 && witness.imageHeight > 0
        ? witness.imageWidth / witness.imageHeight
        : 0.95);

    const crop = computeZoomCropGeometry(witness, activePixelWordIndices, imgAspect);

    // Collect active boxes for connector line & close-up loupe
    const activeBoxList: Array<{ wordIdx: number; word: PixelWordEntry; pct: PixelBox }> = [];
    for (const idx of activePixelWordIndices) {
      const wd = witness.words[idx];
      if (!wd) continue;
      for (const seg of getWordEntryBoxes(wd)) {
        if (seg.pct && seg.pct.w > 0 && seg.pct.h > 0) {
          activeBoxList.push({ wordIdx: idx, word: wd, pct: seg.pct });
        }
      }
    }

    const widestActiveBox =
      activeBoxList.length > 0
        ? activeBoxList.reduce((best, cur) => (cur.pct.w > best.pct.w ? cur : best))
        : null;

    const loupeFocusBox: ScrollHighlightBox = widestActiveBox
      ? {
          x: widestActiveBox.pct.x,
          y: widestActiveBox.pct.y,
          width: widestActiveBox.pct.w,
          height: widestActiveBox.pct.h,
        }
      : {
          x: witness.verseBoxPct.x,
          y: witness.verseBoxPct.y,
          width: witness.verseBoxPct.w,
          height: witness.verseBoxPct.h,
        };
    const loupe = computeLoupeGeometry(loupeFocusBox, imgAspect, 16 / 9);

    const activeSet = new Set(activePixelWordIndices);
    const primaryWd = activePixelWord;
    const splitLines = Array.from(
      new Set(
        activePixelWordIndices
          .map((i) => witness.words[i]?.line)
          .filter((ln): ln is number => typeof ln === 'number' && ln > 0),
      ),
    );
    const isSplitAcrossLines = activeBoxList.length > 1 && splitLines.length > 1;
    const activeAncients = activePixelWordIndices
      .map((i) => witness.words[i]?.ancient || '')
      .filter(Boolean);
    const allIdenticalUnmarked =
      activeAncients.length > 1 &&
      !activeAncients.some((s) => s.includes('-')) &&
      activeAncients.every((s) => s === activeAncients[0]);
    const displayAncient = primaryWd
      ? primaryWd.fullAncient ||
        (allIdenticalUnmarked
          ? activeAncients[0]
          : activeAncients.map((s) => s.replace(/^-|-$/g, '')).join('')) ||
        primaryWd.ancient
      : activeWord?.ancient || '';

    const displayTagLabel = primaryWd
      ? `${primaryWd.fullAncient || primaryWd.ancient}${primaryWd.strongs ? ` · ${primaryWd.strongs}` : ''}`
      : '';

    return (
      <section className="vsf-section" aria-label="Exact Pixel Ancient Scroll Viewer">
        <div className="vsf-section-header">
          <div className="vsf-section-title-group">
            <div className="vsf-priority-badge-row">
              {isSecondaryLxxView && secondaryGreekLxxWitness ? (
                <span className="vsf-folio-badge is-secondary-lxx">
                  <Languages size={13} />
                  <span>{secondaryGreekLxxWitness.tabLabel}</span>
                </span>
              ) : priorityBadge ? (
                <span
                  className={`vsf-priority-badge is-${priorityBadge.kind}`}
                  data-testid="vsf-active-priority-badge"
                >
                  <span>{priorityBadge.badgeText}</span>
                </span>
              ) : (
                <span className="vsf-folio-badge is-exact">
                  <Sparkles size={13} />
                  <span>
                    Exact Scroll Pixels · {witness.precision === 'hand-verified-word' ? 'Hand-Verified' : 'Word-Exact'} Alignment
                  </span>
                </span>
              )}
              {ageComparisonLabel && (
                <span
                  className="vsf-age-compare-chip"
                  data-testid="vsf-active-age-chip"
                >
                  {ageComparisonLabel}
                </span>
              )}
            </div>
            <h3 className="vsf-section-title">
              {ms ? `${ms.name} (${ms.siglum})` : witness.manuscriptName} ·{' '}
              {witness.folio.startsWith('p.') || witness.folio.startsWith('fol.')
                ? witness.folio
                : `${witness.folio}`}
            </h3>
            <p className="vsf-section-subtitle">
              {book.name} {chapter}:{verse} — Column {witness.column}, Lines {witness.lineStart}
              {witness.lineEnd !== witness.lineStart ? `–${witness.lineEnd}` : ''} ({witness.language} ·{' '}
              {witness.dateDisplay}). Click any word in the English text above or directly on the scroll below.
            </p>
          </div>

          {ms && traditionMeta && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {onSelectTradition ? (
                <button
                  type="button"
                  className="vsf-tradition-pill"
                  onClick={() => onSelectTradition(ms.tradition)}
                  title={`Explore ${traditionMeta.label}`}
                >
                  <span
                    className="vsf-tradition-swatch"
                    style={{ backgroundColor: getTraditionColor(ms.tradition) }}
                  />
                  <span>{traditionMeta.label}</span>
                  <span>· {ms.dateDisplay}</span>
                </button>
              ) : (
                <span className="vsf-stage-badge">
                  {traditionMeta.label} · {ms.dateDisplay}
                </span>
              )}
            </div>
          )}
        </div>

        {renderWitnessSwitcher()}
        {renderOmissionNotice()}

        {!isSecondaryLxxView && additionalQumranWitnesses.length > 0 && (
          <div className="vsf-qumran-companion-bar" role="note">
            <span className="vsf-qumran-companion-label">Additional Qumran witness:</span>
            {additionalQumranWitnesses.map((qms) => (
              <button
                key={qms.id}
                type="button"
                className="vsf-qumran-companion-chip"
                onClick={() =>
                  qms.imagePath
                    ? setEnlargedQumranManuscript(qms)
                    : setActiveBookshelfSourceId(qms.id)
                }
                title={
                  qms.imagePath
                    ? `View authentic Qumran scroll photograph of ${qms.name} (${qms.siglum})`
                    : `Inspect ${qms.name} (${qms.siglum})`
                }
              >
                <ScrollText size={11} aria-hidden="true" />
                <span>
                  {qms.siglum.split('(')[0].trim()} · {qms.dateDisplay}
                  {qms.imagePath ? ' · Photo' : ''}
                </span>
              </button>
            ))}
          </div>
        )}

        {isSecondaryLxxView && (
          <div className="vsf-lxx-callout" role="note">
            <Languages size={15} />
            <span>
              Secondary Translation Note: Written in Koine Greek (an ancient translation of the
              Hebrew Old Testament), shown alongside primary Hebrew/Aramaic witnesses for comparison.
            </span>
          </div>
        )}

        <div className="vsf-viewer-grid">
          {/* Left: Zoomed Scroll Text (default) OR Full Folio Page */}
          <div className="vsf-scroll-stage">
            <div className="vsf-scroll-toolbar">
              <div className="vsf-view-mode-toggle" role="group" aria-label="Scroll View Mode">
                <button
                  type="button"
                  className={`vsf-view-mode-btn ${viewMode === 'zoomed' ? 'is-active' : ''}`}
                  onClick={() => setViewMode('zoomed')}
                  aria-pressed={viewMode === 'zoomed'}
                >
                  <ZoomIn size={13} />
                  <span>Zoomed Scroll Text</span>
                </button>
                <button
                  type="button"
                  className={`vsf-view-mode-btn ${viewMode === 'full' ? 'is-active' : ''}`}
                  onClick={() => setViewMode('full')}
                  aria-pressed={viewMode === 'full'}
                >
                  <Maximize2 size={13} />
                  <span>Full Folio Page</span>
                </button>
              </div>

              {activeWitnessColumns.length > 1 && (
                <div
                  className="vsf-col-selector"
                  role="group"
                  aria-label="Scroll column continuation"
                >
                  {activeWitnessColumns.map((colWitness, colIdx) => {
                    const isColActive = colIdx === selectedColumnIdx;
                    return (
                      <button
                        key={`${colWitness.manuscriptId}-${colWitness.folio}-${colIdx}`}
                        type="button"
                        className={`vsf-col-pill ${isColActive ? 'is-active' : ''}`}
                        onClick={() => setSelectedColumnIdx(colIdx)}
                        aria-pressed={isColActive}
                        title={`View ${colWitness.folio} (${colWitness.words.length} mapped words)`}
                      >
                        {colWitness.folio}
                      </button>
                    );
                  })}
                </div>
              )}

              {isSplitAcrossLines && (
                <span className="vsf-split-pill">
                  Line-wrap split: lines {splitLines.join(' → ')} (both parts highlighted)
                </span>
              )}
            </div>

            {viewMode === 'zoomed' ? (
              <div className="vsf-zoom-crop-frame">
                <div
                  className="vsf-zoom-crop-viewport"
                  style={{ aspectRatio: `${crop.cropAspect}` }}
                >
                  <div
                    className="vsf-zoom-crop-stage"
                    style={{
                      width: `${(100 / crop.cropW) * 100}%`,
                      height: `${(100 / crop.cropH) * 100}%`,
                      left: `${-(crop.cropX / crop.cropW) * 100}%`,
                      top: `${-(crop.cropY / crop.cropH) * 100}%`,
                    }}
                  >
                    <img
                      src={assetUrl(witness.imagePath)}
                      alt={`${witness.manuscriptName} ${witness.folio} zoomed to ${book.name} ${chapter}:${verse}`}
                      className="vsf-zoom-crop-img"
                      onLoad={(e) => handleImageLoad(witness.imagePath, e)}
                    />

                    {/* Subtle dashed verse extent frame */}
                    {witness.verseBoxPct && witness.verseBoxPct.w > 0 && (
                      <div
                        className="vsf-verse-boundary-box"
                        style={{
                          left: `${witness.verseBoxPct.x}%`,
                          top: `${witness.verseBoxPct.y}%`,
                          width: `${witness.verseBoxPct.w}%`,
                          height: `${witness.verseBoxPct.h}%`,
                        }}
                      />
                    )}

                    {/* Connector line when a word wraps across two lines */}
                    {activeBoxList.length === 2 && (
                      <svg
                        className="vsf-zoom-connector-svg"
                        viewBox="0 0 100 100"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                      >
                        <line
                          x1={activeBoxList[0].pct.x + activeBoxList[0].pct.w / 2}
                          y1={activeBoxList[0].pct.y + activeBoxList[0].pct.h / 2}
                          x2={activeBoxList[1].pct.x + activeBoxList[1].pct.w / 2}
                          y2={activeBoxList[1].pct.y + activeBoxList[1].pct.h / 2}
                          stroke="#ffd56b"
                          strokeWidth="0.22"
                          strokeDasharray="0.55 0.4"
                          strokeOpacity="0.88"
                        />
                      </svg>
                    )}

                    {/* Clickable word boxes directly on the zoomed ancient scroll */}
                    {witness.words.map((wd, wIdx) => {
                      const isActive = activeSet.has(wIdx);
                      const isFirstActive =
                        isActive && activePixelWordIndices[0] === wIdx;
                      const segments = getWordEntryBoxes(wd);
                      return segments.map((seg, sIdx) => (
                        <button
                          key={`pxbox-${witness.manuscriptId}-${wIdx}-${sIdx}`}
                          type="button"
                          className={`vsf-pixel-word-box ${isActive ? 'is-active' : ''}`}
                          style={{
                            left: `${seg.pct.x}%`,
                            top: `${seg.pct.y}%`,
                            width: `${seg.pct.w}%`,
                            height: `${seg.pct.h}%`,
                          }}
                          onClick={() => handleSelectPixelWord(witness, wIdx)}
                          aria-label={`${wd.orig} (${wd.ancient}) — "${wd.gloss}"${wd.strongs ? ` [${wd.strongs}]` : ''}`}
                          title={`${wd.orig} · ${wd.ancient} — “${wd.gloss}”${wd.strongs ? ` (${wd.strongs})` : ''}`}
                        >
                          {isFirstActive && sIdx === 0 && displayTagLabel && (
                            <span className="vsf-pixel-word-tag">{displayTagLabel}</span>
                          )}
                        </button>
                      ));
                    })}
                  </div>

                  <div className="vsf-zoom-crop-hud">
                    <span className="vsf-zoom-crop-pill">
                      {crop.zoomFactor.toFixed(1)}× Zoomed Scroll Text ·{' '}
                      {witness.folio} · Col. {witness.column}
                    </span>
                    {!hasExactPixelMatchForSelection && wordSelection.source === 'english' && (
                      <span className="vsf-zoom-crop-pill">
                        Showing verse region (no 1:1 token for “{wordSelection.englishWord}”)
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="vsf-scroll-frame">
                <div className="vsf-scroll-canvas">
                  <img
                    src={assetUrl(witness.imagePath)}
                    alt={`${witness.manuscriptName} ${witness.folio} full page`}
                    className="vsf-scroll-img"
                    onLoad={(e) => handleImageLoad(witness.imagePath, e)}
                  />
                  <div className="vsf-scroll-overlay">
                    {witness.verseBoxPct && witness.verseBoxPct.w > 0 && (
                      <div
                        className="vsf-hebrew-locator-box"
                        style={{
                          left: `${witness.verseBoxPct.x}%`,
                          top: `${witness.verseBoxPct.y}%`,
                          width: `${witness.verseBoxPct.w}%`,
                          height: `${witness.verseBoxPct.h}%`,
                        }}
                      >
                        <span className="vsf-hebrew-locator-tag">
                          {book.name} {chapter}:{verse} · Col. {witness.column}
                        </span>
                      </div>
                    )}

                    {witness.words.map((wd, wIdx) => {
                      const isActive = activeSet.has(wIdx);
                      const segments = getWordEntryBoxes(wd);
                      return segments.map((seg, sIdx) => (
                        <button
                          key={`fullbox-${witness.manuscriptId}-${wIdx}-${sIdx}`}
                          type="button"
                          className={`vsf-pixel-word-box ${isActive ? 'is-active' : ''}`}
                          style={{
                            left: `${seg.pct.x}%`,
                            top: `${seg.pct.y}%`,
                            width: `${seg.pct.w}%`,
                            height: `${seg.pct.h}%`,
                          }}
                          onClick={() => handleSelectPixelWord(witness, wIdx)}
                          title={`${wd.orig} · ${wd.ancient} — “${wd.gloss}”`}
                        />
                      ));
                    })}
                  </div>
                </div>
              </div>
            )}

            <div className="vsf-scroll-meta">
              <div className="vsf-scroll-meta-title">
                {witness.manuscriptName} · {witness.folio} · Col. {witness.column} (Lines{' '}
                {witness.lineStart}–{witness.lineEnd})
              </div>
              <div className="vsf-scroll-meta-desc">
                Glowing molten-gold boxes sit on the exact manuscript ink pixels for{' '}
                <strong>{book.name} {chapter}:{verse}</strong>. Faint outlines show neighboring
                words on the scroll—click any box to inspect its strokes and English meaning.
              </div>
              <div className="vsf-scroll-meta-footer">
                <span className="vsf-credit-line">
                  {ms?.imageCredit || `${witness.manuscriptName} archival digital facsimile`}
                </span>
                {ms && (
                  <button
                    type="button"
                    className="vsf-inspect-btn"
                    onClick={() => onSelectManuscript(ms.id)}
                  >
                    <span>Inspect Full Manuscript Record</span>
                    <ArrowUpRight size={14} />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Right: Ultra-Close Word Loupe & Exact Word Metadata */}
          <div className="vsf-loupe-card">
            <div className="vsf-loupe-header">
              <span className="vsf-loupe-title">
                <ZoomIn size={14} />
                <span>
                  Word Stroke Loupe · #{activeWordIndex + 1} of {allKeyWordItems.length}
                </span>
              </span>

              {allKeyWordItems.length > 1 && (
                <div className="vsf-loupe-nav">
                  <button
                    type="button"
                    className="vsf-loupe-nav-btn"
                    onClick={() => handleStepLogicalWord(-1)}
                    aria-label="Previous word in verse"
                  >
                    <ChevronLeft size={13} />
                  </button>
                  <button
                    type="button"
                    className="vsf-loupe-nav-btn"
                    onClick={() => handleStepLogicalWord(1)}
                    aria-label="Next word in verse"
                  >
                    <ChevronRight size={13} />
                  </button>
                </div>
              )}
            </div>

            <div className="vsf-loupe-viewport">
              <img
                src={assetUrl(witness.imagePath)}
                alt={`Magnified ink strokes for ${primaryWd?.orig || book.name}`}
                className="vsf-loupe-zoom-img"
                style={{
                  width: `${loupe.scale * 100}%`,
                  transform: `translate(-${loupe.cx}%, -${loupe.cy}%)`,
                }}
              />
              <div
                className="vsf-loupe-reticle"
                style={{
                  width: `${loupe.reticleWidthPct}%`,
                  height: `${loupe.reticleHeightPct}%`,
                }}
              />
              <span className="vsf-loupe-zoom-badge">{loupe.scale.toFixed(1)}× stroke loupe</span>
            </div>

            <div className="vsf-loupe-letters-panel">
              <div className="vsf-loupe-metric-box">
                <span className="vsf-loupe-metric-label">Exact Scroll Letters</span>
                <span
                  className={`vsf-loupe-ancient-display ${
                    witnessIsGreek ? 'is-greek' : 'is-hebrew'
                  }`}
                >
                  {displayAncient || '—'}
                </span>
                <span className="vsf-loupe-translit">
                  {splitLines.length > 0
                    ? `Col. ${witness.column} · Line${splitLines.length > 1 ? 's' : ''} ${splitLines.join(' & ')}`
                    : witness.folio}
                  {primaryWd ? ` · ${primaryWd.px.w}×${primaryWd.px.h}px` : ''}
                </span>
              </div>

              <div className="vsf-loupe-metric-box">
                <span className="vsf-loupe-metric-label">Critical Form &amp; Gloss</span>
                <span
                  className={`vsf-loupe-modern-display ${
                    witnessIsGreek ? 'is-greek' : 'is-hebrew'
                  }`}
                >
                  {primaryWd?.orig || activeWord?.orig || '—'}
                </span>
                <span className="vsf-loupe-translit">
                  {activeWord?.translit || primaryWd?.translit || ''}
                  {(primaryWd?.strongs || activeWord?.strongs)
                    ? ` · ${primaryWd?.strongs || activeWord?.strongs}`
                    : ''}
                </span>
                <span className="vsf-loupe-gloss">
                  “{primaryWd?.gloss || activeWord?.gloss || '—'}”
                </span>
              </div>
            </div>

            {lexiconEntry && (
              <div className="vsf-loupe-lexicon" data-testid="vsf-loupe-lexicon">
                <div className="vsf-lexicon-eyebrow">
                  <span className="vsf-lexicon-label">
                    <BookOpen size={11} />
                    <span>
                      {lexiconEntry.language} Lexicon · {lexiconEntry.strongs}
                      {lexiconEntry.partOfSpeech ? ` · ${lexiconEntry.partOfSpeech}` : ''}
                    </span>
                  </span>
                </div>
                <p className="vsf-lexicon-short">{lexiconEntry.shortDef}</p>
                {visibleFullDef && <p className="vsf-lexicon-full">{visibleFullDef}</p>}
                {lexiconEntry.derivation && (
                  <div className="vsf-lexicon-root">
                    <strong>Root / Derivation:</strong> {lexiconEntry.derivation}
                  </div>
                )}
              </div>
            )}

            <div className="vsf-letter-guide">
              <span className="vsf-letter-guide-label">
                {primaryWd?.letterGuide
                  ? 'How to Spot These Letters on the Scroll'
                  : isSplitAcrossLines
                    ? 'Scriptio Continua Line-Wrap Match'
                    : 'Exact Manuscript Coordinate Guide'}
              </span>
              <p className="vsf-letter-guide-text">
                {primaryWd?.letterGuide ? (
                  primaryWd.letterGuide
                ) : isSplitAcrossLines ? (
                  <>
                    In early continuous-script copying,{' '}
                    <strong>{displayAncient}</strong> wraps across the column margin from{' '}
                    <strong>line {splitLines[0]}</strong>
                    {witness.words[activePixelWordIndices[0]]?.ancient !==
                    witness.words[activePixelWordIndices[1]]?.ancient ? (
                      <>
                        {' '}
                        (<code>{witness.words[activePixelWordIndices[0]]?.ancient}</code>)
                      </>
                    ) : null}{' '}
                    onto <strong>line {splitLines[splitLines.length - 1]}</strong>
                    {witness.words[activePixelWordIndices[0]]?.ancient !==
                    witness.words[activePixelWordIndices[1]]?.ancient ? (
                      <>
                        {' '}
                        (<code>{witness.words[activePixelWordIndices[1]]?.ancient}</code>)
                      </>
                    ) : null}
                    . Both segments are linked and highlighted in gold on the zoomed scroll.
                  </>
                ) : primaryWd ? (
                  <>
                    Aligned directly to <strong>{witness.manuscriptName}</strong> (
                    <strong>{witness.folio}</strong>, col. {witness.column}
                    {primaryWd.line ? `, line ${primaryWd.line}` : ''}) at pixel coordinates{' '}
                    <code>
                      ({primaryWd.px.x}, {primaryWd.px.y}, {primaryWd.px.w}×{primaryWd.px.h}px)
                    </code>
                    .
                  </>
                ) : (
                  <>
                    Click any word in the English verse above or click directly on any outlined word
                    box in the zoomed manuscript view to lock onto its ink strokes.
                  </>
                )}
              </p>
            </div>
          </div>
        </div>
      </section>
    );
  };

  const renderExactFolioSection = () => {
    if (!activeHighlight || !activeRegion) return null;
    const ms = manuscriptsById.get(activeHighlight.manuscriptId) ?? null;
    const imgAspect = imgAspectMap[activeHighlight.imagePath] ?? 1.35;
    const loupe = computeLoupeGeometry(activeRegion.box, imgAspect, 16 / 9);
    const traditionMeta = ms ? TRADITION_META[ms.tradition] : null;
    const isSecondaryLxxView = witnessMode === 'secondary-lxx' && Boolean(secondaryGreekLxxWitness);
    const regionIsGreek = isSecondaryLxxView || !isHebrewOrAramaic;
    const priorityBadge = !isSecondaryLxxView
      ? getWitnessPriorityBadge(activeHighlight.manuscriptId, ms?.tradition, ms?.dateDisplay)
      : null;
    const ageComparisonLabel = priorityBadge
      ? getWitnessAgeComparison(activeHighlight.manuscriptId, ms?.dateDisplay)
      : null;

    return (
      <section className="vsf-section" aria-label="Highlighted Ancient Scroll Viewer">
        <div className="vsf-section-header">
          <div className="vsf-section-title-group">
            <div className="vsf-priority-badge-row">
              {isSecondaryLxxView && secondaryGreekLxxWitness ? (
                <span className="vsf-folio-badge is-secondary-lxx">
                  <Languages size={13} />
                  <span>{secondaryGreekLxxWitness.tabLabel}</span>
                </span>
              ) : priorityBadge ? (
                <span
                  className={`vsf-priority-badge is-${priorityBadge.kind}`}
                  data-testid="vsf-active-priority-badge"
                >
                  <span>{priorityBadge.badgeText}</span>
                </span>
              ) : (
                <span className="vsf-folio-badge is-exact">
                  <Sparkles size={13} />
                  <span>Exact Ancient Folio Match — Spot the Letters on the Scroll</span>
                </span>
              )}
              {ageComparisonLabel && (
                <span className="vsf-age-compare-chip" data-testid="vsf-active-age-chip">
                  {ageComparisonLabel}
                </span>
              )}
            </div>
            <h3 className="vsf-section-title">
              {ms ? `${ms.name} (${ms.siglum})` : activeHighlight.folioLabel}
            </h3>
            <p className="vsf-section-subtitle">{activeHighlight.scriptDescription}</p>
          </div>

          {ms && traditionMeta && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {onSelectTradition ? (
                <button
                  type="button"
                  className="vsf-tradition-pill"
                  onClick={() => onSelectTradition(ms.tradition)}
                  title={`Explore ${traditionMeta.label}`}
                >
                  <span
                    className="vsf-tradition-swatch"
                    style={{ backgroundColor: getTraditionColor(ms.tradition) }}
                  />
                  <span>{traditionMeta.label}</span>
                  <span>· {ms.dateDisplay}</span>
                </button>
              ) : (
                <span className="vsf-stage-badge">
                  {traditionMeta.label} · {ms.dateDisplay}
                </span>
              )}
            </div>
          )}
        </div>

        {renderWitnessSwitcher()}
        {renderOmissionNotice()}

        {isSecondaryLxxView && (
          <div className="vsf-lxx-callout" role="note">
            <Languages size={15} />
            <span>
              Written in Koine Greek (an ancient translation of the Hebrew), shown alongside the
              Hebrew Leningrad Codex for comparison.
            </span>
          </div>
        )}

        <div className="vsf-viewer-grid">
          <div className="vsf-scroll-stage">
            <div className="vsf-scroll-frame">
              <div className="vsf-scroll-canvas">
                <img
                  src={assetUrl(activeHighlight.imagePath)}
                  alt={activeHighlight.folioLabel}
                  className="vsf-scroll-img"
                  onLoad={(e) => handleImageLoad(activeHighlight.imagePath, e)}
                />
                <div className="vsf-scroll-overlay">
                  {activeHighlight.regions.map((region, idx) => {
                    const isActive = region.id === activeRegion.id;
                    return (
                      <button
                        key={region.id}
                        type="button"
                        className={`vsf-region-box ${isActive ? 'is-active' : ''}`}
                        style={{
                          left: `${region.box.x}%`,
                          top: `${region.box.y}%`,
                          width: `${region.box.width}%`,
                          height: `${region.box.height}%`,
                        }}
                        onClick={() => {
                          const targetItem = allKeyWordItems[idx];
                          if (targetItem) handleSelectWordChip(targetItem);
                        }}
                        aria-label={`${region.label}: ${region.ancientLetters} (${region.englishGloss})`}
                        title={`${region.label} — ${region.ancientLetters}`}
                      >
                        <span className="vsf-region-tag">{idx + 1}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="vsf-scroll-meta">
              <div className="vsf-scroll-meta-title">{activeHighlight.folioLabel}</div>
              <div className="vsf-scroll-meta-desc">
                Click any numbered highlight box on the manuscript—or tap a Key Word chip above—to
                zoom into the exact strokes.
              </div>
              <div className="vsf-scroll-meta-footer">
                <span className="vsf-credit-line">{activeHighlight.imageCredit}</span>
                {ms && (
                  <button
                    type="button"
                    className="vsf-inspect-btn"
                    onClick={() => onSelectManuscript(ms.id)}
                  >
                    <span>Inspect Full Manuscript Record</span>
                    <ArrowUpRight size={14} />
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="vsf-loupe-card">
            <div className="vsf-loupe-header">
              <span className="vsf-loupe-title">
                <ZoomIn size={14} />
                <span>
                  Magnified Letter Loupe · #{activeRegionIndex + 1} of {activeHighlight.regions.length}
                </span>
              </span>

              {activeHighlight.regions.length > 1 && (
                <div className="vsf-loupe-nav">
                  <button
                    type="button"
                    className="vsf-loupe-nav-btn"
                    onClick={() => handleStepRegion(-1)}
                    aria-label="Previous highlighted region"
                  >
                    <ChevronLeft size={13} />
                  </button>
                  <button
                    type="button"
                    className="vsf-loupe-nav-btn"
                    onClick={() => handleStepRegion(1)}
                    aria-label="Next highlighted region"
                  >
                    <ChevronRight size={13} />
                  </button>
                </div>
              )}
            </div>

            <div className="vsf-loupe-viewport">
              <img
                src={assetUrl(activeHighlight.imagePath)}
                alt={`Magnified detail: ${activeRegion.label}`}
                className="vsf-loupe-zoom-img"
                style={{
                  width: `${loupe.scale * 100}%`,
                  transform: `translate(-${loupe.cx}%, -${loupe.cy}%)`,
                }}
              />
              <div
                className="vsf-loupe-reticle"
                style={{
                  width: `${loupe.reticleWidthPct}%`,
                  height: `${loupe.reticleHeightPct}%`,
                }}
              />
              <span className="vsf-loupe-zoom-badge">{loupe.scale.toFixed(1)}× zoom</span>
            </div>

            <div className="vsf-loupe-letters-panel">
              <div className="vsf-loupe-metric-box">
                <span className="vsf-loupe-metric-label">Exact Ancient Letters</span>
                <span
                  className={`vsf-loupe-ancient-display ${
                    regionIsGreek ? 'is-greek' : 'is-hebrew'
                  }`}
                >
                  {activeRegion.ancientLetters}
                </span>
                <span className="vsf-loupe-translit">{activeRegion.label}</span>
              </div>

              <div className="vsf-loupe-metric-box">
                <span className="vsf-loupe-metric-label">Critical Form &amp; Meaning</span>
                <span
                  className={`vsf-loupe-modern-display ${
                    regionIsGreek ? 'is-greek' : 'is-hebrew'
                  }`}
                >
                  {activeRegion.originalWord}
                </span>
                <span className="vsf-loupe-translit">{activeRegion.transliteration}</span>
                <span className="vsf-loupe-gloss">“{activeRegion.englishGloss}”</span>
              </div>
            </div>

            <div className="vsf-letter-guide">
              <span className="vsf-letter-guide-label">How to Spot These Letters on the Scroll</span>
              <p className="vsf-letter-guide-text">{activeRegion.letterGuide}</p>
            </div>
          </div>
        </div>
      </section>
    );
  };

  const renderResolvedFolioSection = (resolved: ResolvedVerseFolio) => {
    const ms = manuscriptsById.get(resolved.manuscriptId) ?? null;
    const traditionMeta = ms ? TRADITION_META[ms.tradition] : null;
    const isRtl = resolved.language.toLowerCase() !== 'greek';
    const activeCol = getColumnBoxForOverride(resolved, columnOverride, isRtl);
    const imgAspect = imgAspectMap[resolved.imagePath] ?? 0.92;
    const loupe = computeLoupeGeometry(activeCol.box, imgAspect, 16 / 9);

    const colOptions: Array<{ idx: number; label: string }> =
      resolved.columns === 3
        ? isRtl
          ? [
              { idx: 0, label: 'Right col' },
              { idx: 1, label: 'Center col' },
              { idx: 2, label: 'Left col' },
            ]
          : [
              { idx: 0, label: 'Left col' },
              { idx: 1, label: 'Center col' },
              { idx: 2, label: 'Right col' },
            ]
        : resolved.columns === 2
          ? isRtl
            ? [
                { idx: 0, label: 'Right col' },
                { idx: 1, label: 'Left col' },
              ]
            : [
                { idx: 0, label: 'Left col' },
                { idx: 1, label: 'Right col' },
              ]
          : [];

    const badgeText =
      resolved.manuscriptId === 'leningrad-codex' || isOT
        ? `Actual Hebrew Folio — Leningrad Codex (${resolved.dateDisplay})`
        : `Actual ${resolved.language} Folio — ${resolved.manuscriptName} (${resolved.dateDisplay})`;

    return (
      <section className="vsf-section" aria-label="Actual Manuscript Folio Viewer">
        <div className="vsf-section-header">
          <div className="vsf-section-title-group">
            <span className="vsf-folio-badge is-hebrew-folio">
              <ScrollText size={13} />
              <span>{badgeText}</span>
            </span>
            <h3 className="vsf-section-title">
              {resolved.manuscriptName} · fol. {resolved.folio} ({book.name}{' '}
              {resolved.verseRangeLabel})
            </h3>
            <p className="vsf-section-subtitle">
              Actual {resolved.language} manuscript page containing {book.name} {chapter}:{verse}
              {isRtl
                ? ` — ${resolved.columns}-column Tiberian Masoretic Hebrew (read right-to-left).`
                : ` — ${resolved.columns}-column Greek manuscript page.`}
            </p>
          </div>

          {ms && traditionMeta && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {onSelectTradition ? (
                <button
                  type="button"
                  className="vsf-tradition-pill"
                  onClick={() => onSelectTradition(ms.tradition)}
                  title={`Explore ${traditionMeta.label}`}
                >
                  <span
                    className="vsf-tradition-swatch"
                    style={{ backgroundColor: getTraditionColor(ms.tradition) }}
                  />
                  <span>{traditionMeta.label}</span>
                  <span>· {ms.dateDisplay}</span>
                </button>
              ) : (
                <span className="vsf-stage-badge">
                  {traditionMeta.label} · {ms.dateDisplay}
                </span>
              )}
            </div>
          )}
        </div>

        {renderWitnessSwitcher()}
        {renderOmissionNotice()}

        <div className="vsf-viewer-grid">
          <div className="vsf-scroll-stage">
            <div className="vsf-scroll-toolbar">
              <button
                type="button"
                className={`vsf-locator-toggle-btn ${showColumnLocator ? 'is-active' : ''}`}
                onClick={() => setShowColumnLocator((prev) => !prev)}
                aria-pressed={showColumnLocator}
              >
                {showColumnLocator ? <Eye size={13} /> : <EyeOff size={13} />}
                <span>{showColumnLocator ? 'Column Locator: On' : 'Column Locator: Off'}</span>
              </button>

              {colOptions.length > 0 && (
                <div className="vsf-col-selector" role="group" aria-label="Select folio column">
                  {colOptions.map((opt) => {
                    const isActive = activeCol.colIndex === opt.idx;
                    const isEstimated = resolved.columnIndex === opt.idx;
                    return (
                      <button
                        key={opt.idx}
                        type="button"
                        className={`vsf-col-pill ${isActive ? 'is-active' : ''}`}
                        onClick={() =>
                          setColumnOverride(opt.idx === resolved.columnIndex ? null : opt.idx)
                        }
                        title={
                          isEstimated
                            ? `Estimated column for ${book.name} ${chapter}:${verse}`
                            : `Pan loupe to ${opt.label}`
                        }
                      >
                        {opt.label}
                        {isEstimated ? ' ★' : ''}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="vsf-scroll-frame">
              <div className="vsf-scroll-canvas">
                <img
                  src={assetUrl(resolved.imagePath)}
                  alt={`${resolved.manuscriptName} fol. ${resolved.folio} — ${book.name} ${resolved.verseRangeLabel}`}
                  className="vsf-scroll-img"
                  onLoad={(e) => handleImageLoad(resolved.imagePath, e)}
                />
                {showColumnLocator && (
                  <div className="vsf-scroll-overlay">
                    <div
                      className="vsf-hebrew-locator-box"
                      style={{
                        left: `${activeCol.box.x}%`,
                        top: `${activeCol.box.y}%`,
                        width: `${activeCol.box.width}%`,
                        height: `${activeCol.box.height}%`,
                      }}
                    >
                      <span className="vsf-hebrew-locator-tag">
                        {columnOverride === null || columnOverride === resolved.columnIndex
                          ? `Est. ${activeCol.label} · ${book.name} ${chapter}:${verse}`
                          : `${activeCol.label} (panning)`}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="vsf-scroll-meta">
              <div className="vsf-scroll-meta-title">
                fol. {resolved.folio} · {book.name} {resolved.verseRangeLabel} ({resolved.columns}
                -column {resolved.language})
              </div>
              <div className="vsf-scroll-meta-desc">
                {resolved.note ? `${resolved.note}. ` : ''}
                {isRtl
                  ? 'Hebrew columns are read right-to-left (Right → Center → Left). Toggle the locator or switch columns above to pan the loupe.'
                  : 'Toggle the column locator or switch columns above to pan the loupe across this folio.'}
              </div>
              <div className="vsf-scroll-meta-footer">
                <span className="vsf-credit-line">{resolved.imageCredit}</span>
                {ms && (
                  <button
                    type="button"
                    className="vsf-inspect-btn"
                    onClick={() => onSelectManuscript(ms.id)}
                  >
                    <span>Inspect Full Manuscript Record</span>
                    <ArrowUpRight size={14} />
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="vsf-loupe-card">
            <div className="vsf-loupe-header">
              <span className="vsf-loupe-title">
                <ZoomIn size={14} />
                <span>
                  Magnified {isHebrewOrAramaic ? 'Hebrew' : 'Greek'} Script Loupe ·{' '}
                  {activeCol.label}
                </span>
              </span>
            </div>

            <div className="vsf-loupe-viewport">
              <img
                src={assetUrl(resolved.imagePath)}
                alt={`Magnified ${resolved.language} column on fol. ${resolved.folio}`}
                className="vsf-loupe-zoom-img"
                style={{
                  width: `${loupe.scale * 100}%`,
                  transform: `translate(-${loupe.cx}%, -${loupe.cy}%)`,
                }}
              />
              <div
                className="vsf-loupe-reticle"
                style={{
                  width: `${loupe.reticleWidthPct}%`,
                  height: `${loupe.reticleHeightPct}%`,
                }}
              />
              <span className="vsf-loupe-zoom-badge">
                {loupe.scale.toFixed(1)}× {isHebrewOrAramaic ? 'Hebrew' : 'Greek'} loupe
              </span>
            </div>

            <div className="vsf-specimen-compare">
              <span className="vsf-loupe-metric-label">
                {book.name} {chapter}:{verse} in {resolved.language} (Compare Directly With Folio)
              </span>

              {criticalTextDisplay ? (
                <div className={`vsf-script-box ${isHebrewOrAramaic ? 'is-hebrew' : 'is-greek'}`}>
                  {renderHighlightedScript(
                    criticalTextDisplay,
                    activeCriticalTarget,
                    isHebrewOrAramaic ? 'hebrew-pointed' : 'greek-accented',
                    activeCriticalRange,
                    [activeAncientTarget],
                  )}
                </div>
              ) : null}

              {ancientScriptDisplay && (
                <div
                  className={`vsf-script-box ${
                    isHebrewOrAramaic ? 'is-ancient-hebrew' : 'is-ancient-greek'
                  }`}
                >
                  {renderHighlightedScript(
                    ancientScriptDisplay,
                    activeAncientTarget,
                    isHebrewOrAramaic ? 'hebrew-ancient' : 'greek-ancient',
                    activeAncientRange,
                    [activeCriticalTarget],
                  )}
                </div>
              )}

              {activeWord && (
                <div className="vsf-loupe-letters-panel">
                  <div className="vsf-loupe-metric-box">
                    <span className="vsf-loupe-metric-label">Consonants (Ancient)</span>
                    <span
                      className={`vsf-loupe-ancient-display ${
                        isHebrewOrAramaic ? 'is-hebrew' : 'is-greek'
                      }`}
                    >
                      {activeWord.ancient}
                    </span>
                  </div>
                  <div className="vsf-loupe-metric-box">
                    <span className="vsf-loupe-metric-label">Pointed &amp; Gloss</span>
                    <span
                      className={`vsf-loupe-modern-display ${
                        isHebrewOrAramaic ? 'is-hebrew' : 'is-greek'
                      }`}
                    >
                      {activeWord.orig}
                    </span>
                    <span className="vsf-loupe-translit">
                      {activeWord.translit} · “{activeWord.gloss}”
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  };

  const renderNoExactPhotoNotice = () => {
    if (pixelsLoading || (isOT && folioLoading && sameLanguageExactHighlights.length === 0)) {
      return (
        <section className="vsf-section" aria-label="Scroll Pixel Index Loading">
          <div className="vsf-empty-notice">
            Loading exact scroll word coordinates for {book.name} {chapter}:{verse}…
          </div>
        </section>
      );
    }

    const verseRefLabel = `${book.name} ${chapter}:${verse}`;
    const omittedNames = omittedInWitnesses
      .map((id) => manuscriptsById.get(id)?.name || id)
      .join(', ');

    return (
      <section
        className="vsf-section vsf-no-photo-section"
        aria-label="Exact Manuscript Match Status"
      >
        {renderOmissionNotice()}
        <p className="vsf-no-exact-photo-note" data-testid="vsf-no-exact-photo-note">
          {omittedInWitnesses.length > 0
            ? `No 4th-century folio photograph exists for ${verseRefLabel} because the earliest uncial codices (${omittedNames}) omit this passage in the firsthand text.`
            : `No exact-page folio photograph is cataloged for ${verseRefLabel}—inspect the contributing sources on the bookshelf below.`}
        </p>
      </section>
    );
  };

  const renderBookshelfSection = () => (
    <section
      className="vsf-section vsf-bookshelf-section"
      aria-label="Contributing Sources Bookshelf"
      data-testid="vsf-sources-bookshelf"
    >
      <div className="vsf-section-header">
        <div className="vsf-section-title-group">
          <span className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <BookOpen size={12} />
            <span>Contributing Sources Bookshelf · {book.name} {chapter}:{verse}</span>
          </span>
          <h3 className="vsf-section-title">
            Sources Contributing to This Verse (Oldest-First)
          </h3>
          <p className="vsf-section-subtitle">
            Arranged chronologically oldest-first from left to right. Click any spine to read its
            history, preservation story, and role in translating {book.name} {chapter}:{verse}.
          </p>
        </div>
        <span className="vsf-stage-badge">{contributingBookshelf.length} Sources</span>
      </div>

      <div className="vsf-bookshelf-stage">
        <div
          className="vsf-bookshelf-spines"
          role="list"
          aria-label="Contributing source books"
        >
          {contributingBookshelf.map((src) => {
            const isExactWitness = exactIntermediaryIdSet.has(src.id);
            const isUltraAncient = isUltraAncientSource(src.id, undefined, src.dateDisplay);
            return (
              <button
                key={src.id}
                type="button"
                role="listitem"
                className={`vsf-book-spine${isExactWitness ? ' is-exact-witness' : ''}${
                  isUltraAncient ? ' is-ultra-ancient' : ''
                }`}
                data-testid={`vsf-bookshelf-spine-${src.id}`}
                data-source-id={src.id}
                style={
                  {
                    '--spine-color': src.spineColor,
                    '--cover-color': src.coverColor,
                    '--accent-color': src.accentColor,
                  } as React.CSSProperties
                }
                onClick={() => setActiveBookshelfSourceId(src.id)}
                aria-label={`Inspect ${src.title} (${src.dateDisplay})`}
                title={`${src.title} · ${src.dateDisplay}${isUltraAncient ? ' · ★ Earliest Antiquity Witness' : ''}`}
              >
                <span className="vsf-spine-band" aria-hidden="true" />
                {isUltraAncient && (
                  <span
                    className="vsf-spine-antiquity-mark"
                    aria-label="Ancient antiquity priority source"
                  >
                    ★
                  </span>
                )}
                <span className="vsf-spine-date">{src.dateDisplay}</span>
                <span className="vsf-spine-title">{src.shortTitle}</span>
                <span className="vsf-spine-band" aria-hidden="true" />
              </button>
            );
          })}
        </div>
        <div className="vsf-bookshelf-ledge" aria-hidden="true" />
      </div>
    </section>
  );

  const renderSourceModal = () => {
    if (!activeBookshelfSource) return null;
    const categoryLabel = INTERMEDIARY_SOURCE_CATEGORY_LABELS[activeBookshelfSource.category];
    const verseBackLabel = `Back to ${book.name} ${chapter}:${verse}`;

    return (
      <div
        className="vsf-source-modal-backdrop"
        data-testid="vsf-source-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="vsf-source-modal-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            setActiveBookshelfSourceId(null);
          }
        }}
      >
        <div className="vsf-source-modal-card">
          <div
            className="vsf-source-modal-accent"
            style={{
              background: `linear-gradient(90deg, ${activeBookshelfSource.spineColor}, ${activeBookshelfSource.accentColor}, ${activeBookshelfSource.coverColor})`,
            }}
            aria-hidden="true"
          />

          <div className="vsf-source-modal-topbar">
            <button
              type="button"
              className="vsf-source-back-btn"
              data-testid="vsf-source-back-btn"
              onClick={() => setActiveBookshelfSourceId(null)}
            >
              <ArrowLeft size={15} aria-hidden="true" />
              <span>{verseBackLabel}</span>
            </button>

            <button
              type="button"
              className="vsf-source-close-btn"
              onClick={() => setActiveBookshelfSourceId(null)}
              aria-label="Close source details"
            >
              <X size={16} />
            </button>
          </div>

          <header className="vsf-source-modal-header">
            <div className="vsf-source-kicker-row">
              <span className="vsf-source-cat-pill">
                <span
                  className="vsf-source-cat-dot"
                  style={{ backgroundColor: activeBookshelfSource.spineColor }}
                  aria-hidden="true"
                />
                <span>{categoryLabel}</span>
              </span>
              <span className="vsf-source-spine-tag">{activeBookshelfSource.spineLabel}</span>
            </div>

            <h3 id="vsf-source-modal-title" className="vsf-source-modal-title">
              {activeBookshelfSource.title}
            </h3>
            <p className="vsf-source-modal-subtitle">{activeBookshelfSource.subtitle}</p>

            <div className="vsf-source-badges">
              <span className="vsf-source-meta-pill is-gold">
                <Calendar size={12} aria-hidden="true" />
                <span>{activeBookshelfSource.dateDisplay}</span>
              </span>
              <span className="vsf-source-meta-pill">
                <Languages size={12} aria-hidden="true" />
                <span>{activeBookshelfSource.language}</span>
              </span>
              <span className="vsf-source-meta-pill">
                <MapPin size={12} aria-hidden="true" />
                <span>{activeBookshelfSource.location}</span>
              </span>
            </div>
          </header>

          <div className="vsf-source-modal-body">
            {activeBookshelfSource.sampleImagePath &&
              (isDeadSeaScrollSource(activeBookshelfSource.id) ||
                activeBookshelfSource.id.toLowerCase() === '4qlxxlev-b') && (
                <figure className="vsf-source-modal-photo">
                  <img
                    src={assetUrl(activeBookshelfSource.sampleImagePath)}
                    alt={`${activeBookshelfSource.title} — authentic Qumran Dead Sea Scroll photograph`}
                    className="vsf-source-modal-photo-img"
                  />
                  <figcaption className="vsf-source-modal-photo-caption">
                    Authentic surviving Qumran manuscript photograph ({activeBookshelfSource.dateDisplay}).
                  </figcaption>
                </figure>
              )}

            <div className="vsf-source-info-card">
              <h4 className="vsf-source-info-heading">
                <BookOpen size={13} aria-hidden="true" />
                <span>Overview</span>
              </h4>
              <p className="vsf-source-info-text">{activeBookshelfSource.summary}</p>
            </div>

            <div className="vsf-source-info-card">
              <h4 className="vsf-source-info-heading">
                <History size={13} aria-hidden="true" />
                <span>History &amp; Preservation</span>
              </h4>
              <p className="vsf-source-info-text">{activeBookshelfSource.history}</p>
            </div>

            <div className="vsf-source-info-card is-insights">
              <h4 className="vsf-source-info-heading">
                <Sparkles size={13} aria-hidden="true" />
                <span>Unique Things We Can Learn</span>
              </h4>
              <ul className="vsf-source-insights-list">
                {activeBookshelfSource.uniqueInsights.map((insight, idx) => (
                  <li key={idx}>{insight}</li>
                ))}
              </ul>
            </div>

            <div className="vsf-source-info-card is-translation">
              <h4 className="vsf-source-info-heading">
                <Layers size={13} aria-hidden="true" />
                <span>How It Helps Translate Your Bible</span>
              </h4>
              <p className="vsf-source-info-text">{activeBookshelfSource.roleInTranslation}</p>
            </div>

            <div className="vsf-source-modal-footer">
              {activeBookshelfSource.archiveUrl ? (
                <a
                  href={activeBookshelfSource.archiveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="vsf-source-archive-link"
                >
                  <span>Archival Reference</span>
                  <ExternalLink size={12} aria-hidden="true" />
                </a>
              ) : (
                <span />
              )}
              <button
                type="button"
                className="vsf-source-back-btn"
                onClick={() => setActiveBookshelfSourceId(null)}
              >
                <ArrowLeft size={14} aria-hidden="true" />
                <span>{verseBackLabel}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="vsf-root">
      {/* Section 1: 4-Stage Intermediate Flow Transformation Strip */}
      <section className="vsf-section" aria-label="Verse Transmission Flow">
        <div className="vsf-section-header">
          <div className="vsf-section-title-group">
            <span className="eyebrow">
              Verse Transmission Flow · {book.name} {chapter}:{verse}
            </span>
            <h3 className="vsf-section-title">
              From Ancient Scroll Script to Readable English
            </h3>
            <p className="vsf-section-subtitle">
              Click any English word in Stage 4 or any {scriptLanguage} word chip in Stage 3 to jump
              directly to its exact ink pixels on the ancient scroll below.
            </p>
          </div>
        </div>

        <div className="vsf-flow-grid">
          {/* Stage 1: Ancient Scroll Script */}
          <div className="vsf-stage-card">
            <div className="vsf-stage-top">
              <span className="vsf-stage-num">
                <span className="vsf-stage-dot">1</span>
                <span>Ancient Scroll Script</span>
              </span>
              <span className="vsf-stage-badge">
                {isHebrewOrAramaic ? 'Unpointed Consonants' : 'Scriptio Continua'}
              </span>
            </div>

            <div className="vsf-stage-body">
              {ancientScriptDisplay ? (
                <div
                  className={`vsf-script-box ${
                    isHebrewOrAramaic ? 'is-ancient-hebrew' : 'is-ancient-greek'
                  }`}
                >
                  {renderHighlightedScript(
                    ancientScriptDisplay,
                    activeAncientTarget,
                    isHebrewOrAramaic ? 'hebrew-ancient' : 'greek-ancient',
                    activeAncientRange,
                    [activeCriticalTarget],
                  )}
                </div>
              ) : (
                <div className="vsf-empty-notice">Original ancient script loading…</div>
              )}

              <p className="vsf-stage-note">
                {isHebrewOrAramaic
                  ? 'Ancient Hebrew scrolls recorded consonants without vowel points or punctuation.'
                  : 'Early Greek scrolls wrote continuous uppercase letters with no spaces between words.'}
              </p>
            </div>
          </div>

          {/* Stage 2: Consolidated Critical Edition */}
          <div className={`vsf-stage-card ${hasAssumption ? 'is-accent-assumption' : ''}`}>
            <div className="vsf-stage-top">
              <span className="vsf-stage-num">
                <span className="vsf-stage-dot">2</span>
                <span>Critical Edition</span>
              </span>
              <button
                type="button"
                className="vsf-stage-badge vsf-stage-badge-btn"
                data-testid="vsf-shortcut-critical-edition"
                onClick={() => setActiveBookshelfSourceId(isOT ? 'bhs' : 'na28')}
                title={`Inspect ${isOT ? 'BHS Critical Edition' : 'NA28 Critical Edition'}`}
              >
                {stage2Badge}
              </button>
            </div>

            <div className="vsf-stage-body">
              {criticalTextDisplay ? (
                <div
                  className={`vsf-script-box ${isHebrewOrAramaic ? 'is-hebrew' : 'is-greek'}`}
                >
                  {renderHighlightedScript(
                    criticalTextDisplay,
                    activeCriticalTarget,
                    isHebrewOrAramaic ? 'hebrew-pointed' : 'greek-accented',
                    activeCriticalRange,
                    [activeAncientTarget],
                  )}
                </div>
              ) : (
                <div className="vsf-empty-notice">Critical text loading…</div>
              )}

              {hasAssumption && assumptionNote ? (
                <div className="vsf-assumption-callout" role="note">
                  <AlertTriangle size={14} />
                  <span>
                    <strong>Editorial Assumption:</strong> {assumptionNote}
                  </span>
                </div>
              ) : (
                <p className="vsf-stage-note">
                  {isHebrewOrAramaic
                    ? 'Masoretic vowel signs and Dead Sea Scroll comparisons clarify pronunciation and phrasing.'
                    : 'Scholars compare early papyri and uncial codices to establish word breaks, accents, and wording.'}
                </p>
              )}
            </div>
          </div>

          {/* Stage 3: Key Word Bridge */}
          <div className="vsf-stage-card">
            <div className="vsf-stage-top">
              <span className="vsf-stage-num">
                <span className="vsf-stage-dot">3</span>
                <span>Key Word Bridge</span>
              </span>
              <span className="vsf-stage-badge">
                {activePixelWitness
                  ? `${allKeyWordItems.length} Scroll Words`
                  : activeHighlight
                    ? 'Scroll-Linked Words'
                    : `${allKeyWordItems.length} Key Words`}
              </span>
            </div>

            <div className="vsf-stage-body">
              {allKeyWordItems.length > 0 ? (
                <>
                  <div className="vsf-keyword-list" role="group" aria-label="Key original words">
                    {visibleKeyWordItems.map(({ item }) => {
                      const isActive = activeWord?.id === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className={`vsf-keyword-chip ${isActive ? 'is-active' : ''}`}
                          onClick={() => handleSelectWordChip(item)}
                          aria-pressed={isActive}
                        >
                          {item.regionNumber !== undefined && (
                            <span className="vsf-chip-num">{item.regionNumber}</span>
                          )}
                          <span
                            className={`vsf-chip-orig ${
                              isHebrewOrAramaic ? 'is-hebrew' : 'is-greek'
                            }`}
                          >
                            {item.orig}
                          </span>
                          <span className="vsf-chip-gloss">{item.gloss}</span>
                        </button>
                      );
                    })}
                  </div>

                  {allKeyWordItems.length > 12 && (
                    <button
                      type="button"
                      className="vsf-loupe-nav-btn"
                      style={{ alignSelf: 'flex-start' }}
                      onClick={() => setShowAllWords((prev) => !prev)}
                    >
                      {showAllWords
                        ? 'Show fewer words'
                        : `Show all ${allKeyWordItems.length} words`}
                    </button>
                  )}

                  {(lexiconEntry || (lexiconLoading && canonicalActiveStrongs) || activeWord) && (
                    <div className="vsf-lexicon-card" data-testid="vsf-lexicon-card">
                      <div className="vsf-lexicon-eyebrow">
                        <span className="vsf-lexicon-label">
                          <BookOpen size={12} />
                          <span>{lexiconEntry?.language || scriptLanguage} Word Definition</span>
                        </span>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <button
                            type="button"
                            className="vsf-source-shortcut-badge"
                            data-testid="vsf-shortcut-lexicon"
                            onClick={() =>
                              setActiveBookshelfSourceId(
                                lexiconIsHebrew ? 'hebrew-lexicon' : 'greek-lexicon',
                              )
                            }
                            title={`Inspect ${lexiconIsHebrew ? 'Hebrew' : 'Greek'} Lexicon`}
                          >
                            {lexiconIsHebrew ? 'Hebrew Lexicon' : 'Greek Lexicon'}
                          </button>
                          {(lexiconEntry?.strongs || canonicalActiveStrongs) && (
                            <span className="vsf-lexicon-strongs">
                              {lexiconEntry?.strongs || canonicalActiveStrongs}
                            </span>
                          )}
                        </div>
                      </div>

                      {lexiconEntry ? (
                        <>
                          <div className="vsf-lexicon-head">
                            <div className="vsf-lexicon-lemma-row">
                              <span
                                className={`vsf-lexicon-lemma ${
                                  lexiconIsHebrew ? 'is-hebrew' : 'is-greek'
                                }`}
                              >
                                {lexiconEntry.lemma}
                              </span>
                              {lexiconEntry.translit && (
                                <span className="vsf-lexicon-translit">
                                  {lexiconEntry.translit}
                                  {lexiconEntry.pronunciation ? ` /${lexiconEntry.pronunciation}/` : ''}
                                </span>
                              )}
                            </div>
                            {lexiconEntry.partOfSpeech && (
                              <span className="vsf-lexicon-pos">{lexiconEntry.partOfSpeech}</span>
                            )}
                          </div>

                          <p className="vsf-lexicon-short">{lexiconEntry.shortDef}</p>

                          {visibleFullDef && (
                            <>
                              <p className="vsf-lexicon-full">{visibleFullDef}</p>
                              {shouldTruncateFullDef && (
                                <button
                                  type="button"
                                  className="vsf-lexicon-toggle"
                                  onClick={() => setExpandedLexiconDef((prev) => !prev)}
                                >
                                  {expandedLexiconDef ? 'Show shorter summary' : 'Read full definition'}
                                </button>
                              )}
                            </>
                          )}

                          {lexiconEntry.derivation && (
                            <div className="vsf-lexicon-root">
                              <strong>Root / Derivation:</strong> {lexiconEntry.derivation}
                            </div>
                          )}
                        </>
                      ) : lexiconLoading ? (
                        <p className="vsf-lexicon-full">
                          Loading definition for {canonicalActiveStrongs}…
                        </p>
                      ) : activeWord ? (
                        <>
                          <div className="vsf-lexicon-head">
                            <div className="vsf-lexicon-lemma-row">
                              <span
                                className={`vsf-lexicon-lemma ${
                                  isHebrewOrAramaic ? 'is-hebrew' : 'is-greek'
                                }`}
                              >
                                {activeWord.orig}
                              </span>
                              <span className="vsf-lexicon-translit">
                                {activeWord.translit}
                                {activeWord.lineLabel ? ` · ${activeWord.lineLabel}` : ''}
                              </span>
                            </div>
                          </div>
                          <p className="vsf-lexicon-short">Gloss: “{activeWord.gloss}”</p>
                        </>
                      ) : null}
                    </div>
                  )}
                </>
              ) : (
                <div className="vsf-empty-notice">
                  Key lexical word data is unavailable for this verse.
                </div>
              )}
            </div>
          </div>

          {/* Stage 4: Clickable Readable English Translation */}
          <div className="vsf-stage-card">
            <div className="vsf-stage-top">
              <span className="vsf-stage-num">
                <span className="vsf-stage-dot">4</span>
                <span>English Text</span>
              </span>

              {canShowEsvToggle ? (
                <div className="vsf-translation-toggle" role="tablist" aria-label="Translation Reading">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={stage4Mode === 'selected'}
                    className={`vsf-translation-tab ${stage4Mode === 'selected' ? 'is-active' : ''}`}
                    onClick={() => setStage4Mode('selected')}
                  >
                    {translationLabel}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={stage4Mode === 'esv'}
                    className={`vsf-translation-tab ${stage4Mode === 'esv' ? 'is-active' : ''}`}
                    onClick={() => setStage4Mode('esv')}
                  >
                    ESV Note
                  </button>
                </div>
              ) : (
                <span className="vsf-stage-badge">{activeEnglishLabel}</span>
              )}
            </div>

            <div className="vsf-stage-body">
              {displayedEnglishText ? (
                <blockquote className="vsf-english-interactive" aria-label="Clickable English verse text">
                  {englishTokens.map((tok, i) => {
                    if (!tok.isWord) {
                      return <React.Fragment key={`sep-${i}`}>{tok.text}</React.Fragment>;
                    }
                    const isDirectClicked =
                      wordSelection.source === 'english' &&
                      wordSelection.tokenIdx === tok.tokenIdx;
                    const isRelated = relatedEnglishTokenIndices.has(tok.tokenIdx);
                    const cls = isDirectClicked
                      ? 'is-active'
                      : wordSelection.source === 'english'
                        ? isRelated
                          ? 'is-related'
                          : ''
                        : isRelated
                          ? 'is-active'
                          : '';
                    return (
                      <button
                        key={`eng-${tok.tokenIdx}-${tok.clean}`}
                        type="button"
                        className={`vsf-english-word-btn ${cls}`}
                        onClick={() => handleClickEnglishWord(tok)}
                        title={`Highlight “${tok.text}” on the ancient scroll`}
                      >
                        {tok.text}
                      </button>
                    );
                  })}
                </blockquote>
              ) : (
                <div className="vsf-empty-notice">
                  English verse text unavailable for {book.name} {chapter}:{verse}.
                </div>
              )}

              {stage4Mode === 'esv' && curatedProvenance ? (
                <>
                  {curatedProvenance.esvFootnotes.length > 0 && (
                    <ul className="vsf-footnotes-list">
                      {curatedProvenance.esvFootnotes.map((fn, i) => (
                        <li key={i}>{fn}</li>
                      ))}
                    </ul>
                  )}
                  <p className="vsf-stage-note">{curatedProvenance.esvResult.renderingNote}</p>
                </>
              ) : (
                <p className="vsf-stage-note">
                  {wordSelection.source === 'english'
                    ? `Selected “${wordSelection.englishWord}” → highlighting ${
                        activePixelWord
                          ? `${activePixelWord.orig} (${activePixelWord.fullAncient || activePixelWord.ancient})`
                          : activeWord
                            ? `${activeWord.orig} (${activeWord.ancient})`
                            : 'closest verse passage'
                      } on the scroll below.`
                    : activeWord
                      ? `Click any word above to pinpoint its exact scroll pixels (currently highlighting “${activeWord.gloss}”).`
                      : `Click any English word above to highlight its exact ancient scroll letters.`}
                </p>
              )}

              {isEsvFallback && (
                <div
                  className="esv-connect-banner esv-connect-banner-compact"
                  role="note"
                  data-testid="esv-connect-banner"
                >
                  <div className="esv-connect-banner-text">
                    <KeyRound size={13} className="esv-banner-icon" aria-hidden="true" />
                    <span>
                      {esvError
                        ? `ESV primary · ${esvError} (showing BSB)`
                        : 'ESV primary · Connect your free Crossway API key for live ESV text (showing BSB)'}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="esv-connect-btn"
                    onClick={openEsvModal}
                    data-testid="esv-connect-btn"
                  >
                    <span>{esvError ? 'Manage ESV Key' : 'Connect ESV Key'}</span>
                  </button>
                </div>
              )}

              {isEsvLive && (
                <div
                  className="esv-attribution-bar esv-attribution-bar-compact"
                  role="note"
                  data-testid="esv-attribution-notice"
                >
                  <div className="esv-attribution-text">
                    <span className="esv-live-badge">ESV LIVE</span>
                    <span>
                      {ESV_COPYRIGHT_NOTICE}{' '}
                      <a
                        href={ESV_ORG_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="esv-org-link"
                      >
                        <span>esv.org</span>
                        <ExternalLink size={11} aria-hidden="true" />
                      </a>
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Earliest Surviving Attestation Priority Banner (Exact-Match-Only Compliant) */}
      {renderEarliestSurvivingBanner()}

      {/* Section 2: Exact-Match Scroll Viewer & Stroke Loupe (No Generic Specimen Photos) */}
      {(() => {
        if (activePixelWitness) {
          return renderExactPixelScrollSection(activePixelWitness);
        }

        if (witnessMode === 'secondary-lxx' && secondaryGreekLxxWitness) {
          if (activeHighlight && activeRegion) {
            return renderExactFolioSection();
          }
        }

        if (witnessMode === 'primary' && activeHighlight && activeRegion) {
          return renderExactFolioSection();
        }

        if (
          resolvedPrimaryFolio &&
          (witnessMode === 'resolved-folio' ||
            (witnessMode === 'primary' && sameLanguageExactHighlights.length === 0))
        ) {
          return renderResolvedFolioSection(resolvedPrimaryFolio);
        }

        return renderNoExactPhotoNotice();
      })()}

      {/* Contributing Sources Bookshelf */}
      {renderBookshelfSection()}

      {/* Section 3 (Bottom): Verbatim Historical English Bible Translation Propagation */}
      <section
        className="vsf-section"
        aria-label="English Bible Translation Propagation"
        data-testid="vsf-historical-propagation"
      >
        <div className="vsf-section-header">
          <div className="vsf-section-title-group">
            <span className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <History size={12} />
              <span>English Bible Translation Propagation · 1526 → Today</span>
            </span>
            <h3 className="vsf-section-title">
              How {book.name} {chapter}:{verse} Propagated Across Earlier English Translations
            </h3>
            <p className="vsf-section-subtitle">
              Verbatim text of {book.name} {chapter}:{verse} across 500 years of English Bible
              editions, highlighting the active word across spelling &amp; manuscript shifts.
            </p>
          </div>
          <span className="vsf-stage-badge">
            {historicalExamples.length > 0
              ? `${historicalExamples.length + (displayedEnglishText ? 1 : 0)} Editions`
              : '1526 → Today'}
          </span>
        </div>

        <div className="vsf-hist-chain" aria-label="Chronological English Translation Chain">
          {historicalExamples.map((ex, idx) => (
            <React.Fragment key={ex.id}>
              {idx > 0 && <span className="vsf-hist-arrow" aria-hidden="true">→</span>}
              <span className="vsf-hist-pill">
                <span className="vsf-hist-pill-year">{ex.year}</span>
                <span>{ex.shortName}</span>
              </span>
            </React.Fragment>
          ))}
          {curatedProvenance?.esvText && (
            <>
              {historicalExamples.length > 0 && (
                <span className="vsf-hist-arrow" aria-hidden="true">→</span>
              )}
              <span className="vsf-hist-pill">
                <span className="vsf-hist-pill-year">2001</span>
                <span>ESV</span>
              </span>
            </>
          )}
          {displayedEnglishText && (
            <>
              {(historicalExamples.length > 0 || curatedProvenance?.esvText) && (
                <span className="vsf-hist-arrow" aria-hidden="true">→</span>
              )}
              <span className="vsf-hist-pill is-modern">
                <span className="vsf-hist-pill-year">
                  {activeEnglishLabel.toUpperCase().includes('WEB') ? '2000' : '2023'}
                </span>
                <span>{activeEnglishLabel}</span>
              </span>
            </>
          )}
        </div>

        {historicalLoading && historicalExamples.length === 0 ? (
          <div className="vsf-empty-notice">
            Loading earlier English translations for {book.name} {chapter}:{verse}…
          </div>
        ) : (
          <div className="vsf-hist-grid">
            {historicalExamples.map((ex) => {
              const curatedEffort = curatedProvenance?.translationEfforts.find(
                (eff) =>
                  eff.year === ex.year ||
                  eff.version.toLowerCase().includes(ex.id.toLowerCase()),
              );
              return (
                <article
                  key={ex.id}
                  className="vsf-hist-card"
                  data-testid={`vsf-hist-card-${ex.id}`}
                >
                  <div className="vsf-hist-card-head">
                    <div className="vsf-hist-title-group">
                      <span className="vsf-hist-year">{ex.year}</span>
                      <span className="vsf-hist-name">{ex.name}</span>
                    </div>
                    <span className="vsf-hist-license">{ex.license}</span>
                  </div>
                  <blockquote className="vsf-hist-quote">
                    &ldquo;{renderHighlightedHistoricalVerse(ex.text, historicalHighlightTerms)}&rdquo;
                  </blockquote>
                  <p className="vsf-hist-note">
                    {curatedEffort?.textualChoiceNote || ex.eraNote}
                  </p>
                </article>
              );
            })}

            {curatedProvenance?.esvText && (
              <article className="vsf-hist-card" data-testid="vsf-hist-card-esv">
                <div className="vsf-hist-card-head">
                  <div className="vsf-hist-title-group">
                    <span className="vsf-hist-year">2001</span>
                    <span className="vsf-hist-name">English Standard Version (ESV)</span>
                  </div>
                  <span className="vsf-hist-license">Curated Note</span>
                </div>
                <blockquote className="vsf-hist-quote">
                  &ldquo;
                  {renderHighlightedHistoricalVerse(
                    curatedProvenance.esvText,
                    historicalHighlightTerms,
                  )}
                  &rdquo;
                </blockquote>
                <p className="vsf-hist-note">{curatedProvenance.esvResult.renderingNote}</p>
              </article>
            )}

            {displayedEnglishText && (
              <article className="vsf-hist-card is-modern" data-testid="vsf-hist-card-modern">
                <div className="vsf-hist-card-head">
                  <div className="vsf-hist-title-group">
                    <span className="vsf-hist-year">
                      {activeEnglishLabel.toUpperCase().includes('WEB') ? '2000' : '2023'}
                    </span>
                    <span className="vsf-hist-name">{activeEnglishLabel} (Active)</span>
                  </div>
                  <span className="vsf-hist-license">Modern Critical</span>
                </div>
                <blockquote className="vsf-hist-quote">
                  &ldquo;
                  {renderHighlightedHistoricalVerse(
                    displayedEnglishText,
                    historicalHighlightTerms,
                  )}
                  &rdquo;
                </blockquote>
                <p className="vsf-hist-note">
                  {isOT
                    ? 'Modern critical Hebrew edition integrating Dead Sea Scrolls & Leningrad Codex B19A.'
                    : 'Modern critical Greek edition anchored on early Egyptian papyri & 4th-century uncial codices.'}
                </p>
              </article>
            )}
          </div>
        )}
      </section>

      {renderSourceModal()}

      {enlargedQumranManuscript && enlargedQumranManuscript.imagePath && (() => {
        const qms = enlargedQumranManuscript;
        const qmsImg = qms.imagePath;
        if (!qmsImg) return null;
        const shortSig = qms.siglum.split('(')[0].trim() || qms.name;
        const cave = extractQumranCaveBadge(qms.discoveryLocation);
        const cov = qms.coverage.find((c) => c.bookId.toLowerCase() === book.id.toLowerCase());
        const covLabel = cov?.verseRanges?.length
          ? cov.verseRanges.join('; ')
          : `${book.name} ${chapter}:${verse}`;
        return (
          <div
            className="vsf-qumran-lightbox-backdrop"
            data-testid="vsf-qumran-lightbox"
            role="dialog"
            aria-modal="true"
            aria-labelledby="vsf-qumran-lightbox-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setEnlargedQumranManuscript(null);
              }
            }}
          >
            <div className="vsf-qumran-lightbox-panel">
              <div className="vsf-qumran-lightbox-header">
                <div className="vsf-qumran-lightbox-title-group">
                  <div className="vsf-earliest-banner-top">
                    <span className="vsf-priority-badge is-dss">
                      ★ QUMRAN · DEAD SEA SCROLL
                    </span>
                    <span className="vsf-qumran-siglum-chip">{shortSig}</span>
                    {cave && (
                      <span className="vsf-qumran-cave-chip">
                        <MapPin size={11} aria-hidden="true" />
                        <span>{cave}</span>
                      </span>
                    )}
                    <span className="vsf-earliest-date-chip">{qms.dateDisplay}</span>
                  </div>
                  <h3 id="vsf-qumran-lightbox-title" className="vsf-qumran-lightbox-title">
                    {qms.name} ({qms.siglum})
                  </h3>
                </div>
                <button
                  type="button"
                  className="vsf-source-close-btn"
                  data-testid="vsf-qumran-lightbox-close"
                  onClick={() => setEnlargedQumranManuscript(null)}
                  aria-label="Close enlarged Qumran scroll photograph"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="vsf-qumran-lightbox-stage">
                <img
                  src={assetUrl(qmsImg)}
                  alt={`${qms.name} (${qms.siglum}) — authentic Qumran scroll photograph`}
                  className="vsf-qumran-lightbox-img"
                />
              </div>

              <div className="vsf-qumran-lightbox-footer">
                <div className="vsf-qumran-lightbox-meta">
                  <p className="vsf-qumran-lightbox-provenance">
                    <strong>Surviving Qumran Scroll Photograph:</strong> Attests{' '}
                    <strong>
                      {book.name} {chapter}:{verse}
                    </strong>{' '}
                    (preserves {covLabel}). {qms.repository}.
                  </p>
                  {qms.imageCredit && (
                    <span className="vsf-qumran-photo-credit">{qms.imageCredit}</span>
                  )}
                </div>
                <div className="vsf-qumran-lightbox-actions">
                  <button
                    type="button"
                    className="vsf-qumran-secondary-btn"
                    onClick={() => {
                      const targetId = qms.id;
                      setEnlargedQumranManuscript(null);
                      onSelectManuscript(targetId);
                    }}
                  >
                    <span>Inspect Full Manuscript Record</span>
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
