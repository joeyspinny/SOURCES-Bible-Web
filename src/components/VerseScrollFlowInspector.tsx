import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { assetUrl } from '../utils/assetUrl';
import { useLanguage, type Lang } from '../i18n';
import { localizeBookName, localizeTradition } from '../i18n/bibleBooks';
import {
  useLocalizedInsights,
  useLocalizedIntermediarySources,
} from '../i18n/localizedData';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  EyeOff,
  History,
  Languages,
  Layers,
  Loader2,
  MapPin,
  Maximize2,
  RotateCcw,
  ScrollText,
  Search,
  Send,
  Sparkles,
  Users,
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
import { getBuiltinTranslationMeta, isSpanishTranslation } from '../data/translationCatalog';
import {
  useFolioIndex,
  resolveHebrewFolioForVerse,
  resolveGreekFolioForVerse,
  type ResolvedVerseFolio,
} from '../hooks/useFolioIndex';
import type { SupportedCodexId } from '../hooks/useCodexFolioData';
import {
  useVersePixels,
  findBestMatchingWordIndices,
  findBestMatchingWordIndicesWithScore,
  getWordEntryBoxes,
  getSplitSiblingIndices,
  getWordOccurrenceIndex,
  normalizeStrongsCode,
  type PixelBox,
  type PixelWitnessEntry,
  type PixelWordEntry,
  type PixelWordQuery,
} from '../hooks/usePixelLookup';
import {
  analyzeHebrewWord,
  normalizeHebrewConsonants,
} from '../utils/hebrewMorphology';
import {
  useLexiconEntry,
  normalizeStrongs,
  loadSpanishGlossesForStrongs,
  type SpanishLexiconGloss,
} from '../hooks/useLexicon';
import {
  fetchJitSpanishAlignment,
  getCachedJitSpanishAlignment,
  matchSpanishWordByStrongs,
  tokenizeUnicodeText,
  SPANISH_STOP_WORDS,
} from '../utils/spanishWordAlign';
import { useHistoricalVerseExamples } from '../hooks/useHistoricalTranslations';
import { TRADITION_META } from '../constants/traditions';
import { getBookBindingPalette } from '../constants/bookBindings';
import {
  getExactFolioHighlightsForVerse,
  type ExactFolioHighlight,
  type ScrollHighlightBox,
  type ScrollWordRegion,
} from '../data/scrollHighlights';
import {
  getContributingBookshelfForVerse,
  getIntermediarySourceById,
  type IntermediarySourceBook,
} from '../data/intermediarySources';
import { getTextualCriticismInsight } from '../data/textualCriticismInsights';
import { getCuratedWitnessCountForVerse } from '../data/witnessCounts';
import { getWordInsights } from '../data/wordInsights';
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
import { buildDeepLinkUrl, type VerseInspectorTab } from '../utils/deepLink';
import type { VerseShareCardPayload } from '../utils/shareCardGenerator';
import {
  getLocalBboxOverrideKey,
  loadLocalBboxOverrides,
  type BboxRectPct,
} from '../utils/bboxFixClient';
import {
  clampValidationBoxPct,
  fetchVerseWordValidations,
  formatManuscriptWordScript,
  getEffectiveContributorName,
  getOrCreateVoterUid,
  loadLocalUserVotes,
  resolveWordBoxValidation,
  saveLocalUserVote,
  submitWordValidationVote,
  type LocalUserWordVote,
  type UserVoteVerdict,
  type WordValidationRecord,
} from '../utils/wordValidationApi';
import { getAuthEngagementSnapshot, trackEngagementEvent } from '../utils/authEngagementApi';
import type { CrossRefOrigin } from './CloudOfWitnessesPanel';
import type { ParsedScriptureRef } from '../utils/commentaryRefs';
import type { SpixDatasetDescriptor } from '../types/spix';
import { SPIX_DATASETS, findSpixDatasetForPassage } from '../utils/spixStore';
import { ScripturePixelsWorkbench } from './ScripturePixelsWorkbench';
import '../styles/verseScrollFlow.css';

const CloudOfWitnessesPanel = React.lazy(() =>
  import('./CloudOfWitnessesPanel').then((m) => ({ default: m.CloudOfWitnessesPanel })),
);

export interface CodexFolioPivotPayload {
  codexId: SupportedCodexId;
  initialFolio: string;
  initialVerse: {
    bookId: string;
    chapter: number;
    verse: number;
    wordIndex?: number;
  };
  originLabel: string;
}

export const CODEX_FOLIO_PIVOT_EVENT = 'sources-open-codex-folio';

function isSupportedCodexId(id?: string | null): id is SupportedCodexId {
  return (
    id === 'codex-vaticanus' ||
    id === 'leningrad-codex' ||
    id === 'codex-sinaiticus'
  );
}

function extractCodexFolio(
  manuscriptId?: string | null,
  rawFolioOrLabel?: string | null,
): { codexId: SupportedCodexId; folio: string } | null {
  const rawId = (manuscriptId || '').trim().toLowerCase();
  if (!isSupportedCodexId(rawId)) return null;
  const raw = (rawFolioOrLabel || '').trim();
  if (!raw || raw === '—' || raw === '-') return null;

  if (rawId === 'codex-vaticanus') {
    const exact = raw.match(/^p\.?\s*(\d{1,4})$/i);
    if (exact) return { codexId: rawId, folio: `p.${exact[1]}` };
    const inLabel = raw.match(/\bp\.?\s*(\d{1,4})\b/i);
    return inLabel ? { codexId: rawId, folio: `p.${inLabel[1]}` } : null;
  }

  const exact = raw.match(/^(?:fol\.?\s*|f\.?\s*)?0*(\d{1,3}[rv])$/i);
  if (exact) return { codexId: rawId, folio: exact[1].toLowerCase() };
  const inLabel = raw.match(/\b0*(\d{1,3}[rv])\b/i);
  return inLabel ? { codexId: rawId, folio: inLabel[1].toLowerCase() } : null;
}

function normalizeWitnessAlias(raw: string): string {
  const lower = raw.trim().toLowerCase();
  if (
    lower === '1qisa' ||
    lower === '1qisaa' ||
    lower === '1qisa-a' ||
    lower === 'dss-isaiah' ||
    lower === 'great-isaiah-scroll'
  ) {
    return '1qisa-a';
  }
  if (lower === 'vaticanus') return 'codex-vaticanus';
  if (lower === 'sinaiticus') return 'codex-sinaiticus';
  if (lower === 'leningrad') return 'leningrad-codex';
  return lower;
}

function matchesWitnessId(
  candidateId: string | undefined | null,
  targetRaw: string | undefined | null,
): boolean {
  if (!candidateId || !targetRaw) return false;
  const c = candidateId.trim().toLowerCase();
  const t = targetRaw.trim().toLowerCase();
  if (c === t) return true;
  return normalizeWitnessAlias(c) === normalizeWitnessAlias(t);
}

export interface VerseInspectSnapshot {
  wordParam: string | null;
  witnessId: string | null;
  sharePayload: VerseShareCardPayload;
}

