import React, { useEffect, useMemo, useRef, useState } from 'react';
import { assetUrl } from '../utils/assetUrl';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  GitCompare,
  Sparkles,
} from 'lucide-react';
import type {
  BookAnalysis,
  ChapterOldestSource,
  Manuscript,
  ManuscriptTradition,
  VerseProvenance,
  VerseScrollWitness,
  VerseTranslationStep,
} from '../types/bible';
import { TRADITION_META, getTraditionColor } from '../constants/traditions';
import {
  useBibleManifest,
  useBookText,
  useOriginalBookText,
} from '../hooks/useBibleText';
import { getExactFolioHighlightsForVerse } from '../data/scrollHighlights';
import { VerseScrollFlowInspector } from './VerseScrollFlowInspector';
import '../styles/verseProvenance.css';

export interface VerseProvenanceViewProps {
  book: BookAnalysis;
  verses: VerseProvenance[];
  manuscriptsById: Record<string, Manuscript>;
  selectedChapter: number;
  onSelectChapter: (chapter: number) => void;
  selectedVerseId: string | null;
  onSelectVerse: (verseId: string | null) => void;
  onOpenManuscript: (manuscriptId: string) => void;
  onSelectTradition?: (tradition: ManuscriptTradition) => void;
  translationId?: string;
}

type PreservationBadgeKind = 'intact' | 'fragmentary' | 'lacuna' | 'variant';

interface DisplayWitness {
  manuscriptId: string | null;
  label: string;
  siglum: string;
  tradition: VerseScrollWitness['tradition'];
  dateDisplay: string;
  ageYears2026: number;
  originalLanguage: string;
  script: string | null;
  imagePath: string | null;
  badgeKind: PreservationBadgeKind;
  badgeLabel: string;
  alignmentNote: string | null;
  readingOriginal: string | null;
  readingEnglish: string | null;
  notes: string;
}

const PRESERVATION_BADGE_TEXT: Record<PreservationBadgeKind, string> = {
  intact: 'Intact',
  fragmentary: 'Fragmentary',
  lacuna: 'Lacuna / Missing',
  variant: 'Notable Variant',
};

const CONFIDENCE_LABELS: Record<VerseProvenance['confidenceLevel'], string> = {
  high: 'High Scholarly Consensus',
  moderate: 'Moderate Consensus',
  disputed: 'Disputed Passage',
  conjectural: 'Conjectural Reconstruction',
};

const DISCOVERY_KEYWORDS = [
  'dss',
  'dead sea',
  'qumran',
  '1qisa',
  '4q',
  '11q',
  'sinaiticus',
  'vaticanus',
  'alexandrinus',
  'papyr',
  'p52',
  'p46',
  'p66',
  'p75',
  'discover',
  'chester beatty',
  'bodmer',
  'nag hammadi',
  'aleph',
];

function isDiscoveryMilestone(step: VerseTranslationStep): boolean {
  const haystack = `${step.version} ${step.textualChoiceNote}`.toLowerCase();
  return DISCOVERY_KEYWORDS.some((kw) => haystack.includes(kw));
}

function getAgeHeatColor(ageYears: number | undefined): string | undefined {
  if (!ageYears || Number.isNaN(ageYears)) return undefined;
  const minAge = 1000;
  const maxAge = 2650;
  const t = Math.max(0, Math.min(1, (ageYears - minAge) / (maxAge - minAge)));
  // Interpolate from warm paper #FAF7F1 (250, 247, 241) to warm archival ochre #E1C39E (225, 195, 158)
  const r = Math.round(250 + (225 - 250) * t);
  const g = Math.round(247 + (195 - 247) * t);
  const b = Math.round(241 + (158 - 241) * t);
  return `rgb(${r}, ${g}, ${b})`;
}

function buildSynthesizedTimeline(book: BookAnalysis): VerseTranslationStep[] {
  if (book.testament === 'OT') {
    return [
      {
        version: 'Coverdale & Geneva Bible',
        year: 1560,
        rendering: '',
        textualChoiceNote:
          'Translated from printed Rabbinic Bibles (Second Bomberg edition) reflecting the medieval Masoretic Text.',
      },
      {
        version: 'King James Version (KJV)',
        year: 1611,
        rendering: '',
        textualChoiceNote:
          'Followed the Masoretic Text almost exclusively, consulting the Septuagint and Latin Vulgate sparingly.',
      },
      {
        version: 'American Standard Version (ASV)',
        year: 1901,
        rendering: '',
        textualChoiceNote:
          'Refined Hebrew lexical accuracy from the Masoretic consonantal/vocalized tradition prior to Qumran.',
      },
      {
        version: 'Revised Standard Version (RSV)',
        year: 1952,
        rendering: '',
        textualChoiceNote:
          'Reshaped by the 1947 discovery of the Dead Sea Scrolls (Qumran) alongside Septuagint textual comparison.',
      },
      {
        version: 'English Standard Version (ESV)',
        year: 2016,
        rendering: '',
        textualChoiceNote:
          'Essentially literal revision of the 1971 RSV, anchored in BHS (Leningrad Codex) with transparent DSS/LXX footnotes.',
      },
    ];
  }

  return [
    {
      version: 'William Tyndale New Testament',
      year: 1526,
      rendering: '',
      textualChoiceNote:
        'First printed English NT translated directly from Erasmus’s Greek Textus Receptus (late Byzantine manuscripts).',
    },
    {
      version: 'King James Version (KJV)',
      year: 1611,
      rendering: '',
      textualChoiceNote:
        'Followed the Byzantine / Textus Receptus Greek tradition prior to discovery of the 4th-century Great Uncials.',
    },
    {
      version: 'Revised Version / ASV',
      year: 1901,
      rendering: '',
      textualChoiceNote:
        'Reshaped by 19th-century access to Codex Sinaiticus (א) and Codex Vaticanus (B), moving away from late Byzantine additions.',
    },
    {
      version: 'Revised Standard Version (RSV)',
      year: 1946,
      rendering: '',
      textualChoiceNote:
        'Incorporated 20th-century Egyptian NT papyri discoveries (Chester Beatty 𝔓45–𝔓47, Rylands 𝔓52) into the eclectic text.',
    },
    {
      version: 'English Standard Version (ESV)',
      year: 2016,
      rendering: '',
      textualChoiceNote:
        'Essentially literal translation aligned with the Nestle-Aland NA28 & UBS5 critical Greek text.',
    },
  ];
}

