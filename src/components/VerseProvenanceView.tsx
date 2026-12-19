import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  GitCompare,
  Sparkles,
} from 'lucide-react';
import type {
  BookAnalysis,
  ChapterOldestSource,
  Manuscript,
  ManuscriptTradition,
  VerseProvenance,
  VerseTranslationStep,
} from '../types/bible';
import { getTraditionColor } from '../constants/traditions';
import {
  PRESERVATION_BADGE_TEXT,
  Stage1WitnessCard,
  type DisplayWitness,
  type PreservationBadgeKind,
} from './Stage1WitnessCard';
import {
  useBibleManifest,
  useBookText,
  useOriginalBookText,
} from '../hooks/useBibleText';
import { getExactFolioHighlightsForVerse } from '../data/scrollHighlights';
import { VerseScrollFlowInspector } from './VerseScrollFlowInspector';
import { useLanguage } from '../i18n';
import { localizeBookName } from '../i18n/bibleBooks';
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

const DISCOVERY_KEYWORDS = [
  'dss',
  'dead sea',
  'qumran',
  'qumrán',
  '1qisa',
  '4q',
  '11q',
  'sinaiticus',
  'sinaítico',
  'vaticanus',
  'alexandrinus',
  'papyr',
  'papiro',
  'p52',
  'p46',
  'p66',
  'p75',
  'discover',
  'descubr',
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

type TranslateFn = (key: string, vars?: Record<string, string | number>) => string;

function buildSynthesizedTimeline(book: BookAnalysis, t: TranslateFn): VerseTranslationStep[] {
  if (book.testament === 'OT') {
    return [
      {
        version: 'Coverdale & Geneva Bible',
        year: 1560,
        rendering: '',
        textualChoiceNote: t('provenance.timeline.ot1'),
      },
      {
        version: 'King James Version (KJV)',
        year: 1611,
        rendering: '',
        textualChoiceNote: t('provenance.timeline.ot2'),
      },
      {
        version: 'American Standard Version (ASV)',
        year: 1901,
        rendering: '',
        textualChoiceNote: t('provenance.timeline.ot3'),
      },
      {
        version: 'Revised Standard Version (RSV)',
        year: 1952,
        rendering: '',
        textualChoiceNote: t('provenance.timeline.ot4'),
      },
      {
        version: 'English Standard Version (ESV)',
        year: 2016,
        rendering: '',
        textualChoiceNote: t('provenance.timeline.ot5'),
      },
    ];
  }

  return [
    {
      version: 'William Tyndale New Testament',
      year: 1526,
      rendering: '',
      textualChoiceNote: t('provenance.timeline.nt1'),
    },
    {
      version: 'King James Version (KJV)',
      year: 1611,
      rendering: '',
      textualChoiceNote: t('provenance.timeline.nt2'),
    },
    {
      version: 'Revised Version / ASV',
      year: 1901,
      rendering: '',
      textualChoiceNote: t('provenance.timeline.nt3'),
    },
    {
      version: 'Revised Standard Version (RSV)',
      year: 1946,
      rendering: '',
      textualChoiceNote: t('provenance.timeline.nt4'),
    },
    {
      version: 'English Standard Version (ESV)',
      year: 2016,
      rendering: '',
      textualChoiceNote: t('provenance.timeline.nt5'),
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
  const { t, lang } = useLanguage();
  const displayBookName = localizeBookName(book.id, lang);
  const [hoveredChapter, setHoveredChapter] = useState<number | null>(null);
  const [selectedVerseNumber, setSelectedVerseNumber] = useState<number>(1);
  const [verseInputText, setVerseInputText] = useState<string>('1');
  const [stage4View, setStage4View] = useState<'esv' | 'compare'>('esv');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [expandedDetails, setExpandedDetails] = useState<Record<string, boolean>>({});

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
          alignmentNote = t('provenance.align.differs');
        } else if (w.status === 'lacuna' || w.status === 'absent') {
          badgeKind = 'lacuna';
          alignmentNote =
            w.status === 'absent'
              ? t('provenance.align.omitted')
              : t('provenance.align.lacuna');
        } else {
          badgeKind = cov?.completeness === 'fragmentary' ? 'fragmentary' : 'intact';
          alignmentNote = t('provenance.align.aligns');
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
          verseSpecificNote: w.notes || null,
          genericSummary: ms?.summary ?? null,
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
        cov && cov.verseRanges.length > 0
          ? cov.verseRanges.join(', ')
          : t('provenance.chShort', { ch: selectedChapter });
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
          ? `${cov.completeness === 'complete' ? t('provenance.completeBook') : t('provenance.partialCoverage')} (${ranges})`
          : t('provenance.chapterWitness', { ch: selectedChapter }),
        readingOriginal: null,
        readingEnglish: null,
        verseSpecificNote: null,
        genericSummary: ms.summary,
        notes: t('provenance.synthNotes', { summary: ms.summary, ranges, book: displayBookName }),
      });
    }

    witnesses.sort((a, b) => b.ageYears2026 - a.ageYears2026 || a.label.localeCompare(b.label));
    return witnesses;
  }, [activeCuratedVerse, book.id, book.manuscriptIds, displayBookName, chapterMeta, manuscriptsById, selectedChapter, t]);

  // Stage 3 timeline (sorted chronologically)
  const timelineSteps: VerseTranslationStep[] = useMemo(() => {
    if (activeCuratedVerse) {
      return [...activeCuratedVerse.translationEfforts].sort((a, b) => a.year - b.year);
    }
    return buildSynthesizedTimeline(book, t);
  }, [activeCuratedVerse, book, t]);

  // Stage 4 comparable alternative readings
  const comparableReadings = useMemo(() => {
    if (!activeCuratedVerse) return [];
    return stage1Witnesses.filter(
      (w) => Boolean(w.readingEnglish) || Boolean(w.readingOriginal)
    );
  }, [activeCuratedVerse, stage1Witnesses]);

  const activeReference = activeCuratedVerse
    ? activeCuratedVerse.reference
    : `${displayBookName} ${selectedChapter}:${selectedVerseNumber}`;

  const passageKey = `${book.id}:${selectedChapter}:${selectedVerseNumber}`;
  const getWitnessDetailKey = (w: DisplayWitness, idx: number) =>
    `${passageKey}::${w.manuscriptId ?? w.siglum}::${idx}`;
  const collapsibleWitnessKeys = stage1Witnesses
    .map((w, idx) =>
      w.originalLanguage || w.script || w.genericSummary ? getWitnessDetailKey(w, idx) : null
    )
    .filter((k): k is string => Boolean(k));
  const allExpanded =
    collapsibleWitnessKeys.length > 0 &&
    collapsibleWitnessKeys.every((k) => Boolean(expandedDetails[k]));

  const handleToggleAllDetails = () => {
    const nextState = !allExpanded;
    setExpandedDetails((prev) => {
      const updated = { ...prev };
      for (const k of collapsibleWitnessKeys) {
        updated[k] = nextState;
      }
      return updated;
    });
  };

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
              {t('provenance.quickJump', { count: verses.length })}
            </span>
            <span style={{ fontSize: '0.76rem', color: 'var(--ink-secondary)' }}>
              <span className="vpv-terracotta-dot" style={{ marginRight: 5 }} />
              {t('provenance.terracottaLegend')}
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
            {t('provenance.matrixTitle', {
              count: book.chapterCount,
              unit:
                book.chapterCount === 1
                  ? t('provenance.chapterOne')
                  : t('provenance.chapterMany'),
            })}
          </span>
          <div className="vpv-legend-inline">
            <span className="vpv-legend-chip">
              <span>{t('provenance.newer')}</span>
              <span className="vpv-age-swatch-bar" aria-hidden="true" />
              <span>{t('provenance.olderWitness')}</span>
            </span>
            <span className="vpv-legend-chip">
              <span className="vpv-terracotta-dot" aria-hidden="true" />
              <span>{t('provenance.curatedLegend')}</span>
            </span>
          </div>
        </div>

        <div className="vpv-chapter-grid" role="list" aria-label={t('provenance.chaptersAria')}>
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
                    ? t('provenance.cellTitle', {
                        ch,
                        siglum: meta.oldestManuscriptSiglum,
                        date: meta.dateDisplay,
                        age: Math.round(meta.ageYears2026).toLocaleString(),
                      })
                    : t('provenance.chapterN', { ch })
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
                {hoveredChapter !== null
                  ? t('provenance.previewing', { ch: previewChapter })
                  : t('provenance.oldestExtant', { ch: previewChapter })}
              </span>
              {previewChapterCurated.length > 0 && (
                <span className="vpv-mode-badge is-curated">
                  {previewChapterCurated.length === 1
                    ? t('provenance.spotlightOne', { count: previewChapterCurated.length })
                    : t('provenance.spotlightMany', { count: previewChapterCurated.length })}
                </span>
              )}
              {previewMeta?.hasTextualVariantNote && (
                <span className="vpv-mode-badge" style={{ color: 'var(--accent-assumption)', borderColor: 'rgba(179,75,58,0.35)' }}>
                  {t('provenance.variantNote')}
                </span>
              )}
            </div>

            {previewMeta ? (
              <div style={{ fontSize: '0.91rem', marginTop: 2 }}>
                <strong>{previewMeta.oldestManuscriptName}</strong>{' '}
                <span className="siglum">{previewMeta.oldestManuscriptSiglum}</span>{' '}
                <span className="vpv-chapter-banner-sub">
                  · {previewMeta.dateDisplay}{' '}
                  {t('provenance.yrsOld', {
                    age: Math.round(previewMeta.ageYears2026).toLocaleString(),
                  })}{' '}
                  ·{' '}
                  {previewMeta.witnessCount === 1
                    ? t('provenance.catalogedOne', { count: previewMeta.witnessCount })
                    : t('provenance.catalogedMany', { count: previewMeta.witnessCount })}
                  {previewMeta.note ? ` — ${previewMeta.note}` : ''}
                </span>
              </div>
            ) : (
              <div className="vpv-chapter-banner-sub" style={{ marginTop: 2 }}>
                {t('provenance.oldestBook', {
                  date: book.oldestSourceDateDisplay,
                  age: Math.round(book.oldestSourceAgeYears).toLocaleString(),
                })}
              </div>
            )}
          </div>

          {previewMeta && manuscriptsById[previewMeta.oldestManuscriptId] && (
            <button
              type="button"
              className="btn-archival"
              onClick={() => onOpenManuscript(previewMeta.oldestManuscriptId)}
            >
              {t('provenance.inspect', { siglum: previewMeta.oldestManuscriptSiglum })}
            </button>
          )}
        </div>
      </div>

      {/* Chapter Verses & Any-Verse Picker */}
      <div className="vpv-verse-picker">
        <div className="vpv-verse-controls">
          <div>
            <span className="eyebrow">
              {t('provenance.verseSelector', { book: displayBookName, ch: selectedChapter })}
            </span>
            <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
              {chapterCuratedList.length > 0
                ? t('provenance.pickCurated')
                : t('provenance.pickAny')}
            </div>
          </div>

          <form className="vpv-verse-input-group" onSubmit={handleVerseInputSubmit}>
            <label htmlFor="vpv-verse-number" className="eyebrow" style={{ fontSize: '0.68rem' }}>
              {t('provenance.jumpToV')}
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
              {t('provenance.go')}
            </button>
          </form>
        </div>

        {chapterCuratedList.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
            <span className="eyebrow" style={{ fontSize: '0.67rem', marginRight: 4 }}>
              {t('provenance.chSpotlights', { ch: selectedChapter })}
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

        <div className="vpv-verse-grid" aria-label={t('provenance.versesIn', { ref: `${displayBookName} ${selectedChapter}` })}>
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
                    ? t('provenance.curatedTitle', { ref: curatedMatch.reference })
                    : hasExactScroll
                      ? t('provenance.exactTitle', { ref: `${displayBookName} ${selectedChapter}:${num}` })
                      : `${displayBookName} ${selectedChapter}:${num}`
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
              {t('provenance.curatedBadge')}
            </span>
          ) : (
            <span className="vpv-mode-badge is-coverage">
              <BookOpen size={12} />
              {t('provenance.coverageBadge')}
            </span>
          )}
        </div>

        <span style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
          {activeCuratedVerse
            ? t('provenance.curatedSub')
            : t('provenance.coverageSub', {
                tr: translationLabel,
                ed: book.testament === 'OT' ? 'BHS' : 'NA28 / UBS5',
              })}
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
      <div className="vpv-pipeline" role="region" aria-label={t('provenance.pipelineAria', { ref: activeReference })}>
        {/* STAGE 1: Original & Earliest Extant Scrolls */}
        <section className="vpv-stage-col" aria-label={t('provenance.stage1Aria')}>
          <div className="vpv-stage-head">
            <div className="vpv-stage-eyebrow-row">
              <span className="eyebrow" style={{ fontSize: '0.67rem' }}>
                {t('provenance.stage1Eyebrow', {
                  count: stage1Witnesses.length,
                  unit:
                    stage1Witnesses.length === 1
                      ? t('provenance.witnessOne')
                      : t('provenance.witnessMany'),
                })}
              </span>
              {collapsibleWitnessKeys.length > 1 && (
                <button
                  type="button"
                  className="vpv-expand-all-btn"
                  onClick={handleToggleAllDetails}
                >
                  {allExpanded ? t('provenance.collapseAll') : t('provenance.expandAll')}
                </button>
              )}
            </div>
            <h5 className="vpv-stage-title">{t('provenance.stage1Title')}</h5>
          </div>

          <div className="vpv-scroll-list">
            {stage1Witnesses.length === 0 ? (
              <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', padding: '6px 2px' }}>
                {t('provenance.noRecords', { book: displayBookName, ch: selectedChapter })}
              </div>
            ) : (
              stage1Witnesses.map((w, idx) => {
                const linkedMs = w.manuscriptId ? manuscriptsById[w.manuscriptId] : undefined;
                const canOpen = Boolean(linkedMs);
                const imgKey = `${w.manuscriptId ?? w.siglum}-${idx}`;
                const showThumb = Boolean(w.imagePath) && !failedImages[imgKey];
                const detailKey = getWitnessDetailKey(w, idx);
                const detailsId = `vpv-prov-s1-details-${idx}`;

                return (
                  <Stage1WitnessCard
                    key={`${w.siglum}-${idx}`}
                    witness={w}
                    canOpen={canOpen}
                    showThumb={showThumb}
                    isExpanded={Boolean(expandedDetails[detailKey])}
                    detailsId={detailsId}
                    onImageError={() =>
                      setFailedImages((prev) => ({ ...prev, [imgKey]: true }))
                    }
                    onToggleDetails={() =>
                      setExpandedDetails((prev) => ({
                        ...prev,
                        [detailKey]: !prev[detailKey],
                      }))
                    }
                    onInspect={() => {
                      if (w.manuscriptId) onOpenManuscript(w.manuscriptId);
                    }}
                  />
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
          aria-label={t('provenance.stage2Aria')}
        >
          <div className="vpv-stage-head">
            <span className="eyebrow" style={{ fontSize: '0.67rem' }}>
              {t('provenance.stage2Eyebrow')}
            </span>
            <h5 className="vpv-stage-title">{t('provenance.stage2Title')}</h5>
          </div>

          {activeCuratedVerse ? (
            <>
              <div className="vpv-edition-card">
                <span className="eyebrow" style={{ fontSize: '0.66rem' }}>
                  {t('provenance.criticalEdition')}
                </span>
                <div style={{ fontWeight: 600, fontSize: '0.88rem', lineHeight: 1.35 }}>
                  {activeCuratedVerse.consolidatedSolution.edition}
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
                  <strong>{t('provenance.basis')}</strong> {activeCuratedVerse.consolidatedSolution.textualBasis}
                </div>
              </div>

              <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
                <strong style={{ color: 'var(--ink-primary)' }}>{t('provenance.reconcile')}</strong>{' '}
                {activeCuratedVerse.consolidatedSolution.scholarlyRationale}
              </div>

              {activeCuratedVerse.hasTextualAssumption ? (
                <div className="vpv-assumption-box" role="note" aria-label={t('provenance.assumptionAria')}>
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
                      {t('provenance.assumptionTitle')}
                    </span>
                    <span className={`vpv-confidence-pill is-${activeCuratedVerse.confidenceLevel}`}>
                      {t(`provenance.confidence.${activeCuratedVerse.confidenceLevel}`)}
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
                      {t('provenance.consensus')}
                    </span>
                    <span className={`vpv-confidence-pill is-${activeCuratedVerse.confidenceLevel}`}>
                      {t(`provenance.confidence.${activeCuratedVerse.confidenceLevel}`)}
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
                    {t('provenance.noConjecture', { ref: activeCuratedVerse.reference })}
                  </p>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="vpv-edition-card">
                <span className="eyebrow" style={{ fontSize: '0.66rem' }}>
                  {t('provenance.standardEdition')}
                </span>
                <div style={{ fontWeight: 600, fontSize: '0.88rem', lineHeight: 1.35 }}>
                  {criticalEditionName}
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
                  <strong>{t('provenance.bookProfile')}</strong> {sourceBasisSummary}
                </div>
              </div>

              <div style={{ fontSize: '0.81rem', color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
                {book.testament === 'OT'
                  ? t('provenance.otBasis', {
                      ref: `${displayBookName} ${selectedChapter}:${selectedVerseNumber}`,
                    })
                  : t('provenance.ntBasis', {
                      ref: `${displayBookName} ${selectedChapter}:${selectedVerseNumber}`,
                    })}
              </div>

              {chapterMeta?.hasTextualVariantNote || chapterMeta?.note ? (
                <div className="vpv-assumption-box">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: '0.81rem', color: '#963829' }}>
                    <AlertTriangle size={14} />
                    {t('provenance.chapterNote')}
                  </div>
                  <p style={{ margin: 0, fontSize: '0.81rem', lineHeight: 1.45 }}>
                    {chapterMeta.note ?? book.textualAssumptionsSummary.summary}
                  </p>
                </div>
              ) : (
                <div className="vpv-consensus-box">
                  <span style={{ fontWeight: 600, fontSize: '0.8rem', color: '#39553e' }}>
                    {t('provenance.standardAlign')}
                  </span>
                  <p style={{ margin: 0, fontSize: '0.79rem', color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
                    {t('provenance.bookProfileLevel')}{' '}
                    <strong>{book.textualAssumptionsSummary.assumptionLevel}</strong>.{' '}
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
        <section className="vpv-stage-col" aria-label={t('provenance.stage3Aria')}>
          <div className="vpv-stage-head">
            <span className="eyebrow" style={{ fontSize: '0.67rem' }}>
              {t('provenance.stage3Eyebrow')}
            </span>
            <h5 className="vpv-stage-title">{t('provenance.stage3Title')}</h5>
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
                      {t('provenance.discoveryImpact')}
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
        <section className="vpv-stage-col" aria-label={t('provenance.stage4Aria')}>
          <div className="vpv-stage-head">
            <span className="eyebrow" style={{ fontSize: '0.67rem' }}>
              {t('provenance.stage4Eyebrow')}
            </span>
            <h5 className="vpv-stage-title">{t('provenance.stage4Title')}</h5>
          </div>

          {activeCuratedVerse ? (
            <div className="vpv-esv-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <span className="eyebrow" style={{ fontSize: '0.67rem' }}>
                  {activeCuratedVerse.esvResult.edition}
                </span>

                {comparableReadings.length > 0 && (
                  <div className="vpv-toggle-group" role="tablist" aria-label={t('provenance.compareAria')}>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={stage4View === 'esv'}
                      className={`vpv-toggle-btn ${stage4View === 'esv' ? 'is-active' : ''}`}
                      onClick={() => setStage4View('esv')}
                    >
                      {t('provenance.esvText')}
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
                        {t('provenance.compareReadings')}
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
                        {t('provenance.esvFootnotes')}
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
                        <strong>{t('provenance.footnotes')}</strong> {activeCuratedVerse.esvResult.footnoteExplanation}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ padding: '9px 10px', background: 'var(--bg-parchment)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--rule-hairline)' }}>
                    <div className="eyebrow" style={{ fontSize: '0.65rem', marginBottom: 4 }}>
                      {t('provenance.esvMain', { ref: activeCuratedVerse.reference })}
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
                {t('provenance.fullText', {
                  tr: translationLabel,
                  ref: `${displayBookName} ${selectedChapter}:${selectedVerseNumber}`,
                })}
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
                  {displayBookName} {selectedChapter}:{selectedVerseNumber}
                </div>
              )}

              <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
                {t('provenance.pairedWith')}{' '}
                <strong>
                  {book.testament === 'OT'
                    ? t('provenance.otBase')
                    : t('provenance.ntBase')}
                </strong>{' '}
                {t('provenance.underCoverage')}
              </p>

              <p style={{ margin: 0, fontSize: '0.79rem', color: 'var(--ink-muted)', lineHeight: 1.45 }}>
                {t('provenance.publicDomain', { tr: translationLabel })}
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
                    {t('provenance.jumpTo', {
                      ref: chapterCuratedList[0]?.reference ?? verses[0].reference,
                    })}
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