export interface VerseScrollFlowInspectorProps {
  book: BookAnalysis;
  chapter: number;
  verse: number;
  englishText: string | null;
  translationLabel: string;
  translationId?: string;
  activeTab?: VerseInspectorTab;
  onChangeTab?: (tab: VerseInspectorTab) => void;
  originalVerse: OriginalVerseData | null;
  curatedProvenance: VerseProvenance | null;
  manuscripts: Manuscript[];
  manuscriptsById: Map<string, Manuscript>;
  initialWordParam?: string | null;
  initialWordIndex?: number | null;
  initialWordQuery?: PixelWordQuery | null;
  wordTargetNonce?: number;
  isResolvingWordTarget?: boolean;
  initialWitnessId?: string | null;
  initialManuscript?: string | null;
  autoHighlightReview?: boolean;
  targetCommentatorId?: string | null;
  crossRefOrigin?: CrossRefOrigin | null;
  crossRefDepth?: number;
  spixDatasets?: SpixDatasetDescriptor[];
  onOpenSpixDrawer?: (datasetId: string, chapter?: number, verse?: number) => void;
  onOpenCodexFolio?: (payload: CodexFolioPivotPayload) => void;
  onInspectStateChange?: (snapshot: VerseInspectSnapshot) => void;
  onSelectManuscript: (manuscriptId: string) => void;
  onSelectTradition?: (tradition: ManuscriptTradition) => void;
  onXRayStrongs?: (strongsCode: string, wordLabel?: string) => void;
  onNavigateToCrossRef?: (ref: ParsedScriptureRef, fromCommentatorId: string) => void;
  onReturnFromCrossRef?: () => void;
  onBeforeFirstFix?: (proceed: () => void) => void;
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
  | {
      source: 'chip';
      keyWordId: string;
      witnessManuscriptId?: string;
      pixelIndices?: number[];
      query: PixelWordQuery;
    }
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
  lang: Lang = 'en',
): IntermediarySourceBook {
  const isDss = isDeadSeaScrollSource(ms.id, ms.tradition);
  const isPreDss = ms.tradition === 'pre_dss_hebrew';
  const isPapyrus = ms.tradition === 'nt_papyri';
  const isLxx = ms.tradition === 'septuagint';
  const shortSiglum = ms.siglum.split('(')[0].trim() || ms.name;
  const traditionLabel =
    lang === 'es'
      ? localizeTradition(ms.tradition, 'es')
      : (TRADITION_META[ms.tradition]?.label ?? ms.tradition);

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
  const isFolioHeader = (gloss: string): boolean => {
    const lower = gloss.trim().toLowerCase();
    return (
      lower.startsWith('gospel according to') ||
      lower.startsWith('title line') ||
      lower.startsWith('book title') ||
      lower.startsWith('heading')
    );
  };

  // First pass: meaningful verse word (not a stop word and not a folio title line)
  const idx = words.findIndex((w) => {
    if (isFolioHeader(w.gloss)) return false;
    const clean = w.gloss
      .replace(/\[[^\]]*\]/g, ' ')
      .replace(/\([^)]*\)/g, ' ')
      .replace(/[^a-zA-Z\s]/g, '')
      .trim()
      .toLowerCase();
    const firstToken = clean.split(/\s+/)[0] ?? '';
    return w.ancient.length >= 3 && firstToken.length >= 3 && !ENGLISH_STOP_WORDS.has(firstToken);
  });
  if (idx >= 0) return idx;

  // Second pass: first non-header verse word (e.g. "In [the] beginning")
  const nonHeaderIdx = words.findIndex((w) => !isFolioHeader(w.gloss) && w.ancient.length >= 2);
  return nonHeaderIdx >= 0 ? nonHeaderIdx : 0;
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
  return tokenizeUnicodeText(text);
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
  translationId = 'esv',
  activeTab,
  onChangeTab,
  originalVerse,
  curatedProvenance,
  manuscripts,
  manuscriptsById,
  initialWordParam,
  initialWordIndex = null,
  initialWordQuery,
  wordTargetNonce = 0,
  isResolvingWordTarget = false,
  initialWitnessId,
  initialManuscript = null,
  autoHighlightReview = false,
  targetCommentatorId = null,
  crossRefOrigin = null,
  crossRefDepth = 0,
  spixDatasets,
  onOpenSpixDrawer,
  onOpenCodexFolio,
  onInspectStateChange,
  onSelectManuscript,
  onSelectTradition,
  onXRayStrongs,
  onNavigateToCrossRef,
  onReturnFromCrossRef,
  onBeforeFirstFix,
}) => {
  const effectiveInitialWitnessId = initialWitnessId ?? initialManuscript ?? null;
  const effectiveInitialWordParam =
    initialWordParam ??
    (initialWordIndex !== null && initialWordIndex !== undefined ? String(initialWordIndex) : null);
  const { t, lang } = useLanguage();
  const insightsEs = useLocalizedInsights();
  const {
    categoryLabels: localizedIntermediaryCategoryLabels,
    sources: localizedIntermediarySources,
  } = useLocalizedIntermediarySources();
  const intermediarySourcesById = useMemo(
    () => new Map(localizedIntermediarySources.map((s) => [s.id, s])),
    [localizedIntermediarySources],
  );
  const displayBookName = localizeBookName(book.id, lang);
  const isSpanishVerse = isSpanishTranslation(translationId);
  const activeSpixDatasets = spixDatasets && spixDatasets.length > 0 ? spixDatasets : SPIX_DATASETS;
  const spixDataset = useMemo(
    () => findSpixDatasetForPassage(book.id, chapter, verse, activeSpixDatasets),
    [book.id, chapter, verse, activeSpixDatasets],
  );
  const [internalTab, setInternalTab] = useState<VerseInspectorTab>('scroll');
  const rawTab: VerseInspectorTab = activeTab ?? internalTab;
  const currentTab: VerseInspectorTab =
    rawTab === 'spix' && !spixDataset ? 'scroll' : rawTab;
  const setInspectorTab = (next: VerseInspectorTab) => {
    setInternalTab(next);
    onChangeTab?.(next);
  };
  const curatedWitnessCount = useMemo(
    () => getCuratedWitnessCountForVerse(book.id, chapter, verse),
    [book.id, chapter, verse],
  );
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

  const allExactHighlights: ExactFolioHighlight[] = useMemo(() => {
    const raw = getExactFolioHighlightsForVerse(book.id, chapter, verse);
    if (lang !== 'es' || !insightsEs) return raw;
    return raw.map((h) => {
      const esKey = `${h.manuscriptId}::${h.verseKeys[0]}`;
      const esH = insightsEs.scrollHighlights.exactFolios[esKey];
      if (!esH) return h;
      return {
        ...h,
        imageCredit: esH.imageCredit || h.imageCredit,
        folioLabel: esH.folioLabel || h.folioLabel,
        scriptDescription: esH.scriptDescription || h.scriptDescription,
        regions: h.regions.map((r) => {
          const esR = esH.regions?.[r.id];
          if (!esR) return r;
          return {
            ...r,
            label: esR.label || r.label,
            englishGloss: esR.englishGloss || r.englishGloss,
            letterGuide: esR.letterGuide ?? r.letterGuide,
          };
        }),
      };
    });
  }, [book.id, chapter, verse, lang, insightsEs]);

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
          : `${displayBookName} ${chapter}:${verse}`;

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
  }, [ultraEarlyAttesting, hasExactPixelDss, oldestExactPhotoInfo, isOT, book.id, displayBookName, chapter, verse]);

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
  const [textualNotesOpen, setTextualNotesOpen] = useState(false);
  const [imgAspectMap, setImgAspectMap] = useState<Record<string, number>>({});
  const [showColumnLocator, setShowColumnLocator] = useState(true);
  const [columnOverride, setColumnOverride] = useState<number | null>(null);
  const [expandedLexiconDef, setExpandedLexiconDef] = useState(false);
  const [activeBookshelfSourceId, setActiveBookshelfSourceId] = useState<string | null>(null);
  const [enlargedQumranManuscript, setEnlargedQumranManuscript] = useState<Manuscript | null>(null);

  // Interactive Bounding-Box Fixer + 4-State Word Validation state
  const [isEditingBox, setIsEditingBox] = useState(false);
  const [selectedSplitTarget, setSelectedSplitTarget] = useState<{
    wordIdx: number;
    segIdx: number;
  } | null>(null);
  const [draftBoxPct, setDraftBoxPct] = useState<BboxRectPct | null>(null);
  const [editStartBoxPct, setEditStartBoxPct] = useState<BboxRectPct | null>(null);
  const [localBoxOverrides] = useState<
    Record<string, { pct: BboxRectPct; px: { x: number; y: number; w: number; h: number } }>
  >(() => loadLocalBboxOverrides());
  const [voterUid] = useState<string>(() => getOrCreateVoterUid());
  const [validationByKey, setValidationByKey] = useState<Record<string, WordValidationRecord>>({});
  const [localUserVotes, setLocalUserVotes] = useState<Record<string, LocalUserWordVote>>(() =>
    loadLocalUserVotes(),
  );
  const [submittingVoteKey, setSubmittingVoteKey] = useState<string | null>(null);
  const [fixSubmitting, setFixSubmitting] = useState(false);
  const [fixSubmitError, setFixSubmitError] = useState<string | null>(null);
  const [fixJustSubmittedNote, setFixJustSubmittedNote] = useState<string | null>(null);
  const zoomStageRef = useRef<HTMLDivElement | null>(null);
  const folioViewportRef = useRef<HTMLDivElement | null>(null);
  const [folioZoom, setFolioZoom] = useState(1);
  const [folioPan, setFolioPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isFolioPanning, setIsFolioPanning] = useState(false);
  const folioZoomRef = useRef(1);
  const folioPanRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStateRef = useRef<{
    initialDist: number;
    initialZoom: number;
    initialPan: { x: number; y: number };
    initialMid: { x: number; y: number };
  } | null>(null);
  const panStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    initialPan: { x: number; y: number };
    didDrag: boolean;
  } | null>(null);
  const suppressNextClickRef = useRef(false);
  const suppressClickTimerRef = useRef<number | null>(null);
  const activeBboxDragRef = useRef<{ cancel: (restoreSnapshot: boolean) => void } | null>(null);
  const bboxPreDragSnapshotRef = useRef<BboxRectPct | null>(null);
  const appliedDeepLinkKeyRef = useRef<string>('');
  const appliedWitnessKeyRef = useRef<string>('');
  const prevWitnessSelectionRef = useRef<string>('primary:0');
  const [deepLinkAppliedKey, setDeepLinkAppliedKey] = useState<string>('');

  const clampFolioZoom = useCallback((z: number) => Math.max(1, Math.min(5, z)), []);

  const applyZoomAndPan = useCallback(
    (nextZoomRaw: number, nextPanRaw: { x: number; y: number }, rectOverride?: DOMRect) => {
      const clampedZoom = clampFolioZoom(nextZoomRaw);
      if (clampedZoom <= 1.005) {
        folioZoomRef.current = 1;
        folioPanRef.current = { x: 0, y: 0 };
        setFolioZoom(1);
        setFolioPan({ x: 0, y: 0 });
        return;
      }

      const rect = rectOverride ?? folioViewportRef.current?.getBoundingClientRect();
      let clampedX = nextPanRaw.x;
      let clampedY = nextPanRaw.y;
      if (rect && rect.width > 0 && rect.height > 0) {
        const minX = rect.width * (1 - clampedZoom);
        const minY = rect.height * (1 - clampedZoom);
        clampedX = Math.max(minX, Math.min(0, clampedX));
        clampedY = Math.max(minY, Math.min(0, clampedY));
      }

      const roundedZoom = Math.round(clampedZoom * 1000) / 1000;
      const nextPan = {
        x: Math.round(clampedX * 100) / 100,
        y: Math.round(clampedY * 100) / 100,
      };
      folioZoomRef.current = roundedZoom;
      folioPanRef.current = nextPan;
      setFolioZoom(roundedZoom);
      setFolioPan(nextPan);
    },
    [clampFolioZoom],
  );

  const zoomAroundClientPoint = useCallback(
    (nextZoomRaw: number, clientX: number, clientY: number, rectOverride?: DOMRect) => {
      const rect = rectOverride ?? folioViewportRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0 || rect.height <= 0) {
        applyZoomAndPan(nextZoomRaw, { x: 0, y: 0 });
        return;
      }
      const curZoom = folioZoomRef.current;
      const curPan = folioPanRef.current;
      const nextZoom = clampFolioZoom(nextZoomRaw);
      const localX = (clientX - rect.left - curPan.x) / curZoom;
      const localY = (clientY - rect.top - curPan.y) / curZoom;
      const rawPanX = clientX - rect.left - localX * nextZoom;
      const rawPanY = clientY - rect.top - localY * nextZoom;
      applyZoomAndPan(nextZoom, { x: rawPanX, y: rawPanY }, rect);
    },
    [applyZoomAndPan, clampFolioZoom],
  );

  const stepFolioZoom = useCallback(
    (delta: number) => {
      const rect = folioViewportRef.current?.getBoundingClientRect();
      const nextZoom = clampFolioZoom(Math.round((folioZoomRef.current + delta) * 10) / 10);
      if (rect && rect.width > 0 && rect.height > 0) {
        zoomAroundClientPoint(nextZoom, rect.left + rect.width / 2, rect.top + rect.height / 2, rect);
      } else {
        applyZoomAndPan(nextZoom, { x: 0, y: 0 });
      }
    },
    [applyZoomAndPan, clampFolioZoom, zoomAroundClientPoint],
  );

  const resetFolioZoom = useCallback(() => {
    activePointersRef.current.clear();
    pinchStateRef.current = null;
    panStateRef.current = null;
    setIsFolioPanning(false);
    folioZoomRef.current = 1;
    folioPanRef.current = { x: 0, y: 0 };
    setFolioZoom(1);
    setFolioPan({ x: 0, y: 0 });
  }, []);

  const wheelCleanupRef = useRef<(() => void) | null>(null);
  const attachFolioViewportRef = useCallback(
    (el: HTMLDivElement | null) => {
      if (wheelCleanupRef.current) {
        wheelCleanupRef.current();
        wheelCleanupRef.current = null;
      }
      folioViewportRef.current = el;
      if (!el) return;

      const onWheel = (e: WheelEvent) => {
        const rawDeltaY =
          e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
        if (rawDeltaY === 0) return;

        const currentZoom = folioZoomRef.current;
        const isTrackpadPinch = e.ctrlKey || e.metaKey;
        if (!isTrackpadPinch && currentZoom <= 1.005 && rawDeltaY > 0) {
          return;
        }

        e.preventDefault();
        const sensitivity = isTrackpadPinch ? 0.01 : 0.0028;
        const nextZoom = clampFolioZoom(currentZoom * Math.exp(-rawDeltaY * sensitivity));
        const rect = el.getBoundingClientRect();
        zoomAroundClientPoint(nextZoom, e.clientX, e.clientY, rect);
      };

      el.addEventListener('wheel', onWheel, { passive: false });
      wheelCleanupRef.current = () => {
        el.removeEventListener('wheel', onWheel);
      };
    },
    [clampFolioZoom, zoomAroundClientPoint],
  );

  useEffect(() => {
    return () => {
      if (wheelCleanupRef.current) {
        wheelCleanupRef.current();
        wheelCleanupRef.current = null;
      }
      if (suppressClickTimerRef.current !== null) {
        window.clearTimeout(suppressClickTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const onWindowPointerMove = (ev: PointerEvent) => {
      if (!activePointersRef.current.has(ev.pointerId)) return;
      activePointersRef.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });

      if (activePointersRef.current.size >= 2 && pinchStateRef.current) {
        const pts = Array.from(activePointersRef.current.values());
        const p1 = pts[0];
        const p2 = pts[1];
        const dist = Math.max(1, Math.hypot(p2.x - p1.x, p2.y - p1.y));
        const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
        const vpEl = folioViewportRef.current;
        if (!vpEl) return;
        const rect = vpEl.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;

        const ps = pinchStateRef.current;
        const nextZoom = clampFolioZoom(ps.initialZoom * (dist / ps.initialDist));
        const localX = (ps.initialMid.x - rect.left - ps.initialPan.x) / ps.initialZoom;
        const localY = (ps.initialMid.y - rect.top - ps.initialPan.y) / ps.initialZoom;
        const rawPanX = mid.x - rect.left - localX * nextZoom;
        const rawPanY = mid.y - rect.top - localY * nextZoom;

        applyZoomAndPan(nextZoom, { x: rawPanX, y: rawPanY }, rect);
        setIsFolioPanning(true);
        suppressNextClickRef.current = true;
        return;
      }

      const panState = panStateRef.current;
      if (panState && panState.pointerId === ev.pointerId) {
        const dx = ev.clientX - panState.startX;
        const dy = ev.clientY - panState.startY;
        if (!panState.didDrag && Math.hypot(dx, dy) >= 5) {
          panState.didDrag = true;
          setIsFolioPanning(true);
          suppressNextClickRef.current = true;
        }
        if (panState.didDrag) {
          const rect = folioViewportRef.current?.getBoundingClientRect();
          applyZoomAndPan(
            folioZoomRef.current,
            { x: panState.initialPan.x + dx, y: panState.initialPan.y + dy },
            rect,
          );
        }
      }
    };

    const onWindowPointerEnd = (ev: PointerEvent) => {
      if (!activePointersRef.current.has(ev.pointerId)) return;
      activePointersRef.current.delete(ev.pointerId);

      if (activePointersRef.current.size < 2 && pinchStateRef.current) {
        pinchStateRef.current = null;
        if (activePointersRef.current.size === 1 && folioZoomRef.current > 1.02) {
          const [remId, remPos] = Array.from(activePointersRef.current.entries())[0];
          panStateRef.current = {
            pointerId: remId,
            startX: remPos.x,
            startY: remPos.y,
            initialPan: { ...folioPanRef.current },
            didDrag: true,
          };
        } else {
          panStateRef.current = null;
          setIsFolioPanning(false);
        }
      } else if (panStateRef.current?.pointerId === ev.pointerId) {
        panStateRef.current = null;
        setIsFolioPanning(false);
      }

      if (activePointersRef.current.size === 0) {
        pinchStateRef.current = null;
        panStateRef.current = null;
        setIsFolioPanning(false);
        if (suppressNextClickRef.current) {
          if (suppressClickTimerRef.current !== null) {
            window.clearTimeout(suppressClickTimerRef.current);
          }
          suppressClickTimerRef.current = window.setTimeout(() => {
            suppressNextClickRef.current = false;
            suppressClickTimerRef.current = null;
          }, 80);
        }
      }
    };

    window.addEventListener('pointermove', onWindowPointerMove);
    window.addEventListener('pointerup', onWindowPointerEnd);
    window.addEventListener('pointercancel', onWindowPointerEnd);
    return () => {
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('pointerup', onWindowPointerEnd);
      window.removeEventListener('pointercancel', onWindowPointerEnd);
    };
  }, [applyZoomAndPan, clampFolioZoom]);

  const handleViewportPointerDownCapture = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const targetEl = e.target as HTMLElement | null;
      if (targetEl?.closest('[data-testid="web-zoom-controls"]')) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (activePointersRef.current.size >= 2) {
        if (activeBboxDragRef.current) {
          activeBboxDragRef.current.cancel(true);
        }
        panStateRef.current = null;
        const pts = Array.from(activePointersRef.current.values());
        const p1 = pts[0];
        const p2 = pts[1];
        const dist = Math.max(1, Math.hypot(p2.x - p1.x, p2.y - p1.y));
        const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
        pinchStateRef.current = {
          initialDist: dist,
          initialZoom: folioZoomRef.current,
          initialPan: { ...folioPanRef.current },
          initialMid: mid,
        };
        suppressNextClickRef.current = true;
        setIsFolioPanning(true);
        return;
      }

      const inEditableBox = Boolean(
        targetEl?.closest('[data-testid="vsf-editable-bbox"], [data-testid="vsf-editable-sibling-bbox"]'),
      );
      if (!inEditableBox && folioZoomRef.current > 1.02) {
        panStateRef.current = {
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          initialPan: { ...folioPanRef.current },
          didDrag: false,
        };
      }
    },
    [],
  );

  const handleViewportClickCapture = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const targetEl = e.target as HTMLElement | null;
    if (targetEl?.closest('[data-testid="web-zoom-controls"]')) return;
    if (suppressNextClickRef.current) {
      e.preventDefault();
      e.stopPropagation();
      suppressNextClickRef.current = false;
      if (suppressClickTimerRef.current !== null) {
        window.clearTimeout(suppressClickTimerRef.current);
        suppressClickTimerRef.current = null;
      }
    }
  }, []);

  // Fetch live 4-state validation status for every word in this verse (graceful silent fallback offline)
  useEffect(() => {
    if (!book?.id || !chapter || !verse) return;
    const controller = new AbortController();
    fetchVerseWordValidations(book.id, chapter, verse, voterUid, controller.signal)
      .then((byKey) => {
        setValidationByKey(byKey);
      })
      .catch(() => {
        // Silent offline fallback
      });
    return () => controller.abort();
  }, [book?.id, chapter, verse, voterUid]);

  useEffect(() => {
    setWitnessMode('primary');
    setSelectedWitnessIdx(0);
    setSelectedColumnIdx(0);
    prevWitnessSelectionRef.current = 'primary:0';
    setViewMode('zoomed');
    setWordSelection({ source: 'default' });
    setShowAllWords(false);
    setTextualNotesOpen(false);
    setColumnOverride(null);
    setExpandedLexiconDef(false);
    setActiveBookshelfSourceId(null);
    setEnlargedQumranManuscript(null);
    setIsEditingBox(false);
    setDraftBoxPct(null);
    setEditStartBoxPct(null);
    setSubmittingVoteKey(null);
    setFixSubmitError(null);
    setFixJustSubmittedNote(null);
    resetFolioZoom();
    appliedDeepLinkKeyRef.current = '';
    appliedWitnessKeyRef.current = '';
    setDeepLinkAppliedKey('');
  }, [book.id, chapter, verse, resetFolioZoom]);

  useEffect(() => {
    resetFolioZoom();
  }, [witnessMode, selectedWitnessIdx, selectedColumnIdx, viewMode, resetFolioZoom]);

  useEffect(() => {
    if (wordTargetNonce > 0) {
      appliedDeepLinkKeyRef.current = '';
      appliedWitnessKeyRef.current = '';
      setDeepLinkAppliedKey('');
    }
  }, [wordTargetNonce]);

  useEffect(() => {
    const nextKey = `${witnessMode}:${selectedWitnessIdx}`;
    if (prevWitnessSelectionRef.current !== nextKey) {
      prevWitnessSelectionRef.current = nextKey;
      setSelectedColumnIdx(0);
    }
  }, [witnessMode, selectedWitnessIdx]);

  useEffect(() => {
    if (!activeBookshelfSourceId && !enlargedQumranManuscript && !isEditingBox) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (enlargedQumranManuscript) {
          setEnlargedQumranManuscript(null);
        } else if (activeBookshelfSourceId) {
          setActiveBookshelfSourceId(null);
        } else if (isEditingBox) {
          setIsEditingBox(false);
          setDraftBoxPct(null);
          setEditStartBoxPct(null);
          setFixSubmitError(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeBookshelfSourceId, enlargedQumranManuscript, isEditingBox]);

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

  // Build lookup map of surface transliteration from originalVerse.words so pixel word-exact items display accurate inflected translit
  const origWordByStrongsOrForm = useMemo(() => {
    const byIdx = new Map<number, string>();
    const byStrongs = new Map<string, string>();
    const byOrig = new Map<string, string>();
    const byNormHeb = new Map<string, string>();
    const origWords = originalVerse?.words ?? [];
    for (let idx = 0; idx < origWords.length; idx += 1) {
      const ow = origWords[idx];
      if (!ow.translit) continue;
      byIdx.set(idx, ow.translit);
      const s = normalizeStrongsCode(ow.strongs);
      if (s && !byStrongs.has(s)) {
        byStrongs.set(s, ow.translit);
      }
      if (ow.orig && !byOrig.has(ow.orig)) {
        byOrig.set(ow.orig, ow.translit);
      }
      const nh = normalizeHebrewConsonants(ow.orig || ow.ancient || '');
      if (nh && !byNormHeb.has(nh)) {
        byNormHeb.set(nh, ow.translit);
      }
    }
    return { byIdx, byStrongs, byOrig, byNormHeb };
  }, [originalVerse]);

  const buildLogicalPixelWords = useMemo(
    () => (witness: PixelWitnessEntry): KeyWordBridgeItem[] => {
      if (!witness || witness.words.length === 0) return [];
      const items: KeyWordBridgeItem[] = [];
      const seenIndices = new Set<number>();

      for (let i = 0; i < witness.words.length; i += 1) {
        if (seenIndices.has(i)) continue;
        const w: PixelWordEntry = witness.words[i];
        const siblings = getSplitSiblingIndices(witness, i);
        siblings.forEach((si) => seenIndices.add(si));

        const siblingAncients = siblings
          .map((si) => witness.words[si]?.ancient || '')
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
              .map((si) => witness.words[si]?.line)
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
        const nh = normalizeHebrewConsonants(w.orig || ancientCombined || w.ancient || '');
        const idxCandidate =
          typeof w.idx === 'number' &&
          originalVerse?.words?.[w.idx] &&
          (!sNorm || normalizeStrongsCode(originalVerse.words[w.idx].strongs) === sNorm)
            ? origWordByStrongsOrForm.byIdx.get(w.idx)
            : undefined;
        const translit =
          w.translit ||
          idxCandidate ||
          origWordByStrongsOrForm.byOrig.get(w.orig) ||
          (nh ? origWordByStrongsOrForm.byNormHeb.get(nh) : undefined) ||
          (sNorm ? origWordByStrongsOrForm.byStrongs.get(sNorm) : undefined) ||
          '';

        items.push({
          id: `px-${witness.manuscriptId}-c${witness.column ?? 0}-${i}`,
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
    },
    [origWordByStrongsOrForm, originalVerse],
  );

  // Logical words for every column of the active pixel witness (merges hyphenated multi-line splits)
  const columnLogicalWordsList: KeyWordBridgeItem[][] = useMemo(
    () => activeWitnessColumns.map((col) => buildLogicalPixelWords(col)),
    [activeWitnessColumns, buildLogicalPixelWords],
  );

  const logicalPixelWords: KeyWordBridgeItem[] = useMemo(() => {
    if (columnLogicalWordsList.length === 0) return [];
    return columnLogicalWordsList[selectedColumnIdx] ?? columnLogicalWordsList[0] ?? [];
  }, [columnLogicalWordsList, selectedColumnIdx]);

  const columnWordStartOffset = useMemo(() => {
    let offset = 0;
    for (let i = 0; i < Math.min(selectedColumnIdx, columnLogicalWordsList.length); i += 1) {
      offset += columnLogicalWordsList[i].length;
    }
    return offset;
  }, [columnLogicalWordsList, selectedColumnIdx]);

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
    if (
      wordSelection.source === 'chip' &&
      wordSelection.witnessManuscriptId === activePixelWitness.manuscriptId &&
      wordSelection.pixelIndices &&
      wordSelection.pixelIndices.length > 0
    ) {
      return wordSelection.pixelIndices;
    }
    if (
      wordSelection.source === 'default' &&
      activeWord?.pixelIndices &&
      activeWord.pixelIndices.length > 0
    ) {
      return activeWord.pixelIndices;
    }
    if (activePixelQuery) {
      const matched = findBestMatchingWordIndices(activePixelWitness, activePixelQuery);
      if (matched.length > 0) return matched;
    }
    if (wordSelection.source === 'default') {
      return getSplitSiblingIndices(activePixelWitness, 0);
    }
    return [];
  }, [activePixelWitness, wordSelection, activePixelQuery, activeWord]);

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
    ).map((src) => intermediarySourcesById.get(src.id) ?? src);

    const combinedShelf = [...baseShelf];
    const existingIds = new Set(combinedShelf.map((s) => s.id));

    // Include the earliest attesting Pre-DSS Hebrew (OT) or early NT papyrus (NT) spine directly on the shelf
    const ultraPrimaryMs = ultraEarlyAttesting.find((ms) =>
      isOT ? ms.tradition === 'pre_dss_hebrew' : ms.tradition === 'nt_papyri',
    );
    if (ultraPrimaryMs && !existingIds.has(ultraPrimaryMs.id)) {
      combinedShelf.unshift(
        buildIntermediarySourceFromManuscript(ultraPrimaryMs, displayBookName, chapter, verse, lang),
      );
      existingIds.add(ultraPrimaryMs.id);
    }

    // Also ensure any exact-match ultra-ancient pixel/highlight witness (e.g. P75, P45, 1QIsa-a) is represented
    if (!isOT) {
      for (const w of primaryPixelWitnesses) {
        const ms = manuscriptsById.get(w.manuscriptId);
        if (ms && ms.tradition === 'nt_papyri' && !existingIds.has(ms.id)) {
          combinedShelf.unshift(
            buildIntermediarySourceFromManuscript(ms, displayBookName, chapter, verse, lang),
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
    displayBookName,
    lang,
    intermediarySourcesById,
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
    const direct =
      intermediarySourcesById.get(activeBookshelfSourceId) ??
      getIntermediarySourceById(activeBookshelfSourceId);
    if (direct) return direct;
    const ms = manuscriptsById.get(activeBookshelfSourceId);
    if (ms) {
      return buildIntermediarySourceFromManuscript(ms, displayBookName, chapter, verse, lang);
    }
    return null;
  }, [activeBookshelfSourceId, intermediarySourcesById, manuscriptsById, displayBookName, chapter, verse, lang]);

  const textualCriticismInsight = useMemo(() => {
    const raw = getTextualCriticismInsight(book.id, chapter, verse);
    if (!raw || lang !== 'es' || !insightsEs) return raw;
    const esTc = insightsEs.textualCriticism[`${book.id}:${chapter}:${verse}`];
    if (!esTc) return raw;
    return {
      ...raw,
      headline: esTc.headline || raw.headline,
      whatToObserveInImages: esTc.whatToObserveInImages ?? raw.whatToObserveInImages,
      textualInsight: esTc.textualInsight || raw.textualInsight,
      whatItMeans: esTc.whatItMeans || raw.whatItMeans,
      witnessesCompared: esTc.witnessesCompared ?? raw.witnessesCompared,
    };
  }, [book.id, chapter, verse, lang, insightsEs]);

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

  const displayedEnglishText = englishText ?? curatedProvenance?.esvText ?? null;
  const activeEnglishLabel = translationLabel;

  const [esLexiconMap, setEsLexiconMap] = useState<Record<string, SpanishLexiconGloss>>({});
  const [esLexiconLoadedKey, setEsLexiconLoadedKey] = useState<string>('');
  const [jitEsAlignments, setJitEsAlignments] = useState<Record<string, string[]>>({});
  const jitRequestedKeyRef = useRef<string>('');

  const spanishVerseKey = `${translationId}:${book.id}:${chapter}:${verse}`;

  useEffect(() => {
    if (!isSpanishVerse) {
      setEsLexiconMap({});
      setEsLexiconLoadedKey('');
      return;
    }

    const codes = new Set<string>();
    for (const item of allKeyWordItems) {
      if (item.strongs) codes.add(item.strongs);
    }
    for (const w of originalVerse?.words ?? []) {
      if (w.strongs) codes.add(w.strongs);
    }

    if (codes.size === 0) {
      setEsLexiconMap({});
      setEsLexiconLoadedKey(spanishVerseKey);
      return;
    }

    let cancelled = false;
    loadSpanishGlossesForStrongs(Array.from(codes))
      .then((map) => {
        if (!cancelled) {
          setEsLexiconMap(map);
          setEsLexiconLoadedKey(spanishVerseKey);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setEsLexiconMap({});
          setEsLexiconLoadedKey(spanishVerseKey);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isSpanishVerse, spanishVerseKey, allKeyWordItems, originalVerse]);

  useEffect(() => {
    if (!isSpanishVerse || !displayedEnglishText || allKeyWordItems.length === 0) {
      setJitEsAlignments({});
      return;
    }

    const cached = getCachedJitSpanishAlignment(translationId, book.id, chapter, verse);
    if (cached) {
      setJitEsAlignments(cached);
      return;
    }
    setJitEsAlignments({});
  }, [isSpanishVerse, translationId, book.id, chapter, verse, displayedEnglishText, allKeyWordItems.length]);

  useEffect(() => {
    if (!isSpanishVerse || !displayedEnglishText || allKeyWordItems.length === 0) return;
    if (esLexiconLoadedKey !== spanishVerseKey) return;
    if (Object.keys(jitEsAlignments).length > 0) return;

    const nonParticleItems = allKeyWordItems.filter((item) => {
      const g = (item.gloss || '').replace(/[\[\]()]/g, '').trim().toLowerCase();
      if (!g) return false;
      const first = g.split(/\s+/)[0] ?? '';
      return !ENGLISH_STOP_WORDS.has(first) && g !== 'obj';
    });

    let matchedCount = 0;
    for (const item of nonParticleItems) {
      if (
        matchSpanishWordByStrongs(
          displayedEnglishText,
          { strongs: item.strongs, gloss: item.gloss },
          esLexiconMap,
        ).length > 0
      ) {
        matchedCount += 1;
      }
    }

    const coverage = nonParticleItems.length > 0 ? matchedCount / nonParticleItems.length : 1;
    const activeMissing =
      Boolean(activeWord) &&
      matchSpanishWordByStrongs(
        displayedEnglishText,
        { strongs: activeStrongsCode ?? activeWord?.strongs, gloss: activeWord?.gloss },
        esLexiconMap,
      ).length === 0;

    if (coverage >= 0.75 && !activeMissing) return;

    const reqKey = `${spanishVerseKey}:${allKeyWordItems.length}`;
    if (jitRequestedKeyRef.current === reqKey) return;
    jitRequestedKeyRef.current = reqKey;

    let cancelled = false;
    fetchJitSpanishAlignment({
      translationId,
      bookId: book.id,
      chapter,
      verse,
      verseText: displayedEnglishText,
      words: allKeyWordItems.map((item, idx) => ({
        index: idx,
        orig: item.orig,
        strongs: item.strongs,
        gloss: item.gloss,
      })),
    }).then((alignments) => {
      if (!cancelled && alignments && Object.keys(alignments).length > 0) {
        setJitEsAlignments(alignments);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    isSpanishVerse,
    spanishVerseKey,
    esLexiconLoadedKey,
    esLexiconMap,
    jitEsAlignments,
    displayedEnglishText,
    allKeyWordItems,
    activeWord,
    activeStrongsCode,
    translationId,
    book.id,
    chapter,
    verse,
  ]);

  const englishTokens = useMemo(
    () => (displayedEnglishText ? tokenizeEnglishText(displayedEnglishText) : []),
    [displayedEnglishText],
  );

  const englishCandidates = useMemo(() => {
    const targetGloss = activePixelWord?.gloss ?? activeWord?.gloss ?? '';
    const targetPhrase = activePixelWord?.englishPhraseMatch ?? activeWord?.englishPhraseMatch;

    if (isSpanishVerse && displayedEnglishText) {
      const jitPhrases = jitEsAlignments[String(activeWordIndex)] ?? [];
      const strongsMatches = matchSpanishWordByStrongs(
        displayedEnglishText,
        { strongs: activeStrongsCode ?? activeWord?.strongs, gloss: targetGloss },
        esLexiconMap,
      );
      const combined = Array.from(new Set([...jitPhrases, ...strongsMatches]));
      if (combined.length > 0) return combined;
    }

    if (!targetGloss && !targetPhrase) return [];
    return buildEnglishCandidates(targetPhrase, targetGloss);
  }, [
    activePixelWord,
    activeWord,
    activeWordIndex,
    activeStrongsCode,
    isSpanishVerse,
    displayedEnglishText,
    jitEsAlignments,
    esLexiconMap,
  ]);

  const getKeyWordIdentityKey = (item: KeyWordBridgeItem): string => {
    const s = normalizeStrongsCode(item.strongs);
    if (s) return `s:${s}`;
    const heb = normalizeHebrewConsonants(item.ancient || item.orig || '');
    if (heb) return `h:${heb}`;
    return `t:${String(item.ancient || item.orig || item.gloss || '').trim().toLowerCase()}`;
  };

  const activeWordOccurrenceInfo = useMemo(() => {
    if (!activeWord || allKeyWordItems.length === 0) return { ordinal: 0, total: 1 };
    const key = getKeyWordIdentityKey(activeWord);
    let ordinal = 0;
    let total = 0;
    for (let i = 0; i < allKeyWordItems.length; i += 1) {
      if (getKeyWordIdentityKey(allKeyWordItems[i]) === key) {
        if (i < activeWordIndex) ordinal += 1;
        total += 1;
      }
    }
    return { ordinal, total: Math.max(1, total) };
  }, [activeWord, activeWordIndex, allKeyWordItems]);

  const relatedEnglishTokenIndices = useMemo(() => {
    const set = new Set<number>();
    if (!displayedEnglishText || englishCandidates.length === 0) return set;

    const cleanCandidates = englishCandidates
      .flatMap((c) => tokenizeUnicodeText(c))
      .filter((t) => t.isWord && t.clean.length >= 2)
      .map((t) => t.clean);

    const matchedToks: EnglishToken[] = [];
    for (const tok of englishTokens) {
      if (!tok.isWord || !tok.clean) continue;
      if (isSpanishVerse && SPANISH_STOP_WORDS.has(tok.clean)) continue;
      if (cleanCandidates.includes(tok.clean)) {
        matchedToks.push(tok);
        continue;
      }
      if (tok.clean.length >= 4) {
        const prefixLen = isSpanishVerse ? 4 : 5;
        for (const cand of cleanCandidates) {
          if (
            cand.length >= 4 &&
            (cand.startsWith(tok.clean.slice(0, prefixLen)) ||
              tok.clean.startsWith(cand.slice(0, prefixLen)))
          ) {
            matchedToks.push(tok);
            break;
          }
        }
      }
    }

    // When the same root word appears multiple times in a verse (e.g. "Judah" twice in Isaiah 1:1)
    // and matched English tokens are repetitions of the same word, highlight only the matching occurrence.
    if (activeWordOccurrenceInfo.total > 1 && matchedToks.length > 1) {
      const uniqueClean = new Set(matchedToks.map((t) => t.clean));
      if (uniqueClean.size === 1) {
        const picked =
          matchedToks[Math.min(activeWordOccurrenceInfo.ordinal, matchedToks.length - 1)];
        if (picked) {
          set.add(picked.tokenIdx);
          return set;
        }
      }
    }

    for (const tok of matchedToks) {
      set.add(tok.tokenIdx);
    }
    return set;
  }, [
    displayedEnglishText,
    englishCandidates,
    englishTokens,
    isSpanishVerse,
    activeWordOccurrenceInfo,
  ]);

  const handleClickEnglishWord = (tok: EnglishToken) => {
    if (!tok.isWord || !tok.clean) return;

    let englishOccurrenceIndex = 0;
    for (const candidateTok of englishTokens) {
      if (candidateTok.tokenIdx === tok.tokenIdx) break;
      if (candidateTok.isWord && candidateTok.clean === tok.clean) {
        englishOccurrenceIndex += 1;
      }
    }

    let query: PixelWordQuery = {
      englishWord: tok.clean,
      occurrenceIndex: englishOccurrenceIndex,
    };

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
        occurrenceIndex: query.occurrenceIndex,
      };
    };

    // In Spanish mode, map the clicked Spanish token back to its Hebrew/Greek word
    // via JIT alignments first, then via Strong's Spanish glosses.
    if (isSpanishVerse) {
      let matchedSpanishItem: KeyWordBridgeItem | undefined;
      for (const [idxStr, phrases] of Object.entries(jitEsAlignments)) {
        const idx = Number.parseInt(idxStr, 10);
        if (!Number.isFinite(idx) || !allKeyWordItems[idx]) continue;
        const hasTok = (phrases ?? []).some((p) =>
          tokenizeUnicodeText(p).some((pt) => pt.isWord && pt.clean === tok.clean),
        );
        if (hasTok) {
          matchedSpanishItem = allKeyWordItems[idx];
          break;
        }
      }

      if (!matchedSpanishItem && !SPANISH_STOP_WORDS.has(tok.clean)) {
        matchedSpanishItem = allKeyWordItems.find(
          (item) =>
            matchSpanishWordByStrongs(
              tok.text,
              { strongs: item.strongs, gloss: item.gloss },
              esLexiconMap,
            ).length > 0,
        );
      }

      if (matchedSpanishItem) {
        enrichFromWordEntry(matchedSpanishItem);
      } else if (!SPANISH_STOP_WORDS.has(tok.clean) && originalVerse?.words) {
        const origMatch = originalVerse.words.find(
          (w) =>
            matchSpanishWordByStrongs(
              tok.text,
              { strongs: w.strongs, gloss: w.gloss },
              esLexiconMap,
            ).length > 0,
        );
        if (origMatch) {
          enrichFromWordEntry(origMatch);
        }
      }
    }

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

  const trackTapOriginalWordOnce = () => {
    const alreadyDone = getAuthEngagementSnapshot().engagement.milestones.some(
      (m) => m.key === 'tap_original_word' && m.completed,
    );
    if (!alreadyDone) {
      void trackEngagementEvent('tap_original_word', { bookId: book.id, chapter, verse });
    }
  };

  const handleSelectWordChip = (item: KeyWordBridgeItem) => {
    trackTapOriginalWordOnce();
    const itemKey = getKeyWordIdentityKey(item);
    let occurrenceIndex = 0;
    for (const candidate of allKeyWordItems) {
      if (candidate.id === item.id) break;
      if (getKeyWordIdentityKey(candidate) === itemKey) {
        occurrenceIndex += 1;
      }
    }
    setWordSelection({
      source: 'chip',
      keyWordId: item.id,
      witnessManuscriptId: activePixelWitness?.manuscriptId,
      pixelIndices: item.pixelIndices,
      query: {
        strongs: item.strongs,
        orig: item.orig,
        ancient: item.ancient,
        gloss: item.gloss,
        translit: item.translit,
        englishPhraseMatch: item.englishPhraseMatch,
        occurrenceIndex,
      },
    });
  };

  const handleSelectPixelWord = (
    witness: PixelWitnessEntry,
    wordIdx: number,
    segIdx = 0,
  ) => {
    const siblings = getSplitSiblingIndices(witness, wordIdx);
    const wd = witness.words[siblings[0] ?? wordIdx];
    if (!wd) return;
    setSelectedSplitTarget({ wordIdx, segIdx });
    if (
      isEditingBox &&
      activePixelWitness?.manuscriptId === witness.manuscriptId &&
      activePixelWordIndices.includes(wordIdx)
    ) {
      const targetWd = witness.words[wordIdx];
      const segs = targetWd ? getWordEntryBoxes(targetWd) : [];
      const targetSeg = segs[segIdx] ?? segs[0];
      if (targetSeg?.pct) {
        const canonicalIdx = targetWd.idx ?? wordIdx;
        const wKey = `${witness.manuscriptId}:${book.id}:${chapter}:${verse}:${canonicalIdx}`;
        const ovKey = getLocalBboxOverrideKey(
          book.id,
          chapter,
          verse,
          witness.manuscriptId,
          wordIdx,
        );
        const fallbackSegPct =
          segIdx === 0 && localBoxOverrides[ovKey]?.pct ? localBoxOverrides[ovKey].pct : targetSeg.pct;
        const resolved =
          segIdx === 0
            ? resolveWordBoxValidation(
                validationByKey[wKey],
                localUserVotes[wKey],
                fallbackSegPct,
                voterUid,
                {
                  status: targetWd.status,
                  alignerMethod: targetWd.alignerMethod,
                  confidence: targetWd.confidence,
                  precision: witness.precision,
                },
              )
            : null;
        const startBox = { ...(resolved?.box ?? fallbackSegPct) };
        setDraftBoxPct(startBox);
        setEditStartBoxPct(startBox);
        setFixSubmitError(null);
        setFixJustSubmittedNote(null);
      }
      return;
    }
    trackTapOriginalWordOnce();
    const occurrenceIndex = getWordOccurrenceIndex(witness, siblings[0] ?? wordIdx);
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
        occurrenceIndex,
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

  // Apply deep-linked witness (?ms=...) at most ONCE per verse/nonce load (after pixel witnesses finish loading)
  useEffect(() => {
    if (!effectiveInitialWitnessId || pixelsLoading) return;
    const verseKey = `${book.id}:${chapter}:${verse}:${wordTargetNonce}`;
    if (appliedWitnessKeyRef.current === verseKey) return;

    const pxIdx = primaryPixelWitnesses.findIndex((w) =>
      matchesWitnessId(w.manuscriptId, effectiveInitialWitnessId),
    );
    if (pxIdx >= 0) {
      setWitnessMode('primary');
      setSelectedWitnessIdx(pxIdx);
      appliedWitnessKeyRef.current = verseKey;
      return;
    }

    const hlIdx = sameLanguageExactHighlights.findIndex((h) =>
      matchesWitnessId(h.manuscriptId, effectiveInitialWitnessId),
    );
    if (hlIdx >= 0) {
      setWitnessMode('primary');
      setSelectedWitnessIdx(hlIdx);
      appliedWitnessKeyRef.current = verseKey;
      return;
    }

    if (
      secondaryGreekLxxWitness &&
      (matchesWitnessId(
        secondaryGreekLxxWitness.pixelWitness?.manuscriptId,
        effectiveInitialWitnessId,
      ) ||
        matchesWitnessId(
          secondaryGreekLxxWitness.exactHighlight?.manuscriptId,
          effectiveInitialWitnessId,
        ))
    ) {
      setWitnessMode('secondary-lxx');
      appliedWitnessKeyRef.current = verseKey;
    }
  }, [
    effectiveInitialWitnessId,
    wordTargetNonce,
    pixelsLoading,
    book.id,
    chapter,
    verse,
    primaryPixelWitnesses,
    sameLanguageExactHighlights,
    secondaryGreekLxxWitness,
  ]);

  // Apply deep-linked or Concordance target word (?word=<index|strongs|word>, ?wi=<index>, + initialWordQuery),
  // waiting until word resolution, pixel witnesses, and any deep-linked witness have settled.
  useEffect(() => {
    if (isResolvingWordTarget || pixelsLoading || allKeyWordItems.length === 0) return;
    if (
      !effectiveInitialWordParam &&
      !initialWordQuery &&
      (initialWordIndex === null || initialWordIndex === undefined)
    ) {
      return;
    }

    const targetKey = `${book.id}:${chapter}:${verse}:${wordTargetNonce}`;
    if (appliedDeepLinkKeyRef.current === targetKey) return;

    // If a deep-linked witness was requested and exists in loaded witnesses, wait for it to be active first
    if (effectiveInitialWitnessId) {
      const activeMsId =
        activePixelWitness?.manuscriptId ?? activeHighlight?.manuscriptId ?? '';
      const targetExists =
        primaryPixelWitnesses.some((w) =>
          matchesWitnessId(w.manuscriptId, effectiveInitialWitnessId),
        ) ||
        sameLanguageExactHighlights.some((h) =>
          matchesWitnessId(h.manuscriptId, effectiveInitialWitnessId),
        ) ||
        matchesWitnessId(
          secondaryGreekLxxWitness?.pixelWitness?.manuscriptId,
          effectiveInitialWitnessId,
        ) ||
        matchesWitnessId(
          secondaryGreekLxxWitness?.exactHighlight?.manuscriptId,
          effectiveInitialWitnessId,
        );
      if (targetExists && !matchesWitnessId(activeMsId, effectiveInitialWitnessId)) {
        return;
      }
    }

    const raw = (effectiveInitialWordParam || '').trim();
    const numIdx =
      initialWordIndex !== null && initialWordIndex !== undefined
        ? initialWordIndex
        : raw !== ''
          ? Number(raw)
          : NaN;
    const isNumericParam = Number.isInteger(numIdx) && numIdx >= 0;

    let matchedColIdx = selectedColumnIdx;
    let matchedItem: KeyWordBridgeItem | undefined;

    const findMatchAcrossColumns = (
      query: PixelWordQuery,
      columns: PixelWitnessEntry[],
      colLogicalLists: KeyWordBridgeItem[][],
    ): { colIdx: number; item: KeyWordBridgeItem; score: number } | null => {
      let best: { colIdx: number; item: KeyWordBridgeItem; score: number } | null = null;
      for (let colIdx = 0; colIdx < columns.length; colIdx += 1) {
        const colWitness = columns[colIdx];
        const { indices, score } = findBestMatchingWordIndicesWithScore(colWitness, query);
        if (score <= 0 || indices.length === 0) continue;
        const colItems = colLogicalLists[colIdx] ?? [];
        const item = colItems.find((it) => it.pixelIndices?.includes(indices[0]));
        if (!item) continue;
        if (
          !best ||
          score > best.score ||
          (score === best.score && colIdx === selectedColumnIdx)
        ) {
          best = { colIdx, item, score };
        }
      }
      return best;
    };

    const matchQueryAgainstItems = (
      query: PixelWordQuery,
      items: KeyWordBridgeItem[],
    ): KeyWordBridgeItem | undefined => {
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
        words: items.map((item, idx) => ({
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
      const { indices, score } = findBestMatchingWordIndicesWithScore(syntheticWitness, query);
      if (score > 0 && indices.length > 0) {
        return items[indices[0]];
      }
      return undefined;
    };

    if (initialWordQuery) {
      if (activeWitnessColumns.length > 0) {
        const colMatch = findMatchAcrossColumns(
          initialWordQuery,
          activeWitnessColumns,
          columnLogicalWordsList,
        );
        if (colMatch) {
          matchedColIdx = colMatch.colIdx;
          matchedItem = colMatch.item;
        } else if (!effectiveInitialWitnessId && primaryPixelWitnesses.length > 1) {
          // If the oldest witness omitted the searched word (e.g. a textual variant), check sibling witnesses
          for (let wIdx = 0; wIdx < primaryPixelWitnesses.length; wIdx += 1) {
            if (wIdx === selectedWitnessIdx && witnessMode === 'primary') continue;
            const w = primaryPixelWitnesses[wIdx];
            const cols = getSameManuscriptColumns(rawPixelWitnesses, w.manuscriptId);
            const effectiveCols = cols.length > 0 ? cols : [w];
            const colLists = effectiveCols.map((c) => buildLogicalPixelWords(c));
            const altMatch = findMatchAcrossColumns(initialWordQuery, effectiveCols, colLists);
            if (altMatch && altMatch.score >= 85) {
              prevWitnessSelectionRef.current = `primary:${wIdx}`;
              setWitnessMode('primary');
              setSelectedWitnessIdx(wIdx);
              setSelectedColumnIdx(altMatch.colIdx);
              appliedDeepLinkKeyRef.current = targetKey;
              setDeepLinkAppliedKey(targetKey);
              handleSelectWordChip(altMatch.item);
              return;
            }
          }
        }
      } else if (isNumericParam && numIdx < allKeyWordItems.length) {
        matchedItem = allKeyWordItems[numIdx];
      } else {
        matchedItem = matchQueryAgainstItems(initialWordQuery, allKeyWordItems);
      }
    } else if (isNumericParam) {
      if (activeWitnessColumns.length > 0) {
        // First match by canonical word index (wd.idx) so exact ?wi=<idx> selects the exact pixel word
        for (let colIdx = 0; colIdx < activeWitnessColumns.length; colIdx += 1) {
          const col = activeWitnessColumns[colIdx];
          const pxIdx = col.words.findIndex((wd, arrIdx) => (wd.idx ?? arrIdx) === numIdx);
          if (pxIdx >= 0) {
            appliedDeepLinkKeyRef.current = targetKey;
            setDeepLinkAppliedKey(targetKey);
            if (colIdx !== selectedColumnIdx) {
              setSelectedColumnIdx(colIdx);
            }
            handleSelectPixelWord(col, pxIdx);
            return;
          }
        }
        let offset = 0;
        for (let colIdx = 0; colIdx < columnLogicalWordsList.length; colIdx += 1) {
          const colItems = columnLogicalWordsList[colIdx];
          if (numIdx >= offset && numIdx < offset + colItems.length) {
            matchedColIdx = colIdx;
            matchedItem = colItems[numIdx - offset];
            break;
          }
          offset += colItems.length;
        }
      } else if (numIdx < allKeyWordItems.length) {
        matchedItem = allKeyWordItems[numIdx];
      }
    } else if (raw) {
      const normParamStrongs = normalizeStrongs(raw);
      const rawQuery: PixelWordQuery = {
        strongs: normParamStrongs || undefined,
        orig: raw,
        ancient: raw,
        translit: raw,
        englishWord: raw,
      };
      if (activeWitnessColumns.length > 0) {
        const colMatch = findMatchAcrossColumns(
          rawQuery,
          activeWitnessColumns,
          columnLogicalWordsList,
        );
        if (colMatch) {
          matchedColIdx = colMatch.colIdx;
          matchedItem = colMatch.item;
        }
      } else {
        matchedItem = matchQueryAgainstItems(rawQuery, allKeyWordItems);
      }
      if (!matchedItem) {
        const lower = raw.toLowerCase();
        const escaped = lower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const wordRe = new RegExp(`\\b${escaped}\\b`, 'i');
        matchedItem =
          allKeyWordItems.find(
            (item) =>
              (normParamStrongs &&
                item.strongs &&
                normalizeStrongs(item.strongs) === normParamStrongs) ||
              item.strongs?.toLowerCase() === lower ||
              item.orig.toLowerCase() === lower ||
              item.ancient.toLowerCase() === lower ||
              item.translit.toLowerCase() === lower,
          ) ||
          allKeyWordItems.find(
            (item) =>
              wordRe.test(item.englishPhraseMatch || '') || wordRe.test(item.gloss || ''),
          ) ||
          allKeyWordItems.find(
            (item) =>
              (item.englishPhraseMatch || '').toLowerCase().includes(lower) ||
              (item.gloss || '').toLowerCase().includes(lower),
          );
      }
    }

    appliedDeepLinkKeyRef.current = targetKey;
    setDeepLinkAppliedKey(targetKey);
    if (matchedColIdx !== selectedColumnIdx) {
      setSelectedColumnIdx(matchedColIdx);
    }
    if (matchedItem) {
      handleSelectWordChip(matchedItem);
    }
  }, [
    isResolvingWordTarget,
    effectiveInitialWordParam,
    initialWordIndex,
    initialWordQuery,
    wordTargetNonce,
    effectiveInitialWitnessId,
    pixelsLoading,
    book.id,
    chapter,
    verse,
    allKeyWordItems,
    activeWitnessColumns,
    columnLogicalWordsList,
    selectedColumnIdx,
    selectedWitnessIdx,
    witnessMode,
    rawPixelWitnesses,
    buildLogicalPixelWords,
    scriptLanguage,
    activePixelWitness,
    activeHighlight,
    primaryPixelWitnesses,
    sameLanguageExactHighlights,
    secondaryGreekLxxWitness,
  ]);

  // Cancel active bbox edit whenever user switches word or witness
  useEffect(() => {
    setIsEditingBox(false);
    setDraftBoxPct(null);
    setEditStartBoxPct(null);
    setFixSubmitError(null);
    setFixJustSubmittedNote(null);
  }, [activeWordIndex, selectedWitnessIdx, witnessMode, selectedColumnIdx]);

  // Emit live deep-link & Share Card payload whenever active verse/word/witness/lexicon updates
  useEffect(() => {
    if (!onInspectStateChange) return;

    const currentTargetKey = `${book.id}:${chapter}:${verse}:${wordTargetNonce}`;
    const targetMs = effectiveInitialWitnessId?.trim() || '';
    const activeMsId =
      activePixelWitness?.manuscriptId ?? activeHighlight?.manuscriptId ?? '';
    const targetWitnessExists = Boolean(
      targetMs &&
        (primaryPixelWitnesses.some((w) => matchesWitnessId(w.manuscriptId, targetMs)) ||
          sameLanguageExactHighlights.some((h) => matchesWitnessId(h.manuscriptId, targetMs)) ||
          matchesWitnessId(secondaryGreekLxxWitness?.pixelWitness?.manuscriptId, targetMs) ||
          matchesWitnessId(secondaryGreekLxxWitness?.exactHighlight?.manuscriptId, targetMs)),
    );
    const isAwaitingDeepLink =
      Boolean(isResolvingWordTarget) ||
      pixelsLoading ||
      (Boolean(
        effectiveInitialWordParam ||
          initialWordQuery ||
          (initialWordIndex !== null && initialWordIndex !== undefined),
      ) &&
        appliedDeepLinkKeyRef.current !== currentTargetKey) ||
      (Boolean(targetMs) && targetWitnessExists && !matchesWitnessId(activeMsId, targetMs));
    if (isAwaitingDeepLink) return;

    const activeWitnessId =
      activePixelWitness?.manuscriptId ??
      activeHighlight?.manuscriptId ??
      resolvedPrimaryFolio?.manuscriptId ??
      null;
    const globalWordIndex = columnWordStartOffset + activeWordIndex;
    const wordParam =
      allKeyWordItems.length > 0
        ? String(globalWordIndex)
        : null;

    const shareUrl = buildDeepLinkUrl({
      book: book.id,
      ch: chapter,
      v: verse,
      w: wordParam,
      ms: activeWitnessId,
      t: translationId,
    });

    const pal = getBookBindingPalette(book);
    const activeMs = activeWitnessId ? manuscriptsById.get(activeWitnessId) ?? null : null;

    let imagePath: string | undefined;
    let imageCredit: string | undefined;
    let manuscriptName: string | undefined = activeMs?.name;
    let manuscriptSiglum: string | undefined = activeMs?.siglum;
    let manuscriptDate: string | undefined = activeMs?.dateDisplay;
    let manuscriptFolio: string | undefined;
    let verseCropPct: { x: number; y: number; width: number; height: number } | undefined;
    let wordBoxPct: { x: number; y: number; width: number; height: number } | undefined;
    let extraWordBoxesPct: Array<{ x: number; y: number; width: number; height: number }> | undefined;

    if (activePixelWitness) {
      imagePath = activePixelWitness.imagePath;
      imageCredit = activeMs?.imageCredit;
      manuscriptName = activeMs?.name || activePixelWitness.manuscriptName;
      manuscriptSiglum = activeMs?.siglum || activePixelWitness.siglum;
      manuscriptDate = activePixelWitness.dateDisplay || activeMs?.dateDisplay;
      manuscriptFolio = activePixelWitness.folio;

      const wordBoxesList: Array<{ x: number; y: number; width: number; height: number }> = [];
      for (let i = 0; i < activePixelWordIndices.length; i += 1) {
        const pxIdx = activePixelWordIndices[i];
        const wd = activePixelWitness.words[pxIdx];
        if (!wd) continue;
        const canonicalIdx = wd.idx ?? pxIdx;
        const wKey = `${activePixelWitness.manuscriptId}:${book.id}:${chapter}:${verse}:${canonicalIdx}`;
        const ovKey = getLocalBboxOverrideKey(
          book.id,
          chapter,
          verse,
          activePixelWitness.manuscriptId,
          pxIdx,
        );
        const fallbackPct = localBoxOverrides[ovKey]?.pct || wd.pct;
        const resolved = resolveWordBoxValidation(
          validationByKey[wKey],
          localUserVotes[wKey],
          fallbackPct,
          voterUid,
        );
        const effBox = i === 0 && isEditingBox && draftBoxPct ? draftBoxPct : resolved.box;
        if (effBox && effBox.w > 0 && effBox.h > 0) {
          wordBoxesList.push({ x: effBox.x, y: effBox.y, width: effBox.w, height: effBox.h });
        }
      }
      if (wordBoxesList.length > 0) {
        wordBoxPct = wordBoxesList[0];
        if (wordBoxesList.length > 1) {
          extraWordBoxesPct = wordBoxesList.slice(1);
        }
      }

      const vb = activePixelWitness.verseBoxPct;
      const vbCompact = Boolean(vb && vb.w > 0 && vb.h > 0 && vb.w <= 44 && vb.h <= 22);
      if (vbCompact && vb) {
        const padX = Math.max(vb.w * 0.14, 4);
        const padY = Math.max(vb.h * 0.25, 3);
        const cx = Math.max(0, vb.x - padX);
        const cy = Math.max(0, vb.y - padY);
        verseCropPct = {
          x: cx,
          y: cy,
          width: Math.min(100 - cx, vb.w + padX * 2),
          height: Math.min(100 - cy, vb.h + padY * 2),
        };
      } else if (wordBoxesList.length > 0) {
        // Multi-column or tall verse (e.g. 1 Tim 3:16 spanning Col. 2 -> Col. 3):
        // frame the column-local word cluster around the widest active word segment
        const anchor = wordBoxesList.reduce((best, cur) =>
          cur.width > best.width ? cur : best,
        );
        const anchorCx = anchor.x + anchor.width / 2;
        const anchorCy = anchor.y + anchor.height / 2;
        const nearby = activePixelWitness.words
          .flatMap((w) => getWordEntryBoxes(w).map((s) => s.pct))
          .filter(
            (b) =>
              b.w > 0 &&
              b.h > 0 &&
              Math.abs(b.x + b.w / 2 - anchorCx) <= 16 &&
              Math.abs(b.y + b.h / 2 - anchorCy) <= 10.5,
          );
        const clusterBoxes = [
          anchor,
          ...nearby.map((b) => ({ x: b.x, y: b.y, width: b.w, height: b.h })),
        ];
        let minX = 100;
        let minY = 100;
        let maxX = 0;
        let maxY = 0;
        for (const b of clusterBoxes) {
          minX = Math.min(minX, b.x);
          minY = Math.min(minY, b.y);
          maxX = Math.max(maxX, b.x + b.width);
          maxY = Math.max(maxY, b.y + b.height);
        }
        const cw = Math.max(1, maxX - minX);
        const ch = Math.max(1, maxY - minY);
        const padX = Math.max(cw * 0.16, 4);
        const padY = Math.max(ch * 0.18, 2.5);
        const cx = Math.max(0, minX - padX);
        const cy = Math.max(0, minY - padY);
        verseCropPct = {
          x: cx,
          y: cy,
          width: Math.min(100 - cx, cw + padX * 2),
          height: Math.min(100 - cy, ch + padY * 2),
        };
      } else if (vb && vb.w > 0 && vb.h > 0) {
        const padX = Math.max(vb.w * 0.14, 4);
        const padY = Math.max(vb.h * 0.25, 3);
        const cx = Math.max(0, vb.x - padX);
        const cy = Math.max(0, vb.y - padY);
        verseCropPct = {
          x: cx,
          y: cy,
          width: Math.min(100 - cx, vb.w + padX * 2),
          height: Math.min(100 - cy, vb.h + padY * 2),
        };
      }
    } else if (activeHighlight && activeRegion) {
      imagePath = activeHighlight.imagePath;
      imageCredit = activeHighlight.imageCredit;
      manuscriptFolio = activeHighlight.folioLabel;
      wordBoxPct = activeRegion.box;
      const cx = Math.max(0, activeRegion.box.x - 16);
      const cy = Math.max(0, activeRegion.box.y - 16);
      verseCropPct = {
        x: cx,
        y: cy,
        width: Math.min(100 - cx, activeRegion.box.width + 32),
        height: Math.min(100 - cy, activeRegion.box.height + 32),
      };
    } else if (resolvedPrimaryFolio) {
      imagePath = resolvedPrimaryFolio.imagePath;
      imageCredit = resolvedPrimaryFolio.imageCredit;
      manuscriptName = resolvedPrimaryFolio.manuscriptName;
      manuscriptDate = resolvedPrimaryFolio.dateDisplay;
      manuscriptFolio = `fol. ${resolvedPrimaryFolio.folio}`;
    }

    const shareOriginalWord = activePixelWord?.orig || activeWord?.orig || lexiconEntry?.lemma || '';
    const shareScrollLetters = activePixelWord?.fullAncient || activePixelWord?.ancient || activeWord?.ancient || '';
    const shareGloss = activePixelWord?.gloss || activeWord?.gloss || lexiconEntry?.shortDef || '';
    const shareHebrewBreakdown = lexiconIsHebrew
      ? analyzeHebrewWord({
          orig: shareOriginalWord,
          ancient: shareScrollLetters,
          surfaceTranslit: activeWord?.translit || activePixelWord?.translit || '',
          gloss: shareGloss,
          lexiconEntry,
        })
      : null;

    const sharePayload: VerseShareCardPayload = {
      kind: 'verse',
      bookName: displayBookName,
      bookId: book.id,
      chapter,
      verse,
      translationLabel: activeEnglishLabel,
      englishText: displayedEnglishText || `${displayBookName} ${chapter}:${verse}`,
      accentColor: pal.leather,
      goldColor: pal.gold,
      scrollLetters: shareScrollLetters,
      originalWord: shareOriginalWord,
      transliteration:
        shareHebrewBreakdown?.surfaceTranslit ||
        activeWord?.translit ||
        activePixelWord?.translit ||
        lexiconEntry?.translit,
      pronunciation: shareHebrewBreakdown?.surfacePronunciation || lexiconEntry?.pronunciation,
      partOfSpeech: lexiconEntry?.partOfSpeech,
      strongs: lexiconEntry?.strongs || canonicalActiveStrongs || undefined,
      gloss: shareGloss,
      shortDef: lexiconEntry?.shortDef,
      isHebrew: lexiconIsHebrew,
      manuscriptName,
      manuscriptSiglum,
      manuscriptDate,
      manuscriptFolio,
      imagePath,
      imageCredit,
      verseCropPct,
      wordBoxPct,
      extraWordBoxesPct,
      shareUrl,
    };

    onInspectStateChange({
      wordParam,
      witnessId: activeWitnessId,
      sharePayload,
    });
  }, [
    onInspectStateChange,
    book,
    chapter,
    verse,
    translationId,
    activeEnglishLabel,
    displayedEnglishText,
    activeWordIndex,
    columnWordStartOffset,
    allKeyWordItems.length,
    activeWord,
    activePixelWitness,
    activePixelWordIndices,
    activePixelWord,
    activeHighlight,
    activeRegion,
    resolvedPrimaryFolio,
    manuscriptsById,
    lexiconEntry,
    canonicalActiveStrongs,
    lexiconIsHebrew,
    isEditingBox,
    draftBoxPct,
    localBoxOverrides,
    validationByKey,
    localUserVotes,
    isResolvingWordTarget,
    pixelsLoading,
    initialWordParam,
    initialWordQuery,
    wordTargetNonce,
    initialWitnessId,
    deepLinkAppliedKey,
    primaryPixelWitnesses,
    sameLanguageExactHighlights,
    secondaryGreekLxxWitness,
  ]);

  type BboxDragHandle = 'move' | 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

  const startBboxDrag = (
    e: React.PointerEvent,
    handle: BboxDragHandle,
    initialBox: BboxRectPct,
  ) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (activePointersRef.current.size >= 2 || pinchStateRef.current) {
      return;
    }

    e.preventDefault();
    e.stopPropagation();
    const stageEl = zoomStageRef.current;
    if (!stageEl) return;

    const initialRect = stageEl.getBoundingClientRect();
    if (initialRect.width <= 0 || initialRect.height <= 0) return;

    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const start = { ...initialBox };
    bboxPreDragSnapshotRef.current = start;
    const minW = 1.2;
    const minH = 1.2;
    let cancelled = false;

    const onPointerMove = (ev: PointerEvent) => {
      if (cancelled) return;
      if (activePointersRef.current.size >= 2 || pinchStateRef.current) return;
      const liveStageEl = zoomStageRef.current;
      if (!liveStageEl) return;
      const stageRect = liveStageEl.getBoundingClientRect();
      if (stageRect.width <= 0 || stageRect.height <= 0) return;

      const dxPct = ((ev.clientX - startClientX) / stageRect.width) * 100;
      const dyPct = ((ev.clientY - startClientY) / stageRect.height) * 100;

      let { x, y, w, h } = start;
      if (handle === 'move') {
        x = Math.max(0, Math.min(100 - w, start.x + dxPct));
        y = Math.max(0, Math.min(100 - h, start.y + dyPct));
      } else {
        const right = start.x + start.w;
        const bottom = start.y + start.h;

        if (handle.includes('w')) {
          const nextX = Math.max(0, Math.min(right - minW, start.x + dxPct));
          w = right - nextX;
          x = nextX;
        }
        if (handle.includes('e')) {
          w = Math.max(minW, Math.min(100 - start.x, start.w + dxPct));
        }
        if (handle.includes('n')) {
          const nextY = Math.max(0, Math.min(bottom - minH, start.y + dyPct));
          h = bottom - nextY;
          y = nextY;
        }
        if (handle.includes('s')) {
          h = Math.max(minH, Math.min(100 - start.y, start.h + dyPct));
        }
      }

      setDraftBoxPct({
        x: Math.round(x * 100) / 100,
        y: Math.round(y * 100) / 100,
        w: Math.round(w * 100) / 100,
        h: Math.round(h * 100) / 100,
      });
    };

    const cleanup = () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      if (activeBboxDragRef.current === dragController) {
        activeBboxDragRef.current = null;
      }
    };

    const onPointerUp = () => {
      cleanup();
    };

    const dragController = {
      cancel: (restoreSnapshot: boolean) => {
        if (cancelled) return;
        cancelled = true;
        cleanup();
        if (restoreSnapshot && bboxPreDragSnapshotRef.current) {
          setDraftBoxPct({ ...bboxPreDragSnapshotRef.current });
        }
      },
    };
    activeBboxDragRef.current = dragController;

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
  };

  const renderZoomControlPill = () => (
    <div
      className="vsf-web-zoom-controls"
      data-testid="web-zoom-controls"
      title={t('vsf.zoomHint')}
      role="group"
      aria-label={t('vsf.zoomControls')}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        className="vsf-web-zoom-btn"
        data-testid="web-zoom-out-btn"
        onClick={() => stepFolioZoom(-0.5)}
        disabled={folioZoom <= 1.01}
        aria-label={t('vsf.zoomOutAria')}
        title={t('vsf.zoomOut')}
      >
        −
      </button>
      <span className="vsf-web-zoom-sep" aria-hidden="true">
        |
      </span>
      <span
        className="vsf-web-zoom-readout"
        data-testid="web-zoom-level"
        title={t('vsf.zoomHint')}
      >
        {folioZoom.toFixed(1)}×
      </span>
      <span className="vsf-web-zoom-sep" aria-hidden="true">
        |
      </span>
      <button
        type="button"
        className="vsf-web-zoom-btn"
        data-testid="web-zoom-in-btn"
        onClick={() => stepFolioZoom(0.5)}
        disabled={folioZoom >= 4.99}
        aria-label={t('vsf.zoomInAria')}
        title={t('vsf.zoomIn')}
      >
        +
      </button>
      <span className="vsf-web-zoom-sep" aria-hidden="true">
        |
      </span>
      <button
        type="button"
        className="vsf-web-zoom-btn is-reset"
        data-testid="web-zoom-reset-btn"
        onClick={resetFolioZoom}
        disabled={
          folioZoom <= 1.01 && Math.abs(folioPan.x) < 0.5 && Math.abs(folioPan.y) < 0.5
        }
        aria-label={t('vsf.zoomResetAria')}
        title={t('vsf.zoomResetTitle')}
      >
        {t('vsf.reset')}
      </button>
    </div>
  );

  const handleVoteWordBox = async (params: {
    witness: PixelWitnessEntry;
    wordIdx: number;
    wd: PixelWordEntry;
    baseBoxPct: BboxRectPct;
    verdict: UserVoteVerdict;
    proposedBoxPct?: BboxRectPct;
  }) => {
    const { witness, wordIdx, wd, baseBoxPct, verdict, proposedBoxPct } = params;
    const wordKey = `${witness.manuscriptId}:${book.id}:${chapter}:${verse}:${wordIdx}`;
    const clampedProposed =
      verdict === 'fix' && proposedBoxPct ? clampValidationBoxPct(proposedBoxPct) : undefined;

    setSubmittingVoteKey(wordKey);
    if (verdict === 'fix' || verdict === 'unreadable') {
      setFixSubmitting(true);
      setFixSubmitError(null);
    }

    const optimisticVote: LocalUserWordVote = {
      verdict,
      ...(clampedProposed ? { proposedBoxPct: clampedProposed, boxPct: clampedProposed } : {}),
      ts: Date.now(),
    };
    setLocalUserVotes(saveLocalUserVote(wordKey, optimisticVote));

    if (verdict === 'fix') {
      setIsEditingBox(false);
      setDraftBoxPct(null);
      setEditStartBoxPct(null);
      setFixJustSubmittedNote(t('vsf.toast.saved'));
    } else if (verdict === 'unreadable') {
      setIsEditingBox(false);
      setDraftBoxPct(null);
      setEditStartBoxPct(null);
      setFixJustSubmittedNote(
        t('vsf.toast.unreadable'),
      );
    } else {
      setFixJustSubmittedNote(null);
    }

    let engagementTracked = false;
    const fireEngagementEvent = () => {
      if (engagementTracked) return;
      engagementTracked = true;
      const engagementKey = verdict === 'fix' ? 'propose_mapping_fix' : 'validate_word';
      void trackEngagementEvent(engagementKey, {
        source: 'verse_inspector',
        verdict,
        wordKey,
        bookId: book.id,
        chapter,
        verse,
      });
    };

    try {
      const contributorName = getEffectiveContributorName(voterUid);
      const res = await submitWordValidationVote({
        wordKey,
        verdict,
        proposedBoxPct: clampedProposed,
        voterUid,
        contributorName,
        wordMeta: {
          wordKey,
          manuscriptId: witness.manuscriptId,
          manuscriptName: witness.manuscriptName,
          siglum: witness.siglum || '',
          dateDisplay: witness.dateDisplay || '',
          language: witness.language || scriptLanguage,
          folio: witness.folio || '',
          imagePath: witness.imagePath,
          imageWidth: witness.imageWidth || 1200,
          imageHeight: witness.imageHeight || 800,
          bookId: book.id,
          bookName: displayBookName,
          chapter,
          verse,
          wordIdx,
          origWord: wd.orig || `${displayBookName} ${chapter}:${verse}`,
          ancientWord: wd.fullAncient || wd.ancient || wd.orig || '',
          translit: wd.translit || '',
          gloss: wd.gloss || '',
          fullVerseEn: displayedEnglishText || '',
          englishPhrase: wd.englishPhraseMatch || '',
          precisionSource: witness.precision || 'ai',
          aiBoxPct: baseBoxPct,
        },
      });

      fireEngagementEvent();

      if (res?.ok) {
        setValidationByKey((prev) => {
          const existing = prev[wordKey];
          const nextEffectiveBox =
            res.validatedBoxPct ??
            res.displayBoxPct ??
            res.effectiveBoxPct ??
            clampedProposed ??
            existing?.effectiveBoxPct ??
            baseBoxPct;
          return {
            ...prev,
            [wordKey]: {
              wordKey,
              manuscriptId: witness.manuscriptId,
              wordIdx,
              status: res.status || existing?.status || 'pending_consensus',
              displayState: res.displayState ?? existing?.displayState,
              yesVotes: res.yesVotes ?? existing?.yesVotes,
              noVotes: res.noVotes ?? existing?.noVotes,
              damagedVotes: res.damagedVotes ?? existing?.damagedVotes,
              flagged:
                typeof res.flagged === 'boolean'
                  ? res.flagged
                  : verdict === 'down' || verdict === 'unreadable'
                    ? true
                    : existing?.flagged,
              validatedBy: res.validatedBy ?? existing?.validatedBy ?? null,
              aiBoxPct: res.aiBoxPct ?? existing?.aiBoxPct ?? baseBoxPct,
              validatedBoxPct: res.validatedBoxPct ?? existing?.validatedBoxPct ?? null,
              latestProposalBoxPct:
                res.latestProposalBoxPct ??
                clampedProposed ??
                existing?.latestProposalBoxPct ??
                null,
              displayBoxPct: res.displayBoxPct ?? nextEffectiveBox,
              effectiveBoxPct: nextEffectiveBox,
              proposedByName: res.proposedByName ?? existing?.proposedByName ?? null,
              proposedByUid: res.proposedByUid ?? existing?.proposedByUid ?? null,
              confirmedByNames: res.confirmedByNames ?? existing?.confirmedByNames ?? [],
              needsSecondWitness: res.needsSecondWitness ?? existing?.needsSecondWitness ?? false,
              neuralConfidence: res.neuralConfidence ?? existing?.neuralConfidence ?? null,
              moeTier: res.moeTier ?? existing?.moeTier ?? null,
              exceptionReason: res.exceptionReason ?? existing?.exceptionReason ?? null,
              spixWordId: res.spixWordId ?? existing?.spixWordId ?? null,
              alignerMethod: res.alignerMethod ?? existing?.alignerMethod ?? null,
              userVerdict: res.userVerdict ?? verdict,
              userProposedBoxPct:
                res.userProposedBoxPct ?? clampedProposed ?? existing?.userProposedBoxPct ?? null,
            },
          };
        });
      }
    } catch {
      // Graceful offline fallback: optimistic local state remains preserved
      fireEngagementEvent();
    } finally {
      setSubmittingVoteKey((curr) => (curr === wordKey ? null : curr));
      if (verdict === 'fix' || verdict === 'unreadable') {
        setFixSubmitting(false);
      }
    }
  };

  // Unified compact Word + Pronunciation + Definition block displayed directly below the Stroke Loupe
  const renderLoupeWordStudy = (opts: {
    scrollLetters: string;
    originalForm: string;
    gloss: string;
    isGreek: boolean;
    noteText?: string | null;
    manuscriptId?: string | null;
    language?: string | null;
  }) => {
    const strongsLabel = lexiconEntry?.strongs || canonicalActiveStrongs || '';
    const partOfSpeech = lexiconEntry?.partOfSpeech || '';
    const shortDef = lexiconEntry?.shortDef || '';
    const glossDisplay = opts.gloss || activeWord?.gloss || '';
    const surfaceTranslitRaw = activeWord?.translit || activePixelWord?.translit || '';
    const hebrewBreakdown = !opts.isGreek
      ? analyzeHebrewWord({
          orig: opts.originalForm || lexiconEntry?.lemma || '',
          ancient: opts.scrollLetters || '',
          surfaceTranslit: surfaceTranslitRaw,
          gloss: glossDisplay,
          lexiconEntry,
        })
      : null;
    const translit =
      hebrewBreakdown?.surfaceTranslit ||
      surfaceTranslitRaw ||
      lexiconEntry?.translit ||
      '';
    const pronunciation =
      hebrewBreakdown?.surfacePronunciation || lexiconEntry?.pronunciation || '';
    const showHebrewBreakdown = Boolean(
      hebrewBreakdown &&
        (hebrewBreakdown.segments.length > 0 ||
          hebrewBreakdown.grammarTags.length > 0 ||
          hebrewBreakdown.derivation),
    );
    const rawWordInsights = getWordInsights({
      strongs: strongsLabel || activeStrongsCode,
      originalWord: opts.originalForm || lexiconEntry?.lemma || null,
      ancientWord: opts.scrollLetters || null,
      gloss: glossDisplay || null,
      manuscriptId: opts.manuscriptId ?? null,
      language: opts.language ?? (opts.isGreek ? 'Greek' : 'Hebrew'),
    });
    const wordInsights =
      rawWordInsights && lang === 'es' && insightsEs
        ? {
            ...rawWordInsights,
            scribalNotes: rawWordInsights.scribalNotes.map((note) => {
              const esNote = insightsEs.wordInsights.scribalNotes[note.id];
              if (!esNote) return note;
              return {
                ...note,
                badge: esNote.badge || note.badge,
                title: esNote.title || note.title,
                body: esNote.body || note.body,
                highlightForms: esNote.highlightForms ?? note.highlightForms,
              };
            }),
            wordFamily: rawWordInsights.wordFamily
              ? (() => {
                  const fam = rawWordInsights.wordFamily;
                  const esFam = insightsEs.wordInsights.wordFamilies[fam.id];
                  if (!esFam) return fam;
                  return {
                    ...fam,
                    title: esFam.title || fam.title,
                    badge: esFam.badge || fam.badge,
                    summary: esFam.summary || fam.summary,
                    relatedWords: fam.relatedWords.map((rw) => {
                      const esRw = esFam.relatedWords?.[rw.strongs];
                      if (!esRw) return rw;
                      return {
                        ...rw,
                        englishLabel: esRw.englishLabel || rw.englishLabel,
                        nuance: esRw.nuance || rw.nuance,
                      };
                    }),
                  };
                })()
              : null,
          }
        : rawWordInsights;

    return (
      <div className="vsf-loupe-word-study" data-testid="vsf-loupe-word-study">
        <div className="vsf-loupe-study-top">
          <div className="vsf-loupe-study-col">
            <span className="vsf-loupe-metric-label">{t('vsf.loupe.letters')}</span>
            <span
              className={`vsf-loupe-ancient-display ${opts.isGreek ? 'is-greek' : 'is-hebrew'}`}
            >
              {opts.scrollLetters || '—'}
            </span>
          </div>
          <div className="vsf-loupe-study-col">
            <span className="vsf-loupe-metric-label">{t('vsf.loupe.word')}</span>
            <div className="vsf-loupe-word-line">
              <span
                className={`vsf-loupe-modern-display ${opts.isGreek ? 'is-greek' : 'is-hebrew'}`}
              >
                {opts.originalForm || lexiconEntry?.lemma || '—'}
              </span>
              {strongsLabel && <span className="vsf-loupe-strongs-pill">{strongsLabel}</span>}
            </div>
            {(translit || pronunciation) && (
              <div className="vsf-loupe-pronunciation" data-testid="vsf-loupe-pronunciation">
                <span>{translit}</span>
                {pronunciation && <span className="vsf-loupe-phonetic">/{pronunciation}/</span>}
                {partOfSpeech && <span className="vsf-loupe-pos">· {partOfSpeech}</span>}
              </div>
            )}
          </div>
        </div>

        {showHebrewBreakdown && hebrewBreakdown && (
          <div className="vsf-hebrew-breakdown" data-testid="vsf-hebrew-breakdown">
            <div className="vsf-morph-header">
              <span className="vsf-loupe-metric-label">{t('vsf.loupe.breakdown')}</span>
              {hebrewBreakdown.grammarTags.length > 0 && (
                <div className="vsf-morph-tags">
                  {hebrewBreakdown.grammarTags.map((tag) => (
                    <span key={tag} className="vsf-morph-tag">
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
            {hebrewBreakdown.segments.length > 0 && (
              <div className="vsf-morph-segments">
                {hebrewBreakdown.segments.map((seg, idx) => (
                  <React.Fragment key={`${seg.role}-${seg.hebrew}-${idx}`}>
                    {idx > 0 && (
                      <span className="vsf-morph-plus" aria-hidden="true">
                        +
                      </span>
                    )}
                    <div className={`vsf-morph-seg is-${seg.role}`}>
                      <div className="vsf-morph-seg-top">
                        <span className="vsf-morph-seg-heb">{seg.hebrew}</span>
                        {seg.translit && (
                          <span className="vsf-morph-seg-translit">{seg.translit}</span>
                        )}
                      </div>
                      <span className="vsf-morph-seg-label">{seg.label}</span>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            )}
            {hebrewBreakdown.derivation && (
              <p className="vsf-morph-derivation">
                <strong>{t('vsf.loupe.derivation')}:</strong> {hebrewBreakdown.derivation}
              </p>
            )}
          </div>
        )}

        <div className="vsf-loupe-def-block" data-testid="vsf-loupe-definition">
          <div className="vsf-loupe-def-head">
            <span className="vsf-loupe-gloss">
              “{glossDisplay || shortDef || '—'}”
            </span>
            <div className="vsf-loupe-def-actions">
              {onXRayStrongs && strongsLabel && (
                <button
                  type="button"
                  className="vsf-inline-text-btn vsf-loupe-xray-btn"
                  data-testid="vsf-shortcut-xray"
                  onClick={() =>
                    onXRayStrongs(strongsLabel, opts.originalForm || glossDisplay)
                  }
                  title={t('vsf.xrayTitle', { s: strongsLabel })}
                >
                  <Search size={11} />
                  <span>{t('vsf.xray')}</span>
                </button>
              )}
              <button
                type="button"
                className="vsf-inline-text-btn"
                data-testid="vsf-shortcut-lexicon"
                onClick={() =>
                  setActiveBookshelfSourceId(lexiconIsHebrew ? 'hebrew-lexicon' : 'greek-lexicon')
                }
              >
                Lexicon →
              </button>
            </div>
          </div>
          {lexiconLoading && canonicalActiveStrongs && !lexiconEntry ? (
            <p className="vsf-linear-note-line">Loading definition for {canonicalActiveStrongs}…</p>
          ) : (
            <>
              {shortDef && shortDef.toLowerCase() !== glossDisplay.toLowerCase() && (
                <p className="vsf-loupe-short-def">{shortDef}</p>
              )}
              {visibleFullDef && (
                <p className="vsf-loupe-full-def">
                  {expandedLexiconDef ? fullDefText : `${fullDefText.slice(0, 140).trimEnd()}${fullDefText.length > 140 ? '…' : ''}`}{' '}
                  {fullDefText.length > 140 && (
                    <button
                      type="button"
                      className="vsf-lexicon-toggle"
                      onClick={() => setExpandedLexiconDef((prev) => !prev)}
                    >
                      {expandedLexiconDef ? 'Less' : 'More'}
                    </button>
                  )}
                </p>
              )}
            </>
          )}
          {opts.noteText && <p className="vsf-loupe-guide-line">{opts.noteText}</p>}
        </div>

        {wordInsights && (
          <section
            className="vsf-word-insights"
            data-testid="web-word-insights"
            aria-label={t('vsf.insightsAria')}
          >
            <div className="vsf-word-insights-header">
              <Sparkles size={12} aria-hidden="true" />
              <span>{t('vsf.insights')}</span>
            </div>

            {wordInsights.scribalNotes.length > 0 && (
              <div className="vsf-insights-notes-list">
                {wordInsights.scribalNotes.map((note) => (
                  <div
                    key={note.id}
                    className={`vsf-insight-note-card is-${note.category}`}
                    data-testid={`web-scribal-note-${note.id}`}
                  >
                    <div className="vsf-insight-note-head">
                      <span className="vsf-insight-badge">{note.badge}</span>
                      {note.highlightForms && note.highlightForms.length > 0 && (
                        <div className="vsf-insight-forms">
                          {note.highlightForms.slice(0, 4).map((form) => (
                            <span key={form} className="vsf-insight-form-pill">
                              {form}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <h4 className="vsf-insight-note-title">{note.title}</h4>
                    <p className="vsf-insight-note-body">{note.body}</p>
                  </div>
                ))}
              </div>
            )}

            {wordInsights.wordFamily && (
              <div
                className="vsf-insight-family-card"
                data-testid={`web-word-family-${wordInsights.wordFamily.id}`}
              >
                <div className="vsf-insight-family-head">
                  <span className="vsf-insight-badge is-family">
                    {wordInsights.wordFamily.badge}
                  </span>
                  <span className="vsf-insight-family-title">
                    {wordInsights.wordFamily.title}
                  </span>
                </div>
                <p className="vsf-insight-family-summary">{wordInsights.wordFamily.summary}</p>
                <div
                  className="vsf-related-words-row"
                  role="group"
                  aria-label={t('vsf.searchFamily', { title: wordInsights.wordFamily.title })}
                >
                  {wordInsights.wordFamily.relatedWords.map((rel) => {
                    const isCurrent =
                      Boolean(wordInsights.matchedStrongs) &&
                      rel.strongs === wordInsights.matchedStrongs;
                    return (
                      <button
                        key={rel.strongs}
                        type="button"
                        className={`vsf-related-word-chip${isCurrent ? ' is-current' : ''}`}
                        data-testid="web-related-word-chip"
                        data-strongs={rel.strongs}
                        onClick={() => {
                          onXRayStrongs?.(
                            rel.searchTerm || rel.strongs,
                            `${rel.lemma} (${rel.englishLabel})`,
                          );
                        }}
                        title={`${rel.nuance} — Search ${rel.strongs} in Concordance`}
                      >
                        <span
                          className={`vsf-related-chip-lemma ${
                            rel.language === 'Hebrew' ? 'is-hebrew' : 'is-greek'
                          }`}
                        >
                          {rel.lemma}
                        </span>
                        <span className="vsf-related-chip-text">
                          {rel.translit} ({rel.englishLabel})
                        </span>
                        <Search
                          size={11}
                          className="vsf-related-chip-icon"
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        )}
      </div>
    );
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
      <div className="vsf-folio-switcher" role="tablist" aria-label={t('vsf.witnessesAria')}>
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
                  <span>
                    {priorityBadge ? '★ ' : ''}
                    {formatPixelWitnessTabLabel(pw, folioMs)}
                  </span>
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
                  <span>
                    {priorityBadge ? '★ ' : ''}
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
            <span>
              {isOT
                ? `Leningrad Codex (${resolvedPrimaryFolio.dateDisplay})`
                : `${resolvedPrimaryFolio.manuscriptName} (${resolvedPrimaryFolio.dateDisplay})`}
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
          className={`vsf-linear-qumran-card ${kindClass}`}
          aria-label={t('vsf.qumranPhotoAria')}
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
              aria-label={t('vsf.enlargeQumran', { name: ems.name, siglum: ems.siglum })}
            >
              <img
                src={assetUrl(ems.imagePath)}
                alt={`${ems.name} (${ems.siglum}) — authentic Qumran Dead Sea Scroll photograph attesting ${displayBookName} ${chapter}:${verse}`}
                className="vsf-qumran-photo-img"
                data-testid="vsf-qumran-priority-img"
                loading="eager"
              />
            </button>
            <figcaption className="vsf-qumran-photo-caption">
              Archival photo of {shortSiglum} (paired with {baselineName} exact-pixel folio below)
              {ems.imageCredit ? ` · ${ems.imageCredit}` : ''}
            </figcaption>
          </figure>

          <div className="vsf-qumran-card-content">
            <div className="vsf-linear-kicker" data-testid="vsf-earliest-age-chip">
              ★ {badge?.shortTag || t('vsf.deadSeaScroll')} · {shortSiglum}
              {caveBadge ? ` · ${caveBadge}` : ''} · {ems.dateDisplay}
              {ageAdvantage ? ` · ${ageAdvantage}` : ''}
            </div>

            <h4 className="vsf-earliest-banner-title">
              {ems.name} — Attests {displayBookName} {chapter}:{verse}
            </h4>

            <p className="vsf-earliest-banner-note">
              {conciseNote} Preserves {displayBookName}: <strong>{coverageSummary}</strong> ({ems.language} · {ems.script}).
            </p>

            {otherEarlyWitnesses.length > 0 && (
              <div className="vsf-linear-inline-links">
                <span>{t('vsf.alsoAttested')}</span>
                {otherEarlyWitnesses.map((other, idx) => (
                  <React.Fragment key={other.id}>
                    {idx > 0 && <span aria-hidden="true">·</span>}
                    <button
                      type="button"
                      className="vsf-inline-text-btn"
                      onClick={() =>
                        isQumranManuscript(other) && other.imagePath
                          ? setEnlargedQumranManuscript(other)
                          : setActiveBookshelfSourceId(other.id)
                      }
                    >
                      {other.siglum.split('(')[0].trim()} ({other.dateDisplay})
                    </button>
                  </React.Fragment>
                ))}
              </div>
            )}

            <div className="vsf-linear-actions">
              <button
                type="button"
                className="vsf-inline-action-link"
                data-testid="vsf-qumran-enlarge-btn"
                onClick={() => setEnlargedQumranManuscript(ems)}
              >
                <Maximize2 size={13} aria-hidden="true" />
                <span>{t('vsf.enlargePhoto')}</span>
              </button>
              <button
                type="button"
                className="vsf-inline-action-link"
                data-testid="vsf-earliest-modal-btn"
                onClick={() => setActiveBookshelfSourceId(ems.id)}
              >
                <span>Read {shortSiglum} history</span>
                <ArrowUpRight size={13} aria-hidden="true" />
              </button>
            </div>
          </div>
        </aside>
      );
    }

    return (
      <aside
        className={`vsf-linear-callout ${kindClass}`}
        aria-label={t('vsf.earliestNotice')}
        data-testid="vsf-earliest-surviving-banner"
        data-qumran-photo="false"
      >
        <div className="vsf-linear-callout-main">
          <div className="vsf-linear-callout-line">
            <strong>
              Oldest known witness: {ems.name} ({shortSiglum}, {ems.dateDisplay})
            </strong>
            {caveBadge ? ` · ${caveBadge}` : ''}
            {ageAdvantage ? ` · ${ageAdvantage}` : ''}
          </div>
          <p className="vsf-earliest-banner-note">{conciseNote}</p>
        </div>

        <div className="vsf-linear-callout-actions">
          {isQumranManuscript(ems) && !ems.imagePath && ems.sourceUrl && (
            <a
              href={ems.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="vsf-qumran-iaa-link"
              data-testid="vsf-qumran-iaa-link"
              title={t('vsf.iaaTitle', { name: ems.name, siglum: ems.siglum })}
            >
              <ExternalLink size={13} aria-hidden="true" />
              <span>{t('vsf.iaaPhoto')}</span>
            </a>
          )}
          <button
            type="button"
            className="vsf-inline-action-link"
            data-testid="vsf-earliest-modal-btn"
            onClick={() => setActiveBookshelfSourceId(ems.id)}
          >
            <span>{t('vsf.sourceDetails')}</span>
            <ArrowUpRight size={13} aria-hidden="true" />
          </button>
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
          <strong>{t('vsf.textualNote')}</strong> {t('vsf.omittedPre', { ref: `${displayBookName} ${chapter}:${verse}` })}{' '}
          <strong>{names}</strong> {t('vsf.omittedPost')}
        </span>
      </div>
    );
  };

  const openCodexFullFolio = (codexId: SupportedCodexId, folio: string) => {
    const globalWordIdx =
      allKeyWordItems.length > 0 ? columnWordStartOffset + activeWordIndex : undefined;
    const payload: CodexFolioPivotPayload = {
      codexId,
      initialFolio: folio,
      initialVerse: {
        bookId: book.id,
        chapter,
        verse,
        ...(globalWordIdx !== undefined && globalWordIdx >= 0
          ? { wordIndex: globalWordIdx }
          : {}),
      },
      originLabel: `${book.name} ${chapter}:${verse}`,
    };
    if (onOpenCodexFolio) {
      onOpenCodexFolio(payload);
    } else if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent<CodexFolioPivotPayload>(CODEX_FOLIO_PIVOT_EVENT, { detail: payload }),
      );
    }
  };

  const renderReadFullFolioBtn = (
    manuscriptId?: string | null,
    rawFolioOrLabel?: string | null,
  ) => {
    const target = extractCodexFolio(manuscriptId, rawFolioOrLabel);
    if (!target) return null;
    return (
      <button
        type="button"
        className="vsf-codex-pivot-btn"
        data-testid="rps-open-codex-folio-btn"
        onClick={() => openCodexFullFolio(target.codexId, target.folio)}
        title={`Open continuous folio ${target.folio} in Codex Reader`}
      >
        <BookOpen size={13} aria-hidden="true" />
        <span>Read Full Folio ({target.folio})</span>
        <ArrowRight size={13} aria-hidden="true" />
      </button>
    );
  };

  // =========================================================================
  // WAVE 6 + ABOVE-THE-FOLD PIXEL STAGE & CONTRIBUTOR BBOX FIXER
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

    // Use persisted/validated boxes for steady zoom framing (not in-flight drag box)
    const steadyCropWitness: PixelWitnessEntry = {
      ...witness,
      words: witness.words.map((wd, idx) => {
        const canonicalIdx = wd.idx ?? idx;
        const wKey = `${witness.manuscriptId}:${book.id}:${chapter}:${verse}:${canonicalIdx}`;
        const ovKey = getLocalBboxOverrideKey(book.id, chapter, verse, witness.manuscriptId, idx);
        const fallbackPct = localBoxOverrides[ovKey]?.pct || wd.pct;
        const resolved = resolveWordBoxValidation(
          validationByKey[wKey],
          localUserVotes[wKey],
          fallbackPct,
          voterUid,
          { status: wd.status, alignerMethod: wd.alignerMethod, confidence: wd.confidence, precision: witness.precision },
        );
        return resolved.box === wd.pct ? wd : { ...wd, pct: resolved.box };
      }),
    };
    const crop = computeZoomCropGeometry(steadyCropWitness, activePixelWordIndices, imgAspect);

    const activeSet = new Set(activePixelWordIndices);
    const firstActiveIdx = activePixelWordIndices[0];
    const activeEditWordIdx =
      selectedSplitTarget && activeSet.has(selectedSplitTarget.wordIdx)
        ? selectedSplitTarget.wordIdx
        : firstActiveIdx;
    const primaryWd =
      activeEditWordIdx !== undefined
        ? (witness.words[activeEditWordIdx] ?? activePixelWord)
        : activePixelWord;
    const primaryWordIdx =
      primaryWd && activeEditWordIdx !== undefined ? (primaryWd.idx ?? activeEditWordIdx) : undefined;
    const primaryWordKey =
      primaryWordIdx !== undefined
        ? `${witness.manuscriptId}:${book.id}:${chapter}:${verse}:${primaryWordIdx}`
        : null;
    const primaryOverrideKey =
      activeEditWordIdx !== undefined
        ? getLocalBboxOverrideKey(book.id, chapter, verse, witness.manuscriptId, activeEditWordIdx)
        : '';
    const savedLocalOverride = primaryOverrideKey ? localBoxOverrides[primaryOverrideKey]?.pct : undefined;
    const primarySegs = primaryWd ? getWordEntryBoxes(primaryWd) : [];
    const activeEditSegIdx =
      selectedSplitTarget &&
      selectedSplitTarget.wordIdx === activeEditWordIdx &&
      selectedSplitTarget.segIdx >= 0 &&
      selectedSplitTarget.segIdx < primarySegs.length
        ? selectedSplitTarget.segIdx
        : 0;

    const primaryOriginalBox: BboxRectPct | null = primaryWd
      ? (() => {
          const segTarget = primarySegs[activeEditSegIdx] ?? primarySegs[0];
          return segTarget?.pct && segTarget.pct.w > 0 ? { ...segTarget.pct } : null;
        })()
      : null;

    const primaryResolvedValidation =
      primaryOriginalBox && primaryWordKey
        ? resolveWordBoxValidation(
            validationByKey[primaryWordKey],
            localUserVotes[primaryWordKey],
            savedLocalOverride || primaryOriginalBox,
            voterUid,
            primaryWd
              ? { status: primaryWd.status, alignerMethod: primaryWd.alignerMethod, confidence: primaryWd.confidence, precision: witness.precision }
              : undefined,
          )
        : null;

    // Collect unconfirmed Kraken-flagged words in this verse for quick 1-click contextual triage
    const needsReviewWordIndices: number[] = [];
    witness.words.forEach((wd, wIdx) => {
      if (wd.status !== 'needs_review') return;
      const canonicalIdx = wd.idx ?? wIdx;
      const wKey = `${witness.manuscriptId}:${book.id}:${chapter}:${verse}:${canonicalIdx}`;
      const res = resolveWordBoxValidation(
        validationByKey[wKey],
        localUserVotes[wKey],
        wd.pct,
        voterUid,
        { status: wd.status, alignerMethod: wd.alignerMethod, confidence: wd.confidence, precision: witness.precision },
      );
      if (res.state === 'flagged') needsReviewWordIndices.push(wIdx);
    });

    // Collect active boxes (applying 5-state validated/proposed box or live drag draft)
    const activeBoxList: Array<{ wordIdx: number; segIdx: number; word: PixelWordEntry; pct: PixelBox }> = [];
    for (const idx of activePixelWordIndices) {
      const wd = witness.words[idx];
      if (!wd) continue;
      const canonicalIdx = wd.idx ?? idx;
      const wKey = `${witness.manuscriptId}:${book.id}:${chapter}:${verse}:${canonicalIdx}`;
      const ovKey = getLocalBboxOverrideKey(book.id, chapter, verse, witness.manuscriptId, idx);
      const ovPct = localBoxOverrides[ovKey]?.pct;
      const segs = getWordEntryBoxes(wd);
      segs.forEach((seg, sIdx) => {
        const fallbackSegPct = sIdx === 0 && ovPct ? ovPct : seg.pct;
        const resolvedSeg =
          sIdx === 0
            ? resolveWordBoxValidation(
                validationByKey[wKey],
                localUserVotes[wKey],
                fallbackSegPct,
                voterUid,
                { status: wd.status, alignerMethod: wd.alignerMethod, confidence: wd.confidence, precision: witness.precision },
              )
            : null;
        const effPct =
          idx === activeEditWordIdx && sIdx === activeEditSegIdx && isEditingBox && draftBoxPct
            ? draftBoxPct
            : resolvedSeg
              ? resolvedSeg.box
              : fallbackSegPct;
        if (effPct && effPct.w > 0 && effPct.h > 0) {
          activeBoxList.push({ wordIdx: idx, segIdx: sIdx, word: wd, pct: effPct });
        }
      });
    }

    const activeEditableBox: BboxRectPct | null =
      (isEditingBox && draftBoxPct) ||
      primaryResolvedValidation?.box ||
      savedLocalOverride ||
      primaryOriginalBox;

    const selectedActiveBox =
      selectedSplitTarget && activeSet.has(selectedSplitTarget.wordIdx)
        ? activeBoxList.find(
            (b) => b.wordIdx === selectedSplitTarget.wordIdx && b.segIdx === activeEditSegIdx,
          ) ?? null
        : null;

    const widestActiveBox =
      selectedActiveBox ??
      (activeBoxList.length > 0
        ? activeBoxList.reduce((best, cur) => (cur.pct.w > best.pct.w ? cur : best))
        : null);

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
    const loupe = computeLoupeGeometry(loupeFocusBox, imgAspect, 16 / 7.5);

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

    const formattedAncient = formatManuscriptWordScript(
      displayAncient,
      witness.manuscriptId,
      witness.language,
    );

    const displayTagLabel = primaryWd
      ? `${formatManuscriptWordScript(
          primaryWd.fullAncient || primaryWd.ancient,
          witness.manuscriptId,
          witness.language,
        )}${primaryWd.strongs ? ` · ${primaryWd.strongs}` : ''}`
      : '';

    const baselineEditBox = editStartBoxPct ?? primaryOriginalBox;
    const hasDraftChanges = Boolean(
      isEditingBox &&
        draftBoxPct &&
        baselineEditBox &&
        (Math.abs(draftBoxPct.x - baselineEditBox.x) > 0.05 ||
          Math.abs(draftBoxPct.y - baselineEditBox.y) > 0.05 ||
          Math.abs(draftBoxPct.w - baselineEditBox.w) > 0.05 ||
          Math.abs(draftBoxPct.h - baselineEditBox.h) > 0.05),
    );

    const loupeNoteText = primaryWd?.letterGuide
      ? primaryWd.letterGuide
      : isSplitAcrossLines
        ? t('vsf.wraps', { a: splitLines[0], b: splitLines[splitLines.length - 1] })
        : primaryWd
          ? `${witness.folio}, col. ${witness.column}${primaryWd.line ? `, line ${primaryWd.line}` : ''}.`
          : null;

    return (
      <section
        className="vsf-linear-section vsf-pixels-primary-section"
        aria-label={t('vsf.pixelViewer')}
        data-testid="vsf-pixels-section"
      >
        {/* Ultra-compact single-row Witness Header + Witness Switcher */}
        <div className="vsf-compact-witness-bar">
          <div className="vsf-compact-witness-meta">
            <span className="vsf-compact-priority-pill" data-testid="vsf-active-priority-badge">
              {isSecondaryLxxView && secondaryGreekLxxWitness
                ? secondaryGreekLxxWitness.tabLabel
                : priorityBadge
                  ? `★ ${priorityBadge.badgeText}${ageComparisonLabel ? ` · ${ageComparisonLabel}` : ''}`
                  : witness.precision === 'hand-verified-word'
                    ? '★ Hand-Verified Pixels'
                    : witness.precision === 'kraken-ctc-verified'
                      ? '✦ Kraken Neural CTC Pixels'
                      : 'Word-Exact Pixels'}
            </span>
            <strong className="vsf-compact-ms-name">
              {ms ? `${ms.name} (${ms.siglum})` : witness.manuscriptName}
            </strong>
            <span className="vsf-compact-ms-sub">
              Col. {witness.column}, L.{witness.lineStart}
              {witness.lineEnd !== witness.lineStart ? `–${witness.lineEnd}` : ''} · {witness.dateDisplay}
              {ms && traditionMeta && onSelectTradition ? (
                <>
                  {' · '}
                  <button
                    type="button"
                    className="vsf-inline-text-btn"
                    onClick={() => onSelectTradition(ms.tradition)}
                  >
                    {localizeTradition(ms.tradition, lang)}
                  </button>
                </>
              ) : null}
            </span>
          </div>
          {renderWitnessSwitcher()}
        </div>

        {renderOmissionNotice()}

        {!isSecondaryLxxView && additionalQumranWitnesses.length > 0 && (
          <div className="vsf-linear-inline-links" role="note">
            <span>{t('vsf.addlQumran')}</span>
            {additionalQumranWitnesses.map((qms, idx) => (
              <React.Fragment key={qms.id}>
                {idx > 0 && <span aria-hidden="true">·</span>}
                <button
                  type="button"
                  className="vsf-inline-text-btn"
                  onClick={() =>
                    qms.imagePath
                      ? setEnlargedQumranManuscript(qms)
                      : setActiveBookshelfSourceId(qms.id)
                  }
                >
                  {qms.siglum.split('(')[0].trim()} ({qms.dateDisplay})
                </button>
              </React.Fragment>
            ))}
          </div>
        )}

        {isSecondaryLxxView && (
          <p className="vsf-linear-note-line" role="note">
            {t('vsf.lxxNote')}
          </p>
        )}

        <div className="vsf-viewer-grid vsf-viewer-grid-compact" data-testid="vsf-pixels-viewer">
          {/* Left: Zoomed Scroll Text (default) OR Full Folio Page */}
          <div className="vsf-scroll-stage">
            <div className="vsf-scroll-toolbar">
              <div className="vsf-view-mode-toggle" role="group" aria-label={t('vsf.viewMode')}>
                <button
                  type="button"
                  className={`vsf-view-mode-btn ${viewMode === 'zoomed' ? 'is-active' : ''}`}
                  onClick={() => setViewMode('zoomed')}
                  aria-pressed={viewMode === 'zoomed'}
                >
                  <ZoomIn size={13} />
                  <span>{t('vsf.zoomedScroll')}</span>
                </button>
                <button
                  type="button"
                  className={`vsf-view-mode-btn ${viewMode === 'full' ? 'is-active' : ''}`}
                  onClick={() => {
                    setViewMode('full');
                    setIsEditingBox(false);
                  }}
                  aria-pressed={viewMode === 'full'}
                >
                  <Maximize2 size={13} />
                  <span>{t('vsf.fullFolio')}</span>
                </button>
              </div>

              {activeWitnessColumns.length > 1 && (
                <div
                  className="vsf-col-selector"
                  role="group"
                  aria-label={t('vsf.colContinuation')}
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
                        title={t('vsf.viewCol', { folio: colWitness.folio, n: colWitness.words.length })}
                      >
                        {colWitness.folio}
                      </button>
                    );
                  })}
                </div>
              )}

              {renderReadFullFolioBtn(witness.manuscriptId, witness.folio)}
            </div>

            {isSplitAcrossLines && (
              <div
                className="vsf-multiline-split-badge"
                data-testid="vsf-multiline-split-badge"
                role="note"
              >
                <span className="vsf-multiline-split-dot" aria-hidden="true" />
                <span>
                  {splitLines.length === 2
                    ? 'Split across 2 lines — dotted line links both halves of this word'
                    : `Split across ${splitLines.length} lines — dotted line links all parts of this word`}
                </span>
                <span className="vsf-multiline-split-lines">
                  L.{splitLines.join(' → ')}
                </span>
              </div>
            )}

            {viewMode === 'zoomed' ? (
              <div className={`vsf-zoom-crop-frame ${isEditingBox ? 'is-editing-box' : ''}`}>
                <div
                  ref={attachFolioViewportRef}
                  className={`vsf-zoom-crop-viewport vsf-panzoom-viewport${folioZoom > 1.02 ? ' is-zoomed' : ''}${isFolioPanning ? ' is-panning' : ''}`}
                  data-testid="web-folio-viewport"
                  style={{ aspectRatio: `${crop.cropAspect}` }}
                  onPointerDownCapture={handleViewportPointerDownCapture}
                  onClickCapture={handleViewportClickCapture}
                >
                  <div
                    className={`vsf-panzoom-layer${isFolioPanning ? ' is-interacting' : ''}`}
                    style={
                      {
                        transform: `translate3d(${folioPan.x}px, ${folioPan.y}px, 0) scale(${folioZoom})`,
                        '--vsf-handle-scale': Math.pow(folioZoom, 0.75),
                      } as React.CSSProperties
                    }
                  >
                    <div
                      ref={zoomStageRef}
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
                        alt={`${witness.manuscriptName} ${witness.folio} zoomed to ${displayBookName} ${chapter}:${verse}`}
                        className="vsf-zoom-crop-img"
                        draggable={false}
                        onLoad={(e) => handleImageLoad(witness.imagePath, e)}
                      />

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

                      {activeBoxList.length >= 2 && (
                        <svg
                          className="vsf-zoom-connector-svg"
                          viewBox="0 0 100 100"
                          preserveAspectRatio="none"
                          aria-hidden="true"
                          style={{ pointerEvents: 'none' }}
                        >
                          {activeBoxList.slice(0, -1).map((segBox, segConnIdx) => {
                            const nextBox = activeBoxList[segConnIdx + 1];
                            return (
                              <line
                                key={`conn-${segConnIdx}`}
                                x1={segBox.pct.x + segBox.pct.w / 2}
                                y1={segBox.pct.y + segBox.pct.h / 2}
                                x2={nextBox.pct.x + nextBox.pct.w / 2}
                                y2={nextBox.pct.y + nextBox.pct.h / 2}
                                stroke="#ffd56b"
                                strokeWidth="0.24"
                                strokeDasharray="0.55 0.4"
                                strokeOpacity="0.92"
                                style={{ pointerEvents: 'none' }}
                              />
                            );
                          })}
                        </svg>
                      )}

                      {witness.words.map((wd, wIdx) => {
                        const isActive = activeSet.has(wIdx);
                        const isPrimaryDisplay = isActive && wIdx === activeEditWordIdx;
                        const canonicalIdx = wd.idx ?? wIdx;
                        const wKey = `${witness.manuscriptId}:${book.id}:${chapter}:${verse}:${canonicalIdx}`;
                        const ovKey = getLocalBboxOverrideKey(
                          book.id,
                          chapter,
                          verse,
                          witness.manuscriptId,
                          wIdx,
                        );
                        const ovPct = localBoxOverrides[ovKey]?.pct;
                        const segments = getWordEntryBoxes(wd);
                        const wordScriptDisplay = formatManuscriptWordScript(
                          wd.fullAncient || wd.ancient,
                          witness.manuscriptId,
                          witness.language,
                        );

                        return segments.map((seg, sIdx) => {
                          const fallbackSegPct = sIdx === 0 && ovPct ? ovPct : seg.pct;
                          const boxResolved = resolveWordBoxValidation(
                            validationByKey[wKey],
                            localUserVotes[wKey],
                            fallbackSegPct,
                            voterUid,
                            { status: wd.status, alignerMethod: wd.alignerMethod, confidence: wd.confidence, precision: witness.precision },
                          );
                          const isEditableTarget =
                            isEditingBox &&
                            wIdx === activeEditWordIdx &&
                            sIdx === activeEditSegIdx &&
                            Boolean(draftBoxPct);
                          const isEditableSibling = isEditingBox && isActive && !isEditableTarget;
                          const box = isEditableTarget && draftBoxPct
                            ? draftBoxPct
                            : sIdx === 0
                              ? boxResolved.box
                              : seg.pct;

                          if (isEditableTarget) {
                            const handles: Array<{ id: BboxDragHandle; label: string }> = [
                              { id: 'nw', label: t('vsf.resize.top_left') },
                              { id: 'n', label: t('vsf.resize.top') },
                              { id: 'ne', label: t('vsf.resize.top_right') },
                              { id: 'e', label: t('vsf.resize.right') },
                              { id: 'se', label: t('vsf.resize.bottom_right') },
                              { id: 's', label: t('vsf.resize.bottom') },
                              { id: 'sw', label: t('vsf.resize.bottom_left') },
                              { id: 'w', label: t('vsf.resize.left') },
                            ];
                            return (
                              <div
                                key={`pxedit-${witness.manuscriptId}-${wIdx}-${sIdx}`}
                                className="vsf-pixel-word-box is-active is-draggable"
                                data-testid="vsf-editable-bbox"
                                style={{
                                  left: `${box.x}%`,
                                  top: `${box.y}%`,
                                  width: `${box.w}%`,
                                  height: `${box.h}%`,
                                }}
                                onPointerDown={(e) => startBboxDrag(e, 'move', box)}
                                role="application"
                                aria-label={t('vsf.dragBox')}
                              >
                                {displayTagLabel && (
                                  <span className="vsf-pixel-word-tag">Drag / Stretch · {displayTagLabel}</span>
                                )}
                                {handles.map((h) => (
                                  <span
                                    key={h.id}
                                    className={`vsf-bbox-handle handle-${h.id}`}
                                    onPointerDown={(e) => startBboxDrag(e, h.id, box)}
                                    aria-label={h.label}
                                  />
                                ))}
                              </div>
                            );
                          }

                          return (
                            <button
                              key={`pxbox-${witness.manuscriptId}-${wIdx}-${sIdx}`}
                              type="button"
                              className={`vsf-pixel-word-box ${boxResolved.cssClass} ${isActive ? 'is-active' : ''} ${isEditableSibling ? 'is-editable-sibling' : ''}`}
                              data-testid={
                                isEditableSibling
                                  ? 'vsf-editable-sibling-bbox'
                                  : isPrimaryDisplay && sIdx === activeEditSegIdx
                                    ? 'vsf-active-word-box'
                                    : undefined
                              }
                              data-validation-state={boxResolved.state}
                              data-active-word={isActive ? 'true' : 'false'}
                              style={{
                                left: `${box.x}%`,
                                top: `${box.y}%`,
                                width: `${box.w}%`,
                                height: `${box.h}%`,
                              }}
                              onPointerDown={
                                isEditableSibling
                                  ? (e) => {
                                      if (e.pointerType === 'mouse' && e.button !== 0) return;
                                      const startBox = { ...box };
                                      setSelectedSplitTarget({ wordIdx: wIdx, segIdx: sIdx });
                                      setDraftBoxPct(startBox);
                                      setEditStartBoxPct(startBox);
                                      setFixSubmitError(null);
                                      setFixJustSubmittedNote(null);
                                      startBboxDrag(e, 'move', startBox);
                                    }
                                  : undefined
                              }
                              onClick={() => handleSelectPixelWord(witness, wIdx, sIdx)}
                              aria-label={`${wd.orig} (${wordScriptDisplay}) — "${wd.gloss}"${wd.strongs ? ` [${wd.strongs}]` : ''}`}
                              title={
                                isEditableSibling
                                  ? `Click or drag to adjust this segment (${wd.ancient || wordScriptDisplay})`
                                  : `${wd.orig} · ${wordScriptDisplay} — “${wd.gloss}”${wd.strongs ? ` (${wd.strongs})` : ''}`
                              }
                            >
                              {isPrimaryDisplay && sIdx === activeEditSegIdx && displayTagLabel && (
                                <span className={`vsf-pixel-word-tag ${boxResolved.cssClass}`}>
                                  {displayTagLabel}
                                </span>
                              )}
                            </button>
                          );
                        });
                      })}
                    </div>
                  </div>

                  {renderZoomControlPill()}

                  <div className="vsf-zoom-crop-hud">
                    <span className="vsf-zoom-crop-pill">
                      {(crop.zoomFactor * folioZoom).toFixed(1)}× · {witness.folio} · Col. {witness.column}
                    </span>
                    {!hasExactPixelMatchForSelection && wordSelection.source === 'english' && (
                      <span className="vsf-zoom-crop-pill">
                        Verse region (“{wordSelection.englishWord}”)
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="vsf-scroll-frame">
                <div
                  ref={attachFolioViewportRef}
                  className={`vsf-panzoom-viewport vsf-scroll-panzoom-viewport${folioZoom > 1.02 ? ' is-zoomed' : ''}${isFolioPanning ? ' is-panning' : ''}`}
                  data-testid="web-folio-viewport"
                  onPointerDownCapture={handleViewportPointerDownCapture}
                  onClickCapture={handleViewportClickCapture}
                >
                  <div
                    className={`vsf-panzoom-layer${isFolioPanning ? ' is-interacting' : ''}`}
                    style={{
                      transform: `translate3d(${folioPan.x}px, ${folioPan.y}px, 0) scale(${folioZoom})`,
                    }}
                  >
                    <div className="vsf-scroll-canvas">
                      <img
                        src={assetUrl(witness.imagePath)}
                        alt={`${witness.manuscriptName} ${witness.folio}`}
                        className="vsf-scroll-img"
                        draggable={false}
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
                              {displayBookName} {chapter}:{verse} · Col. {witness.column}
                            </span>
                          </div>
                        )}

                        {witness.words.map((wd, wIdx) => {
                          const isActive = activeSet.has(wIdx);
                          const isFirstActive = isActive && firstActiveIdx === wIdx;
                          const canonicalIdx = wd.idx ?? wIdx;
                          const wKey = `${witness.manuscriptId}:${book.id}:${chapter}:${verse}:${canonicalIdx}`;
                          const segments = getWordEntryBoxes(wd);
                          const wordScriptDisplay = formatManuscriptWordScript(
                            wd.fullAncient || wd.ancient,
                            witness.manuscriptId,
                            witness.language,
                          );
                          return segments.map((seg, sIdx) => {
                            const boxResolved = resolveWordBoxValidation(
                              validationByKey[wKey],
                              localUserVotes[wKey],
                              seg.pct,
                              voterUid,
                              { status: wd.status, alignerMethod: wd.alignerMethod, confidence: wd.confidence, precision: witness.precision },
                            );
                            const box = sIdx === 0 ? boxResolved.box : seg.pct;
                            return (
                              <button
                                key={`fullbox-${witness.manuscriptId}-${wIdx}-${sIdx}`}
                                type="button"
                                className={`vsf-pixel-word-box ${boxResolved.cssClass} ${isActive ? 'is-active' : ''}`}
                                data-testid={isFirstActive && sIdx === 0 ? 'vsf-active-word-box' : undefined}
                                data-validation-state={boxResolved.state}
                                data-active-word={isActive ? 'true' : 'false'}
                                style={{
                                  left: `${box.x}%`,
                                  top: `${box.y}%`,
                                  width: `${box.w}%`,
                                  height: `${box.h}%`,
                                }}
                                onClick={() => handleSelectPixelWord(witness, wIdx, sIdx)}
                                title={`${wd.orig} · ${wordScriptDisplay} — “${wd.gloss}”`}
                              />
                            );
                          });
                        })}
                      </div>
                    </div>
                  </div>
                  {renderZoomControlPill()}
                </div>
              </div>
            )}

            {/* Primary 5-State Validation Bar (Proposed 2nd-Witness / 👍 / 👎 / ✎ Suggest Fix) */}
            {primaryWd && primaryOriginalBox && primaryWordKey && primaryResolvedValidation && (
              <div
                className={`vsf-web-validation-bar ${primaryResolvedValidation.cssClass}`}
                data-testid="web-validation-bar"
                data-validation-state={primaryResolvedValidation.state}
                data-auto-highlight-review={autoHighlightReview ? 'true' : undefined}
              >
                {primaryResolvedValidation.state === 'proposed' && !isEditingBox && (
                  <div className="vsf-val-proposal-banner" data-testid="web-proposal-banner">
                    <span>
                      Proposed by {primaryResolvedValidation.proposedByName || 'a fellow steward'} ·
                      Confirm as 2nd witness?
                    </span>
                    <div className="vsf-val-actions">
                      <button
                        type="button"
                        className="vsf-val-btn is-confirm-proposal"
                        data-testid="web-confirm-proposal-btn"
                        disabled={submittingVoteKey === primaryWordKey}
                        onClick={() => {
                          if (primaryWordIdx === undefined) return;
                          void handleVoteWordBox({
                            witness,
                            wordIdx: primaryWordIdx,
                            wd: primaryWd,
                            baseBoxPct: primaryOriginalBox,
                            verdict: 'yes',
                          });
                        }}
                      >
                        <span>{t('vsf.confirm')}</span>
                      </button>
                      <button
                        type="button"
                        className="vsf-val-btn is-fix"
                        data-testid="web-adjust-proposal-btn"
                        disabled={submittingVoteKey === primaryWordKey}
                        onClick={() => {
                          if (!activeEditableBox) return;
                          const openFixEditor = () => {
                            if (viewMode !== 'zoomed') {
                              setViewMode('zoomed');
                            }
                            const startBox = { ...activeEditableBox };
                            setIsEditingBox(true);
                            setDraftBoxPct(startBox);
                            setEditStartBoxPct(startBox);
                            setFixSubmitError(null);
                            setFixJustSubmittedNote(null);
                          };
                          if (onBeforeFirstFix) {
                            onBeforeFirstFix(openFixEditor);
                          } else {
                            openFixEditor();
                          }
                        }}
                      >
                        <span>{t('vsf.adjust')}</span>
                      </button>
                    </div>
                  </div>
                )}

                <div className="vsf-val-main-row">
                  <div className="vsf-val-status-group">
                    <span
                      className={`vsf-val-badge ${primaryResolvedValidation.cssClass}`}
                      data-testid="web-validation-status-badge"
                    >
                      <span className="vsf-val-dot" aria-hidden="true" />
                      <span>{primaryResolvedValidation.badgeLabel}</span>
                    </span>
                    {formattedAncient && (
                      <span
                        className={`vsf-val-word-chip ${witnessIsGreek ? 'is-greek' : 'is-hebrew'}`}
                        data-testid="web-validation-word-label"
                      >
                        {formattedAncient}
                      </span>
                    )}
                    {needsReviewWordIndices.length > 0 && (
                      <button
                        type="button"
                        className="vsf-inline-text-btn"
                        data-testid="web-needs-review-jump-btn"
                        title={t('vsf.nextFlagged')}
                        onClick={() => {
                          const curIdx = firstActiveIdx ?? -1;
                          const nextIdx =
                            needsReviewWordIndices.find((i) => i > curIdx) ?? needsReviewWordIndices[0];
                          if (nextIdx !== undefined) handleSelectPixelWord(witness, nextIdx);
                        }}
                      >
                        {needsReviewWordIndices.length === 1
                          ? '1 to review →'
                          : `${needsReviewWordIndices.length} to review →`}
                      </button>
                    )}
                  </div>

                  <div className="vsf-val-actions">
                    <button
                      type="button"
                      className={`vsf-val-btn is-up ${
                        primaryResolvedValidation.userVerdict === 'yes' ? 'is-selected' : ''
                      }`}
                      data-testid="web-thumbs-up-btn"
                      aria-label={t('vsf.thumbsUpAria')}
                      aria-pressed={primaryResolvedValidation.userVerdict === 'yes'}
                      title={t('vsf.thumbsUpTitle')}
                      disabled={submittingVoteKey === primaryWordKey || isEditingBox}
                      onClick={() => {
                        if (primaryWordIdx === undefined) return;
                        void handleVoteWordBox({
                          witness,
                          wordIdx: primaryWordIdx,
                          wd: primaryWd,
                          baseBoxPct: primaryOriginalBox,
                          verdict: 'yes',
                        });
                      }}
                    >
                      <span aria-hidden="true">👍</span>
                    </button>

                    <button
                      type="button"
                      className={`vsf-val-btn is-down ${
                        primaryResolvedValidation.userVerdict === 'down' ? 'is-selected' : ''
                      }`}
                      data-testid="web-thumbs-down-btn"
                      aria-label={t('vsf.thumbsDownAria')}
                      aria-pressed={primaryResolvedValidation.userVerdict === 'down'}
                      title={t('vsf.thumbsDownTitle')}
                      disabled={submittingVoteKey === primaryWordKey || isEditingBox}
                      onClick={() => {
                        if (primaryWordIdx === undefined) return;
                        void handleVoteWordBox({
                          witness,
                          wordIdx: primaryWordIdx,
                          wd: primaryWd,
                          baseBoxPct: primaryOriginalBox,
                          verdict: 'down',
                        });
                      }}
                    >
                      <span aria-hidden="true">👎</span>
                    </button>

                    <button
                      type="button"
                      className={`vsf-val-btn is-fix ${isEditingBox ? 'is-active' : ''} ${
                        primaryResolvedValidation.state === 'flagged' && !isEditingBox
                          ? 'is-nudge'
                          : ''
                      }`}
                      data-testid="web-suggest-fix-btn"
                      aria-pressed={isEditingBox}
                      disabled={submittingVoteKey === primaryWordKey}
                      onClick={() => {
                        if (isEditingBox) {
                          setIsEditingBox(false);
                          setDraftBoxPct(null);
                          setEditStartBoxPct(null);
                          setFixSubmitError(null);
                        } else if (activeEditableBox) {
                          const openFixEditor = () => {
                            if (viewMode !== 'zoomed') {
                              setViewMode('zoomed');
                            }
                            const startBox = { ...activeEditableBox };
                            setIsEditingBox(true);
                            setDraftBoxPct(startBox);
                            setEditStartBoxPct(startBox);
                            setFixSubmitError(null);
                            setFixJustSubmittedNote(null);
                          };
                          if (onBeforeFirstFix) {
                            onBeforeFirstFix(openFixEditor);
                          } else {
                            openFixEditor();
                          }
                        }
                      }}
                    >
                      <span>{isEditingBox ? t('vsf.cancelFix') : t('vsf.suggestFix')}</span>
                    </button>
                  </div>
                </div>

                {primaryResolvedValidation.state === 'flagged' && !isEditingBox && (
                  <div className="vsf-val-nudge-row" data-testid="web-flagged-nudge">
                    <span>
                      {primaryResolvedValidation.userVerdict === 'unreadable'
                        ? t('vsf.toast.markedCantFind')
                        : t('vsf.toast.flagged')}
                    </span>
                  </div>
                )}

                <div className="vsf-val-legend" aria-label={t('vsf.legendAria')}>
                  <span className="vsf-val-legend-item">
                    <span className="vsf-val-dot is-box-confirmed" aria-hidden="true" />
                    <span>{t('vsf.legend.confirmed')}</span>
                  </span>
                  <span className="vsf-val-legend-item">
                    <span className="vsf-val-dot is-box-proposed" aria-hidden="true" />
                    <span>{t('vsf.legend.proposed')}</span>
                  </span>
                  <span className="vsf-val-legend-item">
                    <span className="vsf-val-dot is-box-user-validated" aria-hidden="true" />
                    <span>{t('vsf.legend.yours')}</span>
                  </span>
                  <span className="vsf-val-legend-item">
                    <span className="vsf-val-dot is-box-ai" aria-hidden="true" />
                    <span>{t('vsf.legend.ai')}</span>
                  </span>
                  <span className="vsf-val-legend-item">
                    <span className="vsf-val-dot is-box-flagged" aria-hidden="true" />
                    <span>{t('vsf.legend.flagged')}</span>
                  </span>
                </div>
              </div>
            )}

            {/* Inline Box-Fix Editor Bar when dragging/stretching the highlight box */}
            {isEditingBox &&
              primaryWd &&
              primaryWordIdx !== undefined &&
              draftBoxPct &&
              primaryOriginalBox && (
                <div className="vsf-bbox-editor-bar" data-testid="vsf-bbox-editor-bar">
                  <div className="vsf-bbox-editor-instructions">
                    <Sparkles size={13} />
                    <span>
                      Drag or stretch the box around{' '}
                      <strong>{formattedAncient || displayAncient}</strong> ({primaryWd.orig}), then
                      submit your suggested position—or flag it if the scroll alignment is off.
                      {isSplitAcrossLines
                        ? ' Click or drag either linked segment to move or resize that half.'
                        : ''}
                    </span>
                  </div>
                  <div className="vsf-bbox-editor-controls">
                    <button
                      type="button"
                      className="btn-archival vsf-bbox-btn-sm"
                      onClick={() => setDraftBoxPct({ ...primaryOriginalBox })}
                      disabled={fixSubmitting}
                    >
                      <RotateCcw size={12} />
                      <span>{t('vsf.reset')}</span>
                    </button>
                    <button
                      type="button"
                      className="btn-archival vsf-bbox-btn-sm is-cant-find"
                      data-testid="vsf-bbox-cant-find-btn"
                      disabled={fixSubmitting}
                      title={t('vsf.flagAlignTitle')}
                      onClick={() => {
                        void handleVoteWordBox({
                          witness,
                          wordIdx: primaryWordIdx,
                          wd: primaryWd,
                          baseBoxPct: primaryOriginalBox,
                          verdict: 'unreadable',
                        });
                      }}
                    >
                      <AlertTriangle size={12} />
                      <span>{t('vsf.cantFind')}</span>
                    </button>
                    <button
                      type="button"
                      className="btn-archival vsf-bbox-btn-sm"
                      data-testid="vsf-bbox-cancel-btn"
                      onClick={() => {
                        setIsEditingBox(false);
                        setDraftBoxPct(null);
                        setEditStartBoxPct(null);
                        setFixSubmitError(null);
                      }}
                      disabled={fixSubmitting}
                    >
                      <span>{t('vsf.cancel')}</span>
                    </button>
                    <button
                      type="button"
                      className="btn-archival is-primary vsf-bbox-btn-sm"
                      data-testid="vsf-bbox-submit-btn"
                      disabled={fixSubmitting || !hasDraftChanges}
                      onClick={() => {
                        void handleVoteWordBox({
                          witness,
                          wordIdx: primaryWordIdx,
                          wd: primaryWd,
                          baseBoxPct: primaryOriginalBox,
                          verdict: 'fix',
                          proposedBoxPct: draftBoxPct,
                        });
                      }}
                    >
                      {fixSubmitting ? <Loader2 size={12} className="bbox-spin" /> : <Send size={12} />}
                      <span>{fixSubmitting ? t('vsf.saving') : t('vsf.submitFix')}</span>
                    </button>
                  </div>
                  {fixSubmitError && <p className="vsf-bbox-error">{fixSubmitError}</p>}
                </div>
              )}

            {fixJustSubmittedNote && !isEditingBox && (
              <div className="vsf-bbox-submitted-pill" role="status">
                <Check size={13} />
                <span>{fixJustSubmittedNote}</span>
              </div>
            )}

            <div className="vsf-linear-caption-row">
              <span className="vsf-credit-line">
                {ms?.imageCredit || t('vsf.facsimile', { name: witness.manuscriptName })}
              </span>
              {ms && (
                <button
                  type="button"
                  className="vsf-inline-action-link"
                  onClick={() => onSelectManuscript(ms.id)}
                >
                  <span>{t('vsf.fullRecord')}</span>
                  <ArrowUpRight size={13} />
                </button>
              )}
            </div>
          </div>

          {/* Right: Streamlined Stroke Loupe + Word, Pronunciation & Definition right below it */}
          <div className="vsf-linear-loupe">
            <div className="vsf-loupe-header">
              <span className="vsf-loupe-title">
                <ZoomIn size={14} />
                <span>
                  Stroke Loupe · #{activeWordIndex + 1} of {allKeyWordItems.length}
                </span>
              </span>

              {allKeyWordItems.length > 1 && (
                <div className="vsf-loupe-nav">
                  <button
                    type="button"
                    className="vsf-loupe-nav-btn"
                    onClick={() => handleStepLogicalWord(-1)}
                    aria-label={t('vsf.prevWord')}
                  >
                    <ChevronLeft size={13} />
                  </button>
                  <button
                    type="button"
                    className="vsf-loupe-nav-btn"
                    onClick={() => handleStepLogicalWord(1)}
                    aria-label={t('vsf.nextWord')}
                  >
                    <ChevronRight size={13} />
                  </button>
                </div>
              )}
            </div>

            <div className="vsf-loupe-viewport vsf-loupe-viewport-compact">
              <img
                src={assetUrl(witness.imagePath)}
                alt={`Magnified ink strokes for ${primaryWd?.orig || displayBookName}`}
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
              <span className="vsf-loupe-zoom-badge">{loupe.scale.toFixed(1)}×</span>
            </div>

            {renderLoupeWordStudy({
              scrollLetters: formattedAncient,
              originalForm: primaryWd?.orig || activeWord?.orig || '',
              gloss: primaryWd?.gloss || activeWord?.gloss || '',
              isGreek: witnessIsGreek,
              noteText: loupeNoteText,
              manuscriptId: witness.manuscriptId,
              language: witness.language,
            })}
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
      <section className="vsf-linear-section" aria-label={t('vsf.highlightViewer')}>
        <div className="vsf-section-header">
          <div className="vsf-section-title-group">
            <div className="vsf-linear-kicker" data-testid="vsf-active-priority-badge">
              {isSecondaryLxxView && secondaryGreekLxxWitness
                ? secondaryGreekLxxWitness.tabLabel
                : priorityBadge
                  ? `★ ${priorityBadge.badgeText}${ageComparisonLabel ? ` · ${ageComparisonLabel}` : ''}`
                  : t('vsf.exactMatch')}
            </div>
            <h3 className="vsf-section-title">
              {ms ? `${ms.name} (${ms.siglum})` : activeHighlight.folioLabel}
            </h3>
            <p className="vsf-section-subtitle">
              {activeHighlight.scriptDescription}
              {ms && traditionMeta && onSelectTradition ? (
                <>
                  {' · '}
                  <button
                    type="button"
                    className="vsf-inline-text-btn"
                    onClick={() => onSelectTradition(ms.tradition)}
                  >
                    {localizeTradition(ms.tradition, lang)} ({ms.dateDisplay})
                  </button>
                </>
              ) : null}
            </p>
          </div>
        </div>

        {renderWitnessSwitcher()}
        {renderOmissionNotice()}

        {isSecondaryLxxView && (
          <p className="vsf-linear-note-line" role="note">
            {t('vsf.lxxNote2')}
          </p>
        )}

        <div className="vsf-viewer-grid">
          <div className="vsf-scroll-stage">
            {(() => {
              const btn = renderReadFullFolioBtn(
                activeHighlight.manuscriptId,
                activeHighlight.folioLabel,
              );
              return btn ? <div className="vsf-codex-pivot-row">{btn}</div> : null;
            })()}
            <div className="vsf-scroll-frame">
              <div
                ref={attachFolioViewportRef}
                className={`vsf-panzoom-viewport vsf-scroll-panzoom-viewport${folioZoom > 1.02 ? ' is-zoomed' : ''}${isFolioPanning ? ' is-panning' : ''}`}
                data-testid="web-folio-viewport"
                onPointerDownCapture={handleViewportPointerDownCapture}
                onClickCapture={handleViewportClickCapture}
              >
                <div
                  className={`vsf-panzoom-layer${isFolioPanning ? ' is-interacting' : ''}`}
                  style={{
                    transform: `translate3d(${folioPan.x}px, ${folioPan.y}px, 0) scale(${folioZoom})`,
                  }}
                >
                  <div className="vsf-scroll-canvas">
                    <img
                      src={assetUrl(activeHighlight.imagePath)}
                      alt={activeHighlight.folioLabel}
                      className="vsf-scroll-img"
                      draggable={false}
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
                {renderZoomControlPill()}
              </div>
            </div>

            <div className="vsf-linear-caption-row">
              <span className="vsf-credit-line">{activeHighlight.imageCredit}</span>
              {ms && (
                <button
                  type="button"
                  className="vsf-inline-action-link"
                  onClick={() => onSelectManuscript(ms.id)}
                >
                  <span>{t('vsf.fullRecord')}</span>
                  <ArrowUpRight size={13} />
                </button>
              )}
            </div>
          </div>

          <div className="vsf-linear-loupe">
            <div className="vsf-loupe-header">
              <span className="vsf-loupe-title">
                <ZoomIn size={14} />
                <span>
                  Letter Loupe · #{activeRegionIndex + 1} of {activeHighlight.regions.length}
                </span>
              </span>

              {activeHighlight.regions.length > 1 && (
                <div className="vsf-loupe-nav">
                  <button
                    type="button"
                    className="vsf-loupe-nav-btn"
                    onClick={() => handleStepRegion(-1)}
                    aria-label={t('vsf.prevRegion')}
                  >
                    <ChevronLeft size={13} />
                  </button>
                  <button
                    type="button"
                    className="vsf-loupe-nav-btn"
                    onClick={() => handleStepRegion(1)}
                    aria-label={t('vsf.nextRegion')}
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
              <span className="vsf-loupe-zoom-badge">{loupe.scale.toFixed(1)}×</span>
            </div>

            {renderLoupeWordStudy({
              scrollLetters: activeRegion.ancientLetters,
              originalForm: activeRegion.originalWord,
              gloss: activeRegion.englishGloss,
              isGreek: regionIsGreek,
              noteText: activeRegion.letterGuide,
              manuscriptId: activeHighlight.manuscriptId,
              language: regionIsGreek ? 'Greek' : 'Hebrew',
            })}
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
              { idx: 0, label: t('vsf.col.right') },
              { idx: 1, label: t('vsf.col.center') },
              { idx: 2, label: t('vsf.col.left') },
            ]
          : [
              { idx: 0, label: t('vsf.col.left') },
              { idx: 1, label: t('vsf.col.center') },
              { idx: 2, label: t('vsf.col.right') },
            ]
        : resolved.columns === 2
          ? isRtl
            ? [
                { idx: 0, label: t('vsf.col.right') },
                { idx: 1, label: t('vsf.col.left') },
              ]
            : [
                { idx: 0, label: t('vsf.col.left') },
                { idx: 1, label: t('vsf.col.right') },
              ]
          : [];

    const kickerText =
      resolved.manuscriptId === 'leningrad-codex' || isOT
        ? `Hebrew Folio · Leningrad Codex (${resolved.dateDisplay})`
        : `${resolved.language} Folio · ${resolved.manuscriptName} (${resolved.dateDisplay})`;

    return (
      <section className="vsf-linear-section" aria-label={t('vsf.folioViewer')}>
        <div className="vsf-section-header">
          <div className="vsf-section-title-group">
            <div className="vsf-linear-kicker">{kickerText}</div>
            <h3 className="vsf-section-title">
              {resolved.manuscriptName} · fol. {resolved.folio} ({displayBookName}{' '}
              {resolved.verseRangeLabel})
            </h3>
            <p className="vsf-section-subtitle">
              {resolved.columns}-column {resolved.language} manuscript page
              {isRtl ? ' (read right-to-left)' : ''}
              {ms && traditionMeta && onSelectTradition ? (
                <>
                  {' · '}
                  <button
                    type="button"
                    className="vsf-inline-text-btn"
                    onClick={() => onSelectTradition(ms.tradition)}
                  >
                    {localizeTradition(ms.tradition, lang)}
                  </button>
                </>
              ) : null}
            </p>
          </div>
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
                <span>{showColumnLocator ? 'Locator: On' : 'Locator: Off'}</span>
              </button>

              {colOptions.length > 0 && (
                <div className="vsf-col-selector" role="group" aria-label={t('vsf.selectCol')}>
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
                            ? t('vsf.estCol', { ref: `${displayBookName} ${chapter}:${verse}` })
                            : t('vsf.panTo', { label: opt.label })
                        }
                      >
                        {opt.label}
                        {isEstimated ? ' ★' : ''}
                      </button>
                    );
                  })}
                </div>
              )}

              {renderReadFullFolioBtn(resolved.manuscriptId, resolved.folio)}
            </div>

            <div className="vsf-scroll-frame">
              <div
                ref={attachFolioViewportRef}
                className={`vsf-panzoom-viewport vsf-scroll-panzoom-viewport${folioZoom > 1.02 ? ' is-zoomed' : ''}${isFolioPanning ? ' is-panning' : ''}`}
                data-testid="web-folio-viewport"
                onPointerDownCapture={handleViewportPointerDownCapture}
                onClickCapture={handleViewportClickCapture}
              >
                <div
                  className={`vsf-panzoom-layer${isFolioPanning ? ' is-interacting' : ''}`}
                  style={{
                    transform: `translate3d(${folioPan.x}px, ${folioPan.y}px, 0) scale(${folioZoom})`,
                  }}
                >
                  <div className="vsf-scroll-canvas">
                    <img
                      src={assetUrl(resolved.imagePath)}
                      alt={`${resolved.manuscriptName} fol. ${resolved.folio} — ${displayBookName} ${resolved.verseRangeLabel}`}
                      className="vsf-scroll-img"
                      draggable={false}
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
                              ? `Est. ${activeCol.label} · ${displayBookName} ${chapter}:${verse}`
                              : `${activeCol.label} (panning)`}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
                {renderZoomControlPill()}
              </div>
            </div>

            <div className="vsf-linear-caption-row">
              <span className="vsf-credit-line">
                {resolved.note ? `${resolved.note} · ` : ''}
                {resolved.imageCredit}
              </span>
              {ms && (
                <button
                  type="button"
                  className="vsf-inline-action-link"
                  onClick={() => onSelectManuscript(ms.id)}
                >
                  <span>{t('vsf.fullRecord')}</span>
                  <ArrowUpRight size={13} />
                </button>
              )}
            </div>
          </div>

          <div className="vsf-linear-loupe">
            <div className="vsf-loupe-header">
              <span className="vsf-loupe-title">
                <ZoomIn size={14} />
                <span>
                  {isHebrewOrAramaic ? 'Hebrew' : 'Greek'} Loupe · {activeCol.label}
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
              <span className="vsf-loupe-zoom-badge">{loupe.scale.toFixed(1)}×</span>
            </div>

            {activeWord &&
              renderLoupeWordStudy({
                scrollLetters: activeWord.ancient,
                originalForm: activeWord.orig,
                gloss: activeWord.gloss,
                isGreek: !isHebrewOrAramaic,
                manuscriptId: resolved.manuscriptId,
                language: resolved.language,
              })}
          </div>
        </div>
      </section>
    );
  };

  const renderNoExactPhotoNotice = () => {
    if (pixelsLoading || (isOT && folioLoading && sameLanguageExactHighlights.length === 0)) {
      return (
        <section className="vsf-linear-section" aria-label={t('vsf.pixelLoading')}>
          <p className="vsf-linear-note-line">
            Loading manuscript coordinates for {displayBookName} {chapter}:{verse}…
          </p>
        </section>
      );
    }

    const verseRefLabel = `${displayBookName} ${chapter}:${verse}`;
    const omittedNames = omittedInWitnesses
      .map((id) => manuscriptsById.get(id)?.name || id)
      .join(', ');

    return (
      <section className="vsf-linear-section" aria-label={t('vsf.matchStatus')}>
        {renderOmissionNotice()}
        <p className="vsf-linear-note-line" data-testid="vsf-no-exact-photo-note">
          {omittedInWitnesses.length > 0
            ? t('vsf.noPhotoOmitted', { ref: verseRefLabel, names: omittedNames })
            : t('vsf.noPhoto', { ref: verseRefLabel })}
        </p>
      </section>
    );
  };

  const renderBookshelfSection = () => (
    <section
      className="vsf-linear-section vsf-bookshelf-section"
      aria-label={t('vsf.bookshelf')}
      data-testid="vsf-sources-bookshelf"
    >
      <div className="vsf-section-header">
        <div className="vsf-section-title-group">
          <span className="vsf-linear-kicker">
            Contributing Sources Bookshelf · {contributingBookshelf.length} Sources (Oldest-First)
          </span>
          <h3 className="vsf-section-title">
            Sources Contributing to {displayBookName} {chapter}:{verse}
          </h3>
        </div>
      </div>

      <div className="vsf-bookshelf-stage">
        <div
          className="vsf-bookshelf-spines"
          role="list"
          aria-label={t('vsf.bookshelfBooks')}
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
                aria-label={t('vsf.readAbout', { title: src.title, date: src.dateDisplay })}
                title={`${src.title} · ${src.dateDisplay}${isUltraAncient ? ' · ★ Earliest Antiquity Witness' : ''}`}
              >
                <span className="vsf-spine-band" aria-hidden="true" />
                {isUltraAncient && (
                  <span
                    className="vsf-spine-antiquity-mark"
                    aria-label={t('vsf.priorityAria')}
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
    const categoryLabel = localizedIntermediaryCategoryLabels[activeBookshelfSource.category];
    const verseBackLabel = t('vsf.backTo', { ref: `${displayBookName} ${chapter}:${verse}` });

    const modalNode = (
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
              aria-label={t('vsf.closeSource')}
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
                <span>{t('vsf.tab.overview')}</span>
              </h4>
              <p className="vsf-source-info-text">{activeBookshelfSource.summary}</p>
            </div>

            <div className="vsf-source-info-card">
              <h4 className="vsf-source-info-heading">
                <History size={13} aria-hidden="true" />
                <span>{t('vsf.tab.history')}</span>
              </h4>
              <p className="vsf-source-info-text">{activeBookshelfSource.history}</p>
            </div>

            <div className="vsf-source-info-card is-insights">
              <h4 className="vsf-source-info-heading">
                <Sparkles size={13} aria-hidden="true" />
                <span>{t('vsf.tab.unique')}</span>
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
                <span>{t('vsf.tab.helps')}</span>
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
                  <span>{t('vsf.archival')}</span>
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

    return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
  };

  const hasTextualNotes = Boolean(
    (hasAssumption && assumptionNote) ||
      (curatedProvenance &&
        (curatedProvenance.esvFootnotes.length > 0 ||
          curatedProvenance.esvResult?.renderingNote)),
  );

  const activeTransYear =
    getBuiltinTranslationMeta(translationId)?.year ??
    (activeEnglishLabel.toUpperCase().includes('WEB') ? 2000 : 2023);

  const renderArchivalModeToggle = () => (
    <div
      className="vsf-inspector-mode-bar"
      role="region"
      aria-label={t('vsf.inspectMode')}
      data-testid="vsf-mode-toggle-bar"
    >
      <div className="vsf-inspector-mode-tabs" role="tablist" aria-label={t('vsf.inspectorViews')}>
        <button
          type="button"
          role="tab"
          aria-selected={currentTab === 'scroll'}
          className={`vsf-inspector-mode-tab ${currentTab === 'scroll' ? 'is-active' : ''}`}
          onClick={() => setInspectorTab('scroll')}
          data-testid="vsf-tab-manuscript-scroll"
        >
          <ScrollText size={14} aria-hidden="true" />
          <span>{t('vsf.mode.scroll')}</span>
        </button>
        {spixDataset && (
          <button
            type="button"
            role="tab"
            aria-selected={currentTab === 'spix'}
            className={`vsf-inspector-mode-tab ${currentTab === 'spix' ? 'is-active' : ''}`}
            onClick={() => setInspectorTab('spix')}
            data-testid="vsf-tab-spix"
          >
            <Layers size={14} aria-hidden="true" />
            <span>{t('vsf.mode.spix')}</span>
          </button>
        )}
        <button
          type="button"
          role="tab"
          aria-selected={currentTab === 'witnesses'}
          className={`vsf-inspector-mode-tab ${currentTab === 'witnesses' ? 'is-active' : ''}`}
          onClick={() => setInspectorTab('witnesses')}
          data-testid="vsf-tab-cloud-of-witnesses"
        >
          <Users size={14} aria-hidden="true" />
          <span>{t('vsf.mode.witnesses')}</span>
          {curatedWitnessCount > 0 && (
            <span className="vsf-witness-count-pill">{curatedWitnessCount}</span>
          )}
        </button>
      </div>
      <span className="vsf-inspector-mode-hint">
        {currentTab === 'witnesses'
          ? t('vsf.hint.witnesses')
          : currentTab === 'spix'
            ? t('vsf.hint.spix')
            : t('vsf.hint.scroll')}
      </span>
    </div>
  );

  if (currentTab === 'spix' && spixDataset) {
    return (
      <div className="vsf-root vsf-linear-root">
        {renderArchivalModeToggle()}
        <ScripturePixelsWorkbench
          mode="verse"
          datasets={activeSpixDatasets}
          activeDatasetId={spixDataset.id}
          filterChapter={chapter}
          filterVerse={verse}
          onOpenFullDrawer={onOpenSpixDrawer}
          onOpenManuscriptRecord={onSelectManuscript}
        />
      </div>
    );
  }

  if (currentTab === 'witnesses') {
    return (
      <div className="vsf-root vsf-linear-root">
        {renderArchivalModeToggle()}
        <React.Suspense
          fallback={<div className="cow-status-note">{t('vsf.loadingCow')}</div>}
        >
          <CloudOfWitnessesPanel
            book={book}
            chapter={chapter}
            verse={verse}
            englishText={displayedEnglishText}
            translationLabel={activeEnglishLabel}
            translationId={translationId}
            targetCommentatorId={targetCommentatorId}
            crossRefOrigin={crossRefOrigin}
            crossRefDepth={crossRefDepth}
            onNavigateToCrossRef={onNavigateToCrossRef}
            onReturnFromCrossRef={onReturnFromCrossRef}
          />
        </React.Suspense>
      </div>
    );
  }

  return (
    <div className="vsf-root vsf-linear-root">
      {renderArchivalModeToggle()}
      {/* Section 1 (Above the Fold): Slim English Verse + Slim Root-Language Word Chips */}
      <section className="vsf-linear-section vsf-above-fold-verse-strip" aria-label={t('vsf.verseKeyWords')}>
        {displayedEnglishText ? (
          <blockquote className="vsf-linear-english is-compact" aria-label={t('vsf.clickableVerse')}>
            <span className="vsf-inline-ver-tag">{activeEnglishLabel}</span>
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
                  title={t('vsf.highlightTok', { text: tok.text })}
                >
                  {tok.text}
                </button>
              );
            })}
          </blockquote>
        ) : (
          <p className="vsf-linear-note-line">
            English verse text unavailable for {displayBookName} {chapter}:{verse}.
          </p>
        )}

        {/* Slim Clickable Root-Language Words right above the scroll pixels */}
        {allKeyWordItems.length > 0 && (
          <div
            className="vsf-keyword-list is-compact"
            role="group"
            aria-label={t('vsf.keyWords')}
            data-testid="vsf-word-chips"
          >
            {visibleKeyWordItems.map(({ item, idx }) => {
              const isActive = activeWord?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`vsf-keyword-chip is-compact ${isActive ? 'is-active' : ''}`}
                  data-word-gloss={item.gloss.toLowerCase().trim()}
                  data-word-index={idx}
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
            {allKeyWordItems.length > 12 && (
              <button
                type="button"
                className="vsf-inline-text-btn"
                onClick={() => setShowAllWords((prev) => !prev)}
              >
                {showAllWords ? t('vsf.showFewer') : t('vsf.more', { n: allKeyWordItems.length - 12 })}
              </button>
            )}
          </div>
        )}
      </section>

      {/* Section 2 (Above the Fold!): Scroll Pixels + Magnified Stroke Loupe + Pronunciation & Definition */}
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

      {/* Section 3 (Below the Fold): Full Original Script Lines (Scriptio Continua / Pointed Critical Text) & Notes */}
      {(ancientScriptDisplay || criticalTextDisplay || hasTextualNotes) && (
        <section
          className="vsf-linear-section vsf-full-scripts-section"
          aria-label={t('vsf.fullOrigAria')}
        >
          {(ancientScriptDisplay || criticalTextDisplay) && (
            <div className="vsf-linear-scripts">
              {ancientScriptDisplay && (
                <div className="vsf-linear-script-row">
                  <span className="vsf-linear-script-label">
                    {isHebrewOrAramaic ? t('vsf.fullUnpointed') : t('vsf.fullScriptio')}
                  </span>
                  <div
                    className={`vsf-linear-script-text ${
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
                </div>
              )}

              {criticalTextDisplay && (
                <div className="vsf-linear-script-row">
                  <div className="vsf-linear-script-label-row">
                    <span className="vsf-linear-script-label">
                      {isHebrewOrAramaic ? t('vsf.fullVoweled') : t('vsf.fullGreek')}
                    </span>
                    <button
                      type="button"
                      className="vsf-inline-text-btn"
                      data-testid="vsf-shortcut-critical-edition"
                      onClick={() => setActiveBookshelfSourceId(isOT ? 'bhs' : 'na28')}
                    >
                      About {stage2Badge} →
                    </button>
                  </div>
                  <div
                    className={`vsf-linear-script-text ${isHebrewOrAramaic ? 'is-hebrew' : 'is-greek'}`}
                  >
                    {renderHighlightedScript(
                      criticalTextDisplay,
                      activeCriticalTarget,
                      isHebrewOrAramaic ? 'hebrew-pointed' : 'greek-accented',
                      activeCriticalRange,
                      [activeAncientTarget],
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {hasTextualNotes && (
            <div className="vsf-linear-notes-disclosure">
              <button
                type="button"
                className="vsf-disclosure-btn"
                data-testid="vsf-textual-notes-toggle"
                aria-expanded={textualNotesOpen}
                onClick={() => setTextualNotesOpen((prev) => !prev)}
              >
                {textualNotesOpen ? (
                  <ChevronDown size={14} aria-hidden="true" />
                ) : (
                  <ChevronRight size={14} aria-hidden="true" />
                )}
                <span>{t('vsf.notes')}</span>
              </button>

              {textualNotesOpen && (
                <div className="vsf-disclosure-body">
                  {hasAssumption && assumptionNote && (
                    <p className="vsf-linear-note-line">
                      <strong>{t('vsf.editorial')}</strong> {assumptionNote}
                    </p>
                  )}
                  {curatedProvenance?.esvFootnotes && curatedProvenance.esvFootnotes.length > 0 && (
                    <ul className="vsf-footnotes-list">
                      {curatedProvenance.esvFootnotes.map((fn, i) => (
                        <li key={i}>{fn}</li>
                      ))}
                    </ul>
                  )}
                  {curatedProvenance?.esvResult?.renderingNote && (
                    <p className="vsf-linear-note-line">
                      {curatedProvenance.esvResult.renderingNote}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Earliest Surviving Attestation (Authentic Qumran Photo or 1-Line IAA Callout) */}
      {renderEarliestSurvivingBanner()}

      {/* Textual Criticism & What It Means */}
      {textualCriticismInsight && (
        <section
          className={`vsf-linear-section vsf-tc-section${
            textualCriticismInsight.variantType === 'notable-variant' ? ' is-notable-variant' : ''
          }`}
          aria-label={t('vsf.tcAria')}
          data-testid="vsf-textual-criticism"
        >
          <div
            className={`vsf-linear-kicker vsf-tc-kicker${
              textualCriticismInsight.variantType === 'notable-variant' ? ' is-notable-variant' : ''
            }`}
          >
            {t('vsf.tc.label')}
          </div>

          <h3 className="vsf-section-title vsf-tc-headline">
            {textualCriticismInsight.headline}
          </h3>

          {textualCriticismInsight.whatToObserveInImages && (
            <p className="vsf-tc-observe" data-testid="vsf-tc-observe">
              <Eye size={15} className="vsf-tc-observe-icon" aria-hidden="true" />
              <span>
                <strong>{t('vsf.tc.look')}</strong>{' '}
                {textualCriticismInsight.whatToObserveInImages}
              </span>
            </p>
          )}

          <p className="vsf-tc-prose">{textualCriticismInsight.textualInsight}</p>

          <p className="vsf-tc-meaning">
            <strong>{t('vsf.tc.means')}</strong> {textualCriticismInsight.whatItMeans}
          </p>
        </section>
      )}

      {/* Contributing Sources Bookshelf */}
      {renderBookshelfSection()}

      {/* Section 4 (Bottom): Clean Linear Historical English Translations */}
      <section
        className="vsf-linear-section"
        aria-label={t('vsf.propagationAria')}
        data-testid="vsf-historical-propagation"
      >
        <div className="vsf-section-header">
          <div className="vsf-section-title-group">
            <span className="vsf-linear-kicker">
              Historical English Translations · 1526 → Today
            </span>
            <h3 className="vsf-section-title">
              How {displayBookName} {chapter}:{verse} Reads Across Earlier English Bibles
            </h3>
          </div>
        </div>

        {historicalLoading && historicalExamples.length === 0 ? (
          <p className="vsf-linear-note-line">
            Loading earlier English translations for {displayBookName} {chapter}:{verse}…
          </p>
        ) : (
          <div className="vsf-hist-linear-list">
            {historicalExamples.map((ex) => {
              const curatedEffort = curatedProvenance?.translationEfforts.find(
                (eff) =>
                  eff.year === ex.year ||
                  eff.version.toLowerCase().includes(ex.id.toLowerCase()),
              );
              return (
                <article
                  key={ex.id}
                  className="vsf-hist-linear-row"
                  data-testid={`vsf-hist-card-${ex.id}`}
                >
                  <div className="vsf-hist-linear-head">
                    <span className="vsf-hist-linear-year">{ex.year}</span>
                    <span className="vsf-hist-name">{ex.name}</span>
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

            {curatedProvenance?.esvText && translationId !== 'esv' && (
              <article className="vsf-hist-linear-row" data-testid="vsf-hist-card-esv">
                <div className="vsf-hist-linear-head">
                  <span className="vsf-hist-linear-year">2001</span>
                  <span className="vsf-hist-name">English Standard Version (ESV)</span>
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
              <article
                className="vsf-hist-linear-row is-modern"
                data-testid="vsf-hist-card-modern"
              >
                <div className="vsf-hist-linear-head">
                  <span className="vsf-hist-linear-year">{activeTransYear}</span>
                  <span className="vsf-hist-name">{activeEnglishLabel} (Active)</span>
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
                  {translationId === 'esv' && curatedProvenance?.esvResult?.renderingNote
                    ? curatedProvenance.esvResult.renderingNote
                    : isOT
                      ? t('vsf.modernHeb')
                      : t('vsf.modernGrk')}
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
          : `${displayBookName} ${chapter}:${verse}`;
        const lightboxNode = (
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
                  aria-label={t('vsf.closeQumran')}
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
                    <strong>{t('vsf.qumranSurviving')}</strong> {t('vsf.attests')}{' '}
                    <strong>
                      {displayBookName} {chapter}:{verse}
                    </strong>{' '}
                    {t('vsf.preserves', { cov: covLabel })} {qms.repository}.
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
                    <span>{t('vsf.inspectRecord')}</span>
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
        return typeof document !== 'undefined'
          ? createPortal(lightboxNode, document.body)
          : lightboxNode;
      })()}
    </div>
  );
};