export const VerseProvenanceView: React.FC<VerseProvenanceViewProps> = ({
  book,
  verses,
  manuscriptsById,
  selectedChapter,
  onSelectChapter,
  selectedVerseId,
  onSelectVerse,
  onOpenManuscript,
  onSelectTradition,
  translationId = 'bsb',
}) => {
  const [hoveredChapter, setHoveredChapter] = useState<number | null>(null);
  const [selectedVerseNumber, setSelectedVerseNumber] = useState<number>(1);
  const [verseInputText, setVerseInputText] = useState<string>('1');
  const [stage4View, setStage4View] = useState<'esv' | 'compare'>('esv');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const activeTranslationId = translationId || 'bsb';
  const { manifest } = useBibleManifest();
  const { chapters: bookTextChapters } = useBookText(book.id, activeTranslationId, selectedChapter);
  const { chapters: originalBookChapters } = useOriginalBookText(book.id, selectedChapter);

  const translationLabel = useMemo(() => {
    const info = manifest?.translations.find((t) => t.id === activeTranslationId);
    return info?.shortName ?? activeTranslationId.toUpperCase();
  }, [activeTranslationId, manifest]);

  const manuscriptsList = useMemo(() => Object.values(manuscriptsById), [manuscriptsById]);
  const manuscriptsMap = useMemo(
    () => new Map<string, Manuscript>(Object.entries(manuscriptsById)),
    [manuscriptsById]
  );

  const chapters = useMemo(
    () => Array.from({ length: book.chapterCount }, (_, idx) => idx + 1),
    [book.chapterCount]
  );

  const chapterMetaMap = useMemo(() => {
    const map = new Map<number, ChapterOldestSource>();
    for (const entry of book.chapterOldestAges) {
      map.set(entry.chapter, entry);
    }
    return map;
  }, [book.chapterOldestAges]);

  const versesByChapter = useMemo(() => {
    const map = new Map<number, VerseProvenance[]>();
    for (const v of verses) {
      const list = map.get(v.chapter) ?? [];
      list.push(v);
      map.set(v.chapter, list);
    }
    return map;
  }, [verses]);

  const prevChapterKeyRef = useRef<string | null>(null);
  const selectedVerseNumberRef = useRef<number>(selectedVerseNumber);
  selectedVerseNumberRef.current = selectedVerseNumber;

  // Sync local verse number when book, chapter, or external selectedVerseId changes,
  // without overriding user selection of a non-curated verse on the same chapter.
  useEffect(() => {
    const chapterKey = `${book.id}:${selectedChapter}`;
    const chapterChanged = prevChapterKeyRef.current !== chapterKey;
    prevChapterKeyRef.current = chapterKey;

    const matchedById = selectedVerseId
      ? verses.find((v) => v.id === selectedVerseId) ?? null
      : null;

    if (matchedById && matchedById.chapter === selectedChapter) {
      const end = matchedById.verseEnd ?? matchedById.verse;
      const curVerse = selectedVerseNumberRef.current;
      if (chapterChanged || curVerse < matchedById.verse || curVerse > end) {
        setSelectedVerseNumber(matchedById.verse);
        setVerseInputText(String(matchedById.verse));
      }
      setStage4View('esv');
      return;
    }

    if (!chapterChanged) {
      return;
    }

    const chapterCurated = versesByChapter.get(selectedChapter) ?? [];
    if (chapterCurated.length > 0) {
      const first = chapterCurated[0];
      setSelectedVerseNumber(first.verse);
      setVerseInputText(String(first.verse));
      if (selectedVerseId !== first.id) {
        onSelectVerse(first.id);
      }
    } else {
      setSelectedVerseNumber(1);
      setVerseInputText('1');
      if (selectedVerseId !== null) {
        onSelectVerse(null);
      }
    }
    setStage4View('esv');
  }, [book.id, selectedChapter, selectedVerseId, verses, versesByChapter, onSelectVerse]);

  const activeCuratedVerse: VerseProvenance | null = useMemo(() => {
    if (selectedVerseId) {
      const byId = verses.find((v) => v.id === selectedVerseId);
      if (byId && byId.chapter === selectedChapter) {
        return byId;
      }
    }
    const chList = versesByChapter.get(selectedChapter) ?? [];
    return (
      chList.find(
        (v) =>
          selectedVerseNumber >= v.verse &&
          selectedVerseNumber <= (v.verseEnd ?? v.verse)
      ) ?? null
    );
  }, [selectedChapter, selectedVerseId, selectedVerseNumber, verses, versesByChapter]);

  const chapterMeta = chapterMetaMap.get(selectedChapter) ?? null;
  const previewChapter = hoveredChapter ?? selectedChapter;
  const previewMeta = chapterMetaMap.get(previewChapter) ?? null;
  const previewChapterCurated = versesByChapter.get(previewChapter) ?? [];

  const exactChapterVerseCount = useMemo(() => {
    const chObj = bookTextChapters?.[String(selectedChapter)];
    if (!chObj) return 0;
    const nums = Object.keys(chObj).map(Number).filter(Number.isFinite);
    return nums.length > 0 ? Math.max(...nums) : 0;
  }, [bookTextChapters, selectedChapter]);

  const currentEnglishVerseText = useMemo(() => {
    const chObj = bookTextChapters?.[String(selectedChapter)];
    return chObj?.[String(selectedVerseNumber)] ?? null;
  }, [bookTextChapters, selectedChapter, selectedVerseNumber]);

  const currentOriginalVerse = useMemo(() => {
    const chObj = originalBookChapters?.[String(selectedChapter)];
    return chObj?.[String(selectedVerseNumber)] ?? null;
  }, [originalBookChapters, selectedChapter, selectedVerseNumber]);

  const maxQuickVerse = useMemo(() => {
    if (exactChapterVerseCount > 0) {
      return exactChapterVerseCount;
    }
    if (book.chapterCount === 1) {
      return Math.max(1, book.verseCount);
    }
    const avg = Math.round(book.verseCount / Math.max(1, book.chapterCount));
    const chVerses = versesByChapter.get(selectedChapter) ?? [];
    const maxCuratedInCh = chVerses.reduce(
      (max, v) => Math.max(max, v.verseEnd ?? v.verse),
      0
    );
    return Math.min(176, Math.max(20, avg + 6, maxCuratedInCh));
  }, [book.chapterCount, book.verseCount, exactChapterVerseCount, selectedChapter, versesByChapter]);

  const maxAllowedVerse =
    exactChapterVerseCount > 0
      ? exactChapterVerseCount
      : book.chapterCount === 1
        ? book.verseCount
        : 176;

  const quickVerseNumbers = useMemo(
    () => Array.from({ length: maxQuickVerse }, (_, i) => i + 1),
    [maxQuickVerse]
  );

  const handleSelectChapter = (ch: number) => {
    onSelectChapter(ch);
    const chCurated = versesByChapter.get(ch) ?? [];
    if (chCurated.length > 0) {
      onSelectVerse(chCurated[0].id);
      setSelectedVerseNumber(chCurated[0].verse);
      setVerseInputText(String(chCurated[0].verse));
    } else {
      onSelectVerse(null);
      setSelectedVerseNumber(1);
      setVerseInputText('1');
    }
    setStage4View('esv');
  };

  const handleSelectVerseNumber = (num: number) => {
    const clamped = Math.max(1, Math.min(maxAllowedVerse, Math.floor(num)));
    setSelectedVerseNumber(clamped);
    setVerseInputText(String(clamped));
    setStage4View('esv');

    const chCurated = versesByChapter.get(selectedChapter) ?? [];
    const matching = chCurated.find(
      (v) => clamped >= v.verse && clamped <= (v.verseEnd ?? v.verse)
    );
    onSelectVerse(matching ? matching.id : null);
  };

  const handleVerseInputSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(verseInputText, 10);
    if (!Number.isNaN(parsed)) {
      handleSelectVerseNumber(parsed);
    } else {
      setVerseInputText(String(selectedVerseNumber));
    }
  };

  // Build Stage 1 witnesses (sorted oldest first)
  const stage1Witnesses: DisplayWitness[] = useMemo(() => {
    if (activeCuratedVerse) {
      const sorted = [...activeCuratedVerse.originalScrolls].sort(
        (a, b) => b.ageYears2026 - a.ageYears2026
      );
      return sorted.map((w) => {
        const ms = w.manuscriptId ? manuscriptsById[w.manuscriptId] : undefined;
        const cov = ms?.coverage.find((c) => c.bookId === book.id);
        let badgeKind: PreservationBadgeKind = 'intact';
        let alignmentNote: string | null = null;

        if (w.status === 'variant') {
          badgeKind = 'variant';
          alignmentNote = 'Differs from ESV main text';
        } else if (w.status === 'lacuna' || w.status === 'absent') {
          badgeKind = 'lacuna';
          alignmentNote = w.status === 'absent' ? 'Omitted in witness' : 'Damaged / lacuna';
        } else {
          badgeKind = cov?.completeness === 'fragmentary' ? 'fragmentary' : 'intact';
          alignmentNote = 'Aligns with ESV';
        }

        return {
          manuscriptId: w.manuscriptId,
          label: w.label,
          siglum: w.siglum,
          tradition: w.tradition,
          dateDisplay: w.dateDisplay,
          ageYears2026: w.ageYears2026,
          originalLanguage: w.originalLanguage,
          script: ms?.script ?? null,
          imagePath: ms?.imagePath ?? null,
          badgeKind,
          badgeLabel: PRESERVATION_BADGE_TEXT[badgeKind],
          alignmentNote,
          readingOriginal: w.readingOriginal || null,
          readingEnglish: w.readingEnglish || null,
          notes: w.notes,
        };
      });
    }

    // Synthesized chapter-level extant witness coverage
    const candidateIds = new Set<string>();
    if (chapterMeta?.oldestManuscriptId) {
      candidateIds.add(chapterMeta.oldestManuscriptId);
    }
    for (const id of chapterMeta?.witnessManuscriptIds ?? []) {
      candidateIds.add(id);
    }
    for (const id of book.manuscriptIds) {
      const ms = manuscriptsById[id];
      if (!ms) continue;
      if (
        ms.coverage.some(
          (cov) => cov.bookId === book.id && cov.chapters.includes(selectedChapter)
        )
      ) {
        candidateIds.add(id);
      }
    }

    // Fallback to complete book witnesses if chapter coverage wasn't itemized
    if (candidateIds.size === 0) {
      for (const id of book.manuscriptIds) {
        const ms = manuscriptsById[id];
        if (!ms) continue;
        if (
          ms.coverage.some(
            (cov) => cov.bookId === book.id && cov.completeness === 'complete'
          )
        ) {
          candidateIds.add(id);
        }
      }
    }

    const witnesses: DisplayWitness[] = [];
    for (const id of candidateIds) {
      const ms = manuscriptsById[id];
      if (!ms) continue;
      const cov = ms.coverage.find((c) => c.bookId === book.id);
      const badgeKind: PreservationBadgeKind =
        cov?.completeness === 'complete' ? 'intact' : 'fragmentary';
      const ranges =
        cov && cov.verseRanges.length > 0 ? cov.verseRanges.join(', ') : `Ch. ${selectedChapter}`;
      witnesses.push({
        manuscriptId: ms.id,
        label: ms.name,
        siglum: ms.siglum,
        tradition: ms.tradition,
        dateDisplay: ms.dateDisplay,
        ageYears2026: ms.ageYears2026,
        originalLanguage: ms.language,
        script: ms.script,
        imagePath: ms.imagePath,
        badgeKind,
        badgeLabel: PRESERVATION_BADGE_TEXT[badgeKind],
        alignmentNote: cov
          ? `${cov.completeness === 'complete' ? 'Complete book' : 'Partial coverage'} (${ranges})`
          : `Chapter ${selectedChapter} witness`,
        readingOriginal: null,
        readingEnglish: null,
        notes: `${ms.summary} Covers ${ranges} in ${book.name}; click to inspect full archival record and folio links.`,
      });
    }

    witnesses.sort((a, b) => b.ageYears2026 - a.ageYears2026 || a.label.localeCompare(b.label));
    return witnesses;
  }, [activeCuratedVerse, book.id, book.manuscriptIds, book.name, chapterMeta, manuscriptsById, selectedChapter]);

  // Stage 3 timeline (sorted chronologically)
  const timelineSteps: VerseTranslationStep[] = useMemo(() => {
    if (activeCuratedVerse) {
      return [...activeCuratedVerse.translationEfforts].sort((a, b) => a.year - b.year);
    }
    return buildSynthesizedTimeline(book);
  }, [activeCuratedVerse, book]);

  // Stage 4 comparable alternative readings
  const comparableReadings = useMemo(() => {
    if (!activeCuratedVerse) return [];
    return stage1Witnesses.filter(
      (w) => Boolean(w.readingEnglish) || Boolean(w.readingOriginal)
    );
  }, [activeCuratedVerse, stage1Witnesses]);

  const activeReference = activeCuratedVerse
    ? activeCuratedVerse.reference
    : `${book.name} ${selectedChapter}:${selectedVerseNumber}`;

  const criticalEditionName =
    book.testament === 'OT'
      ? 'Biblia Hebraica Stuttgartensia (BHS) / BHQ'
      : 'Nestle-Aland NA28 & UBS5';

  const sourceBasisSummary = book.sourcePercentages
    .map((s) => `${s.label} (${s.percentage}%)`)
    .join(' · ');

  const chapterCuratedList = versesByChapter.get(selectedChapter) ?? [];

  return (
    <div className="vpv-root">
      {/* Quick Jump to Notable Textual Decisions */}
      {verses.length > 0 && (
        <div className="vpv-quickjump">
          <div className="vpv-quickjump-header">
            <span className="eyebrow">
              Quick Jump to Notable Textual Decisions ({verses.length})
            </span>
            <span style={{ fontSize: '0.76rem', color: 'var(--ink-secondary)' }}>
              <span className="vpv-terracotta-dot" style={{ marginRight: 5 }} />
              Terracotta dot marks editorial assumption / notable variant
            </span>
          </div>
          <div className="vpv-quickjump-pills">
            {verses.map((v) => {
              const isActive = activeCuratedVerse?.id === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  className={`vpv-pill ${isActive ? 'is-active' : ''}`}
                  onClick={() => {
                    onSelectChapter(v.chapter);
                    onSelectVerse(v.id);
                    setSelectedVerseNumber(v.verse);
                    setVerseInputText(String(v.verse));
                    setStage4View('esv');
                  }}
                >
                  {v.hasTextualAssumption && <span className="vpv-terracotta-dot" aria-hidden="true" />}
                  <span>{v.reference}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Chapter Matrix */}
      <div className="vpv-chapter-section">
        <div className="vpv-chapter-header">
          <span className="eyebrow">
            Chapter Provenance Matrix ({book.chapterCount}{' '}
            {book.chapterCount === 1 ? 'Chapter' : 'Chapters'})
          </span>
          <div className="vpv-legend-inline">
            <span className="vpv-legend-chip">
              <span>Newer</span>
              <span className="vpv-age-swatch-bar" aria-hidden="true" />
              <span>Older witness</span>
            </span>
            <span className="vpv-legend-chip">
              <span className="vpv-terracotta-dot" aria-hidden="true" />
              <span>Curated spotlight / textual note</span>
            </span>
          </div>
        </div>

        <div className="vpv-chapter-grid" role="list" aria-label="Chapters">
          {chapters.map((ch) => {
            const meta = chapterMetaMap.get(ch);
            const hasSpotlight = (versesByChapter.get(ch)?.length ?? 0) > 0;
            const hasNotableDot = hasSpotlight || Boolean(meta?.hasTextualVariantNote);
            const isSelected = ch === selectedChapter;
            const bgTint = getAgeHeatColor(meta?.ageYears2026);

            return (
              <button
                key={ch}
                type="button"
                className={`vpv-chapter-cell ${isSelected ? 'is-selected' : ''}`}
                style={bgTint && !isSelected ? { backgroundColor: bgTint } : undefined}
                onClick={() => handleSelectChapter(ch)}
                onMouseEnter={() => setHoveredChapter(ch)}
                onMouseLeave={() => setHoveredChapter(null)}
                onFocus={() => setHoveredChapter(ch)}
                onBlur={() => setHoveredChapter(null)}
                title={
                  meta
                    ? `Ch. ${ch}: ${meta.oldestManuscriptSiglum} (${meta.dateDisplay}, ~${Math.round(meta.ageYears2026).toLocaleString()} yrs)`
                    : `Chapter ${ch}`
                }
                aria-current={isSelected ? 'true' : undefined}
              >
                <span>{ch}</span>
                {hasNotableDot && <span className="vpv-chapter-dot" aria-hidden="true" />}
              </button>
            );
          })}
        </div>

        {/* Hover / Active Chapter Preview Bar */}
        <div className="vpv-chapter-banner" aria-live="polite">
          <div className="vpv-chapter-banner-meta">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span className="eyebrow">
                {hoveredChapter !== null ? `Previewing Chapter ${previewChapter}` : `Chapter ${previewChapter} Oldest Extant Witness`}
              </span>
              {previewChapterCurated.length > 0 && (
                <span className="vpv-mode-badge is-curated">
                  {previewChapterCurated.length} spotlight{' '}
                  {previewChapterCurated.length === 1 ? 'verse' : 'verses'}
                </span>
              )}
              {previewMeta?.hasTextualVariantNote && (
                <span className="vpv-mode-badge" style={{ color: 'var(--accent-assumption)', borderColor: 'rgba(179,75,58,0.35)' }}>
                  Textual variant note
                </span>
              )}
            </div>

            {previewMeta ? (
              <div style={{ fontSize: '0.91rem', marginTop: 2 }}>
                <strong>{previewMeta.oldestManuscriptName}</strong>{' '}
                <span className="siglum">{previewMeta.oldestManuscriptSiglum}</span>{' '}
                <span className="vpv-chapter-banner-sub">
                  · {previewMeta.dateDisplay} (~{Math.round(previewMeta.ageYears2026).toLocaleString()} yrs old) ·{' '}
                  {previewMeta.witnessCount} cataloged {previewMeta.witnessCount === 1 ? 'witness' : 'witnesses'}
                  {previewMeta.note ? ` — ${previewMeta.note}` : ''}
                </span>
              </div>
            ) : (
              <div className="vpv-chapter-banner-sub" style={{ marginTop: 2 }}>
                Oldest book-level witness: {book.oldestSourceDateDisplay} (~
                {Math.round(book.oldestSourceAgeYears).toLocaleString()} yrs). Click to inspect chapter coverage.
              </div>
            )}
          </div>

          {previewMeta && manuscriptsById[previewMeta.oldestManuscriptId] && (
            <button
              type="button"
              className="btn-archival"
              onClick={() => onOpenManuscript(previewMeta.oldestManuscriptId)}
            >
              Inspect {previewMeta.oldestManuscriptSiglum}
            </button>
          )}
        </div>
      </div>

      {/* Chapter Verses & Any-Verse Picker */}
      <div className="vpv-verse-picker">
        <div className="vpv-verse-controls">
          <div>
            <span className="eyebrow">
              Verse Selector · {book.name} Chapter {selectedChapter}
            </span>
            <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
              {chapterCuratedList.length > 0
                ? 'Select a highlighted spotlight verse or pick any verse number to inspect manuscript coverage.'
                : 'Pick any verse number below to inspect chapter-level manuscript coverage and critical-text lineage.'}
            </div>
          </div>

          <form className="vpv-verse-input-group" onSubmit={handleVerseInputSubmit}>
            <label htmlFor="vpv-verse-number" className="eyebrow" style={{ fontSize: '0.68rem' }}>
              Jump to v.
            </label>
            <input
              id="vpv-verse-number"
              type="number"
              min={1}
              max={maxAllowedVerse}
              value={verseInputText}
              onChange={(e) => setVerseInputText(e.target.value)}
              className="vpv-verse-input"
            />
            <button type="submit" className="btn-archival" style={{ padding: '5px 10px', fontSize: '0.78rem' }}>
              Go
            </button>
          </form>
        </div>

        {chapterCuratedList.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
            <span className="eyebrow" style={{ fontSize: '0.67rem', marginRight: 4 }}>
              Ch. {selectedChapter} Spotlights:
            </span>
            {chapterCuratedList.map((v) => {
              const isActive = activeCuratedVerse?.id === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  className={`vpv-pill ${isActive ? 'is-active' : ''}`}
                  style={{ padding: '4px 10px', fontSize: '0.78rem' }}
                  onClick={() => {
                    onSelectVerse(v.id);
                    setSelectedVerseNumber(v.verse);
                    setVerseInputText(String(v.verse));
                    setStage4View('esv');
                  }}
                >
                  {v.hasTextualAssumption && <span className="vpv-terracotta-dot" aria-hidden="true" />}
                  <span>
                    v. {v.verse}
                    {v.verseEnd ? `–${v.verseEnd}` : ''}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <div className="vpv-verse-grid" aria-label={`Verses in ${book.name} ${selectedChapter}`}>
          {quickVerseNumbers.map((num) => {
            const curatedMatch = chapterCuratedList.find(
              (v) => num >= v.verse && num <= (v.verseEnd ?? v.verse)
            );
            const hasExactScroll =
              getExactFolioHighlightsForVerse(book.id, selectedChapter, num).length > 0;
            const isSelected = activeCuratedVerse
              ? num >= activeCuratedVerse.verse &&
                num <= (activeCuratedVerse.verseEnd ?? activeCuratedVerse.verse)
              : num === selectedVerseNumber;

            return (
              <button
                key={num}
                type="button"
                className={`vpv-verse-btn ${curatedMatch || hasExactScroll ? 'is-curated' : ''} ${
                  isSelected ? 'is-selected' : ''
                }`}
                onClick={() => handleSelectVerseNumber(num)}
                title={
                  curatedMatch
                    ? `${curatedMatch.reference} (Curated textual provenance)`
                    : hasExactScroll
                      ? `${book.name} ${selectedChapter}:${num} (Exact folio scroll letters)`
                      : `${book.name} ${selectedChapter}:${num}`
                }
              >
                {num}
                {(curatedMatch?.hasTextualAssumption || hasExactScroll) && (
                  <span
                    className="vpv-terracotta-dot"
                    style={{
                      width: 4,
                      height: 4,
                      backgroundColor: curatedMatch?.hasTextualAssumption
                        ? undefined
                        : 'var(--accent-dss)',
                    }}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Passage Banner */}
      <div className="vpv-passage-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <h4 className="font-serif" style={{ margin: 0, fontSize: '1.45rem', fontWeight: 600 }}>
            {activeReference}
          </h4>
          {activeCuratedVerse ? (
            <span className="vpv-mode-badge is-curated">
              <Sparkles size={12} />
              Curated Scholarly Provenance
            </span>
          ) : (
            <span className="vpv-mode-badge is-coverage">
              <BookOpen size={12} />
              Manuscript Coverage Provenance Chain
            </span>
          )}
        </div>

        <span style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
          {activeCuratedVerse
            ? `Annotated witness readings, critical apparatus & ESV lineage`
            : `Full ${translationLabel} text, original-language key words & ${
                book.testament === 'OT' ? 'BHS' : 'NA28 / UBS5'
              } witness coverage`}
        </span>
      </div>

      {/* Intermediate Verse Flow, Key Words & Highlighted Scroll Letters */}
      <VerseScrollFlowInspector
        book={book}
        chapter={selectedChapter}
        verse={selectedVerseNumber}
        englishText={currentEnglishVerseText}
        translationLabel={translationLabel}
        originalVerse={currentOriginalVerse}
        curatedProvenance={activeCuratedVerse}
        manuscripts={manuscriptsList}
        manuscriptsById={manuscriptsMap}
        onSelectManuscript={onOpenManuscript}
        onSelectTradition={onSelectTradition}
      />

      {/* 4-Stage Horizontal Provenance Pipeline */}
      <div className="vpv-pipeline" role="region" aria-label={`${activeReference} 4-Stage Provenance Pipeline`}>
        {/* STAGE 1: Original & Earliest Extant Scrolls */}
        <section className="vpv-stage-col" aria-label="Stage 1: Original & Earliest Extant Scrolls">
          <div className="vpv-stage-head">
            <span className="eyebrow" style={{ fontSize: '0.67rem' }}>
              Stage 01 · {stage1Witnesses.length} {stage1Witnesses.length === 1 ? 'Witness' : 'Witnesses'}
            </span>
            <h5 className="vpv-stage-title">Original &amp; Earliest Extant Scrolls</h5>
          </div>

          <div className="vpv-scroll-list">
            {stage1Witnesses.length === 0 ? (
              <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', padding: '6px 2px' }}>
                No chapter-specific manuscript records loaded in this dataset slice for {book.name}{' '}
                {selectedChapter}.
              </div>
            ) : (
              stage1Witnesses.map((w, idx) => {
                const linkedMs = w.manuscriptId ? manuscriptsById[w.manuscriptId] : undefined;
                const canOpen = Boolean(linkedMs);
                const imgKey = `${w.manuscriptId ?? w.siglum}-${idx}`;
                const showThumb = Boolean(w.imagePath) && !failedImages[imgKey];
                const traditionColor = getTraditionColor(w.tradition);
                const traditionShort = TRADITION_META[w.tradition]?.shortLabel ?? w.tradition;

                const cardBody = (
                  <>
                    <div className="vpv-scroll-top">
                      {showThumb && (
                        <img
                          src={assetUrl(w.imagePath!)}
                          alt={w.label}
                          className="vpv-scroll-thumb"
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [imgKey]: true }))
                          }
                        />
                      )}
                      <div className="vpv-scroll-title-block">
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, alignItems: 'flex-start' }}>
                          <span className="vpv-scroll-name">{w.label}</span>
                          <span className="siglum" style={{ fontSize: '0.73rem' }}>
                            {w.siglum}
                          </span>
                        </div>
                        <div className="vpv-scroll-meta">
                          <span className="font-mono">{w.dateDisplay}</span> · ~
                          {Math.round(w.ageYears2026).toLocaleString()} yrs ·{' '}
                          <span style={{ color: traditionColor, fontWeight: 600 }}>
                            {traditionShort}
                          </span>
                        </div>
                        <div className="vpv-scroll-meta">
                          {w.originalLanguage}
                          {w.script ? ` · ${w.script}` : ''}
                        </div>
                      </div>
                    </div>

                    <div className="vpv-status-row">
                      <span className={`vpv-status-badge is-${w.badgeKind}`}>
                        {w.badgeLabel}
                      </span>
                      {w.alignmentNote && (
                        <span style={{ fontSize: '0.72rem', color: 'var(--ink-secondary)' }}>
                          {w.alignmentNote}
                        </span>
                      )}
                    </div>

                    {w.readingOriginal && (
                      <div className="vpv-original-reading" dir="auto">
                        {w.readingOriginal}
                      </div>
                    )}

                    {w.readingEnglish && (
                      <div className="vpv-reading-gloss">“{w.readingEnglish}”</div>
                    )}

                    <div style={{ fontSize: '0.79rem', color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
                      {w.notes}
                    </div>

                    {canOpen && (
                      <div
                        className="font-mono"
                        style={{
                          fontSize: '0.72rem',
                          color: 'var(--accent-mt)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        <span>Inspect {w.siglum}</span>
                        <ExternalLink size={11} />
                      </div>
                    )}
                  </>
                );

                return canOpen ? (
                  <button
                    key={`${w.siglum}-${idx}`}
                    type="button"
                    className="vpv-scroll-card is-clickable"
                    style={{ borderTop: `3px solid ${traditionColor}` }}
                    onClick={() => onOpenManuscript(w.manuscriptId!)}
                  >
                    {cardBody}
                  </button>
                ) : (
                  <div
                    key={`${w.siglum}-${idx}`}
                    className="vpv-scroll-card"
                    style={{ borderTop: `3px solid ${traditionColor}` }}
                  >
                    {cardBody}
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Connector 1 -> 2 */}
        <div className="vpv-arrow-col" aria-hidden="true">
          <ArrowRight size={16} className="vpv-arrow-horizontal" />
          <ArrowDown size={16} className="vpv-arrow-vertical" />
        </div>

        {/* STAGE 2: Consolidated Critical Solution & Textual Assumptions */}
        <section
          className="vpv-stage-col"
          aria-label="Stage 2: Consolidated Critical Solution & Textual Assumptions"
        >
          <div className="vpv-stage-head">
            <span className="eyebrow" style={{ fontSize: '0.67rem' }}>
              Stage 02 · Critical Text
            </span>
            <h5 className="vpv-stage-title">Consolidated Solution &amp; Assumptions</h5>
          </div>

          {activeCuratedVerse ? (
            <>
              <div className="vpv-edition-card">
                <span className="eyebrow" style={{ fontSize: '0.66rem' }}>
                  Critical Edition
                </span>
                <div style={{ fontWeight: 600, fontSize: '0.88rem', lineHeight: 1.35 }}>
                  {activeCuratedVerse.consolidatedSolution.edition}
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
                  <strong>Basis:</strong> {activeCuratedVerse.consolidatedSolution.textualBasis}
                </div>
              </div>

              <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
                <strong style={{ color: 'var(--ink-primary)' }}>How Witnesses Reconcile:</strong>{' '}
                {activeCuratedVerse.consolidatedSolution.scholarlyRationale}
              </div>

              {activeCuratedVerse.hasTextualAssumption ? (
                <div className="vpv-assumption-box" role="note" aria-label="Textual Assumption Callout">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        fontWeight: 600,
                        fontSize: '0.82rem',
                        color: '#963829',
                      }}
                    >
                      <AlertTriangle size={14} />
                      Textual Assumption / Editorial Decision
                    </span>
                    <span className={`vpv-confidence-pill is-${activeCuratedVerse.confidenceLevel}`}>
                      {CONFIDENCE_LABELS[activeCuratedVerse.confidenceLevel]}
                    </span>
                  </div>

                  {activeCuratedVerse.assumptionSummary && (
                    <p style={{ margin: 0, fontSize: '0.82rem', lineHeight: 1.48, color: 'var(--ink-primary)' }}>
                      {activeCuratedVerse.assumptionSummary}
                    </p>
                  )}

                  {activeCuratedVerse.consolidatedSolution.assumptionsRequired.length > 0 && (
                    <ul style={{ margin: 0, paddingLeft: 16, fontSize: '0.79rem', color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
                      {activeCuratedVerse.consolidatedSolution.assumptionsRequired.map((req, idx) => (
                        <li key={idx} style={{ marginBottom: 3 }}>
                          {req}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : (
                <div className="vpv-consensus-box">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        fontWeight: 600,
                        fontSize: '0.81rem',
                        color: '#39553e',
                      }}
                    >
                      <CheckCircle2 size={14} />
                      Direct Witness Consensus
                    </span>
                    <span className={`vpv-confidence-pill is-${activeCuratedVerse.confidenceLevel}`}>
                      {CONFIDENCE_LABELS[activeCuratedVerse.confidenceLevel]}
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
                    No conjectural reconstruction or disputed omission affects the translation of{' '}
                    {activeCuratedVerse.reference}.
                  </p>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="vpv-edition-card">
                <span className="eyebrow" style={{ fontSize: '0.66rem' }}>
                  Standard Critical Edition
                </span>
                <div style={{ fontWeight: 600, fontSize: '0.88rem', lineHeight: 1.35 }}>
                  {criticalEditionName}
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
                  <strong>Book Witness Profile:</strong> {sourceBasisSummary}
                </div>
              </div>

              <div style={{ fontSize: '0.81rem', color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
                {book.testament === 'OT'
                  ? `For ${book.name} ${selectedChapter}:${selectedVerseNumber}, the ESV follows the diplomatic Masoretic Text of BHS (Leningrad Codex B19ᴬ), cross-checked against Dead Sea Scrolls and Septuagint witnesses where preserved.`
                  : `For ${book.name} ${selectedChapter}:${selectedVerseNumber}, the ESV follows the eclectic NA28 / UBS5 critical Greek text weighing early papyri and 4th–5th century Alexandrian uncials.`}
              </div>

              {chapterMeta?.hasTextualVariantNote || chapterMeta?.note ? (
                <div className="vpv-assumption-box">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: '0.81rem', color: '#963829' }}>
                    <AlertTriangle size={14} />
                    Chapter-Level Scholarly Note
                  </div>
                  <p style={{ margin: 0, fontSize: '0.81rem', lineHeight: 1.45 }}>
                    {chapterMeta.note ?? book.textualAssumptionsSummary.summary}
                  </p>
                </div>
              ) : (
                <div className="vpv-consensus-box">
                  <span style={{ fontWeight: 600, fontSize: '0.8rem', color: '#39553e' }}>
                    Standard Critical Alignment
                  </span>
                  <p style={{ margin: 0, fontSize: '0.79rem', color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
                    Book-wide assumption profile: <strong>{book.textualAssumptionsSummary.assumptionLevel}</strong>.{' '}
                    {book.textualAssumptionsSummary.summary}
                  </p>
                </div>
              )}
            </>
          )}
        </section>

        {/* Connector 2 -> 3 */}
        <div className="vpv-arrow-col" aria-hidden="true">
          <ArrowRight size={16} className="vpv-arrow-horizontal" />
          <ArrowDown size={16} className="vpv-arrow-vertical" />
        </div>

        {/* STAGE 3: Translation Efforts */}
        <section className="vpv-stage-col" aria-label="Stage 3: Translation Efforts">
          <div className="vpv-stage-head">
            <span className="eyebrow" style={{ fontSize: '0.67rem' }}>
              Stage 03 · English Lineage
            </span>
            <h5 className="vpv-stage-title">Translation Efforts</h5>
          </div>

          <div className="vpv-timeline">
            {timelineSteps.map((step, idx) => {
              const discovery = isDiscoveryMilestone(step);
              const isEsv = step.version.toUpperCase().includes('ESV');
              return (
                <div
                  key={`${step.version}-${step.year}-${idx}`}
                  className={`vpv-timeline-item ${discovery ? 'is-discovery' : ''} ${
                    isEsv ? 'is-esv' : ''
                  }`}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                    <strong style={{ fontSize: '0.82rem', color: 'var(--ink-primary)' }}>
                      {step.version}
                    </strong>
                    <span className="font-mono" style={{ fontSize: '0.73rem', color: 'var(--ink-secondary)' }}>
                      {step.year}
                    </span>
                  </div>

                  {discovery && (
                    <span className="vpv-discovery-tag">
                      <Sparkles size={11} />
                      Manuscript Discovery Impact
                    </span>
                  )}

                  {step.rendering && (
                    <div className="vpv-reading-gloss" style={{ fontSize: '0.92rem' }}>
                      “{step.rendering}”
                    </div>
                  )}

                  <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)', lineHeight: 1.43 }}>
                    {step.textualChoiceNote}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Connector 3 -> 4 */}
        <div className="vpv-arrow-col" aria-hidden="true">
          <ArrowRight size={16} className="vpv-arrow-horizontal" />
          <ArrowDown size={16} className="vpv-arrow-vertical" />
        </div>

        {/* STAGE 4: English Text (ESV) */}
        <section className="vpv-stage-col" aria-label="Stage 4: English Text (ESV)">
          <div className="vpv-stage-head">
            <span className="eyebrow" style={{ fontSize: '0.67rem' }}>
              Stage 04 · Final Rendering
            </span>
            <h5 className="vpv-stage-title">English Text (ESV)</h5>
          </div>

          {activeCuratedVerse ? (
            <div className="vpv-esv-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <span className="eyebrow" style={{ fontSize: '0.67rem' }}>
                  {activeCuratedVerse.esvResult.edition}
                </span>

                {comparableReadings.length > 0 && (
                  <div className="vpv-toggle-group" role="tablist" aria-label="Reading comparison mode">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={stage4View === 'esv'}
                      className={`vpv-toggle-btn ${stage4View === 'esv' ? 'is-active' : ''}`}
                      onClick={() => setStage4View('esv')}
                    >
                      ESV Text
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={stage4View === 'compare'}
                      className={`vpv-toggle-btn ${stage4View === 'compare' ? 'is-active' : ''}`}
                      onClick={() => setStage4View('compare')}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <GitCompare size={11} />
                        Compare Readings
                      </span>
                    </button>
                  </div>
                )}
              </div>

              {stage4View === 'esv' ? (
                <>
                  <blockquote className="vpv-esv-quote">
                    “{activeCuratedVerse.esvText}”
                    {activeCuratedVerse.esvFootnotes.map((_, idx) => (
                      <span key={idx} className="vpv-footnote-ref">
                        [{idx + 1}]
                      </span>
                    ))}
                  </blockquote>

                  {activeCuratedVerse.esvFootnotes.length > 0 && (
                    <div className="vpv-footnotes-list">
                      <span className="eyebrow" style={{ fontSize: '0.66rem' }}>
                        ESV Textual Footnotes
                      </span>
                      {activeCuratedVerse.esvFootnotes.map((fn, idx) => (
                        <div key={idx} style={{ lineHeight: 1.45 }}>
                          <span className="font-mono" style={{ color: 'var(--accent-assumption)', marginRight: 5 }}>
                            [{idx + 1}]
                          </span>
                          <span>{fn}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div
                    style={{
                      fontSize: '0.79rem',
                      color: 'var(--ink-secondary)',
                      lineHeight: 1.45,
                      paddingTop: 6,
                      borderTop: '1px solid var(--rule-hairline)',
                    }}
                  >
                    <div>{activeCuratedVerse.esvResult.renderingNote}</div>
                    {activeCuratedVerse.esvResult.footnoteExplanation && (
                      <div style={{ marginTop: 4 }}>
                        <strong>Footnotes:</strong> {activeCuratedVerse.esvResult.footnoteExplanation}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ padding: '9px 10px', background: 'var(--bg-parchment)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--rule-hairline)' }}>
                    <div className="eyebrow" style={{ fontSize: '0.65rem', marginBottom: 4 }}>
                      ESV Main Text ({activeCuratedVerse.reference})
                    </div>
                    <div className="font-serif" style={{ fontSize: '1.08rem', lineHeight: 1.4 }}>
                      “{activeCuratedVerse.esvText}”
                    </div>
                  </div>

                  {comparableReadings.map((w, idx) => (
                    <div
                      key={`${w.siglum}-${idx}`}
                      className="vpv-compare-card"
                      style={{
                        borderLeftColor:
                          w.badgeKind === 'variant'
                            ? 'var(--accent-assumption)'
                            : getTraditionColor(w.tradition),
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                        <strong style={{ fontSize: '0.79rem' }}>
                          {w.label} ({w.siglum})
                        </strong>
                        <span className="font-mono" style={{ fontSize: '0.71rem', color: 'var(--ink-secondary)' }}>
                          {w.dateDisplay}
                        </span>
                      </div>
                      {w.readingEnglish && (
                        <div className="font-serif" style={{ fontSize: '1rem', fontStyle: 'italic', lineHeight: 1.38 }}>
                          “{w.readingEnglish}”
                        </div>
                      )}
                      {w.readingOriginal && (
                        <div className="font-mono" dir="auto" style={{ fontSize: '0.74rem', color: 'var(--ink-secondary)' }}>
                          {w.readingOriginal}
                        </div>
                      )}
                      <div style={{ fontSize: '0.75rem', color: 'var(--ink-secondary)' }}>
                        {w.notes}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="vpv-esv-card">
              <span className="eyebrow" style={{ fontSize: '0.67rem' }}>
                {translationLabel} Full Text · {book.name} {selectedChapter}:{selectedVerseNumber}
              </span>

              {currentEnglishVerseText ? (
                <blockquote className="vpv-esv-quote">
                  “{currentEnglishVerseText}”
                </blockquote>
              ) : (
                <div
                  className="font-serif"
                  style={{
                    fontSize: '1.2rem',
                    fontWeight: 600,
                    lineHeight: 1.35,
                    paddingLeft: 12,
                    borderLeft: '2px solid var(--rule-strong)',
                  }}
                >
                  {book.name} {selectedChapter}:{selectedVerseNumber}
                </div>
              )}

              <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
                Paired with ESV critical basis:{' '}
                <strong>{book.testament === 'OT' ? 'BHS (Masoretic base)' : 'NA28 / UBS5 (Eclectic Greek)'}</strong>{' '}
                under the chapter-level witness coverage shown in Stage 1.
              </p>

              <p style={{ margin: 0, fontSize: '0.79rem', color: 'var(--ink-muted)', lineHeight: 1.45 }}>
                Full public-domain text ({translationLabel}) is provided alongside curated ESV
                spotlight quotations and apparatus footnotes.
              </p>

              {verses.length > 0 && (
                <button
                  type="button"
                  className="btn-archival"
                  style={{ alignSelf: 'flex-start', fontSize: '0.78rem', padding: '5px 10px' }}
                  onClick={() => {
                    const target = chapterCuratedList[0] ?? verses[0];
                    onSelectChapter(target.chapter);
                    onSelectVerse(target.id);
                    setSelectedVerseNumber(target.verse);
                    setVerseInputText(String(target.verse));
                    setStage4View('esv');
                  }}
                >
                  <Sparkles size={13} />
                  <span>
                    Jump to {chapterCuratedList[0]?.reference ?? verses[0].reference}
                  </span>
                </button>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
