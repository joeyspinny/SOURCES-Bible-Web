import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  CheckCircle2,
  GitCompare,
  Sparkles,
} from 'lucide-react';
import { getTraditionColor } from '../constants/traditions';
import {
  PRESERVATION_BADGE_TEXT,
  Stage1WitnessCard,
  type DisplayWitness,
  type PreservationBadgeKind,
} from './Stage1WitnessCard';
import type {
  BookAnalysis,
  ChapterOldestSource,
  Manuscript,
  VerseProvenance,
  VerseTranslationStep,
} from '../types/bible';
import '../styles/verseProvenance.css';
import { useLanguage } from '../i18n';
import { localizeBookName } from '../i18n/bibleBooks';

export interface VerseTranslationFlowPipelineProps {
  book: BookAnalysis;
  chapter: number;
  verse: number;
  englishText: string | null;
  translationLabel: string;
  curatedVerse: VerseProvenance | null;
  manuscriptsById: Record<string, Manuscript>;
  onOpenManuscript: (manuscriptId: string) => void;
}

const CONFIDENCE_LABEL_KEYS: Record<VerseProvenance['confidenceLevel'], string> = {
  high: 'pipeline.conf.high',
  moderate: 'pipeline.conf.moderate',
  disputed: 'pipeline.conf.disputed',
  conjectural: 'pipeline.conf.conjectural',
};

type TFn = (key: string, vars?: Record<string, string | number>) => string;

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
  'descubr',
  'mar muerto',
  'qumrán',
  'sinaítico',
  'vaticano',
  'papir',
];

function isDiscoveryMilestone(step: VerseTranslationStep): boolean {
  const haystack = `${step.version} ${step.textualChoiceNote}`.toLowerCase();
  return DISCOVERY_KEYWORDS.some((kw) => haystack.includes(kw));
}

function buildSynthesizedTimeline(book: BookAnalysis, t: TFn): VerseTranslationStep[] {
  if (book.testament === 'OT') {
    return [
      {
        version: 'Coverdale & Geneva Bible',
        year: 1560,
        rendering: '',
        textualChoiceNote:
          t('pipeline.tl.ot1'),
      },
      {
        version: 'King James Version (KJV)',
        year: 1611,
        rendering: '',
        textualChoiceNote:
          t('pipeline.tl.ot2'),
      },
      {
        version: 'American Standard Version (ASV)',
        year: 1901,
        rendering: '',
        textualChoiceNote:
          t('pipeline.tl.ot3'),
      },
      {
        version: 'Revised Standard Version (RSV)',
        year: 1952,
        rendering: '',
        textualChoiceNote:
          t('pipeline.tl.ot4'),
      },
      {
        version: 'Modern Critical Editions (BSB / WEB)',
        year: 2020,
        rendering: '',
        textualChoiceNote:
          t('pipeline.tl.ot5'),
      },
    ];
  }

  return [
    {
      version: 'William Tyndale New Testament',
      year: 1526,
      rendering: '',
      textualChoiceNote:
          t('pipeline.tl.nt1'),
    },
    {
      version: 'King James Version (KJV)',
      year: 1611,
      rendering: '',
      textualChoiceNote:
          t('pipeline.tl.nt2'),
    },
    {
      version: 'Revised Version / ASV',
      year: 1901,
      rendering: '',
      textualChoiceNote:
          t('pipeline.tl.nt3'),
    },
    {
      version: 'Revised Standard Version (RSV)',
      year: 1946,
      rendering: '',
      textualChoiceNote:
          t('pipeline.tl.nt4'),
    },
    {
      version: 'Modern Critical Editions (BSB / WEB)',
      year: 2020,
      rendering: '',
      textualChoiceNote:
          t('pipeline.tl.nt5'),
    },
  ];
}

export const VerseTranslationFlowPipeline: React.FC<VerseTranslationFlowPipelineProps> = ({
  book,
  chapter,
  verse,
  englishText,
  translationLabel,
  curatedVerse,
  manuscriptsById,
  onOpenManuscript,
}) => {
  const { t, lang } = useLanguage();
  const displayBookName = localizeBookName(book.id, lang);
  const [stage4View, setStage4View] = useState<'main' | 'compare'>('main');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [expandedDetails, setExpandedDetails] = useState<Record<string, boolean>>({});

  const chapterMeta: ChapterOldestSource | null = useMemo(
    () => book.chapterOldestAges.find((entry) => entry.chapter === chapter) ?? null,
    [book.chapterOldestAges, chapter]
  );

  // Stage 1 witnesses (sorted oldest first)
  const stage1Witnesses: DisplayWitness[] = useMemo(() => {
    if (curatedVerse) {
      const sorted = [...curatedVerse.originalScrolls].sort(
        (a, b) => b.ageYears2026 - a.ageYears2026
      );
      return sorted.map((w) => {
        const ms = w.manuscriptId ? manuscriptsById[w.manuscriptId] : undefined;
        const cov = ms?.coverage.find((c) => c.bookId === book.id);
        let badgeKind: PreservationBadgeKind = 'intact';
        let alignmentNote: string | null = null;

        if (w.status === 'variant') {
          badgeKind = 'variant';
          alignmentNote = t('pipeline.align.variant');
        } else if (w.status === 'lacuna' || w.status === 'absent') {
          badgeKind = 'lacuna';
          alignmentNote = w.status === 'absent' ? t('pipeline.align.absent') : t('pipeline.align.lacuna');
        } else {
          badgeKind = cov?.completeness === 'fragmentary' ? 'fragmentary' : 'intact';
          alignmentNote = t('pipeline.align.aligns');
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
          (cov) => cov.bookId === book.id && cov.chapters.includes(chapter)
        )
      ) {
        candidateIds.add(id);
      }
    }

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
        cov && cov.verseRanges.length > 0 ? cov.verseRanges.join(', ') : t('pipeline.chShort', { chapter });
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
          ? `${cov.completeness === 'complete' ? t('pipeline.completeBook') : t('pipeline.partialCoverage')} (${ranges})`
          : t('pipeline.chapterWitness', { chapter }),
        readingOriginal: null,
        readingEnglish: null,
        verseSpecificNote: null,
        genericSummary: ms.summary,
        notes: t('pipeline.coversNote', { summary: ms.summary, ranges, book: displayBookName }),
      });
    }

    witnesses.sort((a, b) => b.ageYears2026 - a.ageYears2026 || a.label.localeCompare(b.label));
    return witnesses;
  }, [curatedVerse, book.id, book.manuscriptIds, displayBookName, chapterMeta, manuscriptsById, chapter, t]);

  const timelineSteps: VerseTranslationStep[] = useMemo(() => {
    if (curatedVerse) {
      return [...curatedVerse.translationEfforts].sort((a, b) => a.year - b.year);
    }
    return buildSynthesizedTimeline(book, t);
  }, [curatedVerse, book, t]);

  const comparableReadings = useMemo(() => {
    if (!curatedVerse) return [];
    return stage1Witnesses.filter(
      (w) => Boolean(w.readingEnglish) || Boolean(w.readingOriginal)
    );
  }, [curatedVerse, stage1Witnesses]);

  const activeReference = curatedVerse
    ? curatedVerse.reference
    : `${displayBookName} ${chapter}:${verse}`;

  const passageKey = `${book.id}:${chapter}:${verse}`;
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

  return (
    <div className="vpv-root" style={{ marginTop: 22 }} data-testid="verse-translation-flow-pipeline">
      <div className="vpv-passage-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <h3 className="font-serif" style={{ margin: 0, fontSize: '1.35rem', fontWeight: 600 }}>
            {t('pipeline.title', { ref: activeReference })}
          </h3>
          {curatedVerse && (
            <span className="vpv-mode-badge is-curated">
              <Sparkles size={12} />
              {t('pipeline.curatedBadge')}
            </span>
          )}
        </div>
        <span style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
          {t('pipeline.subtitle')}
        </span>
      </div>

      {/* 4-Stage Horizontal Provenance Pipeline */}
      <div className="vpv-pipeline" role="region" aria-label={t('pipeline.regionAria', { ref: activeReference })}>
        {/* STAGE 1: Original & Earliest Extant Scrolls */}
        <section className="vpv-stage-col" aria-label={t('pipeline.s1.aria')}>
          <div className="vpv-stage-head">
            <div className="vpv-stage-eyebrow-row">
              <span className="eyebrow" style={{ fontSize: '0.67rem' }}>
                {t(stage1Witnesses.length === 1 ? 'pipeline.s1.eyebrowOne' : 'pipeline.s1.eyebrowMany', { n: stage1Witnesses.length })}
              </span>
              {collapsibleWitnessKeys.length > 1 && (
                <button
                  type="button"
                  className="vpv-expand-all-btn"
                  onClick={handleToggleAllDetails}
                >
                  {allExpanded ? t('pipeline.collapseAll') : t('pipeline.expandAll')}
                </button>
              )}
            </div>
            <h5 className="vpv-stage-title">{t('pipeline.s1.title')}</h5>
          </div>

          <div className="vpv-scroll-list">
            {stage1Witnesses.length === 0 ? (
              <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', padding: '6px 2px' }}>
                {t('pipeline.s1.empty', { book: displayBookName, chapter })}
              </div>
            ) : (
              stage1Witnesses.map((w, idx) => {
                const linkedMs = w.manuscriptId ? manuscriptsById[w.manuscriptId] : undefined;
                const canOpen = Boolean(linkedMs);
                const imgKey = `${w.manuscriptId ?? w.siglum}-${idx}`;
                const showThumb = Boolean(w.imagePath) && !failedImages[imgKey];
                const detailKey = getWitnessDetailKey(w, idx);
                const detailsId = `vpv-s1-details-${idx}`;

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
          aria-label={t('pipeline.s2.aria')}
        >
          <div className="vpv-stage-head">
            <span className="eyebrow" style={{ fontSize: '0.67rem' }}>
              {t('pipeline.s2.eyebrow')}
            </span>
            <h5 className="vpv-stage-title">{t('pipeline.s2.title')}</h5>
          </div>

          {curatedVerse ? (
            <>
              <div className="vpv-edition-card">
                <span className="eyebrow" style={{ fontSize: '0.66rem' }}>
                  {t('pipeline.criticalEdition')}
                </span>
                <div style={{ fontWeight: 600, fontSize: '0.88rem', lineHeight: 1.35 }}>
                  {curatedVerse.consolidatedSolution.edition}
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
                  <strong>{t('pipeline.basis')}</strong> {curatedVerse.consolidatedSolution.textualBasis}
                </div>
              </div>

              <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
                <strong style={{ color: 'var(--ink-primary)' }}>{t('pipeline.reconcile')}</strong>{' '}
                {curatedVerse.consolidatedSolution.scholarlyRationale}
              </div>

              {curatedVerse.hasTextualAssumption ? (
                <div className="vpv-assumption-box" role="note" aria-label={t('pipeline.assumptionAria')}>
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
                      {t('pipeline.assumptionTitle')}
                    </span>
                    <span className={`vpv-confidence-pill is-${curatedVerse.confidenceLevel}`}>
                      {t(CONFIDENCE_LABEL_KEYS[curatedVerse.confidenceLevel])}
                    </span>
                  </div>

                  {curatedVerse.assumptionSummary && (
                    <p style={{ margin: 0, fontSize: '0.82rem', lineHeight: 1.48, color: 'var(--ink-primary)' }}>
                      {curatedVerse.assumptionSummary}
                    </p>
                  )}

                  {curatedVerse.consolidatedSolution.assumptionsRequired.length > 0 && (
                    <ul style={{ margin: 0, paddingLeft: 16, fontSize: '0.79rem', color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
                      {curatedVerse.consolidatedSolution.assumptionsRequired.map((req, idx) => (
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
                      {t('pipeline.consensusTitle')}
                    </span>
                    <span className={`vpv-confidence-pill is-${curatedVerse.confidenceLevel}`}>
                      {t(CONFIDENCE_LABEL_KEYS[curatedVerse.confidenceLevel])}
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
                    {t('pipeline.noConjecture', { ref: curatedVerse.reference })}
                  </p>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="vpv-edition-card">
                <span className="eyebrow" style={{ fontSize: '0.66rem' }}>
                  {t('pipeline.standardEdition')}
                </span>
                <div style={{ fontWeight: 600, fontSize: '0.88rem', lineHeight: 1.35 }}>
                  {criticalEditionName}
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
                  <strong>{t('pipeline.bookProfile')}</strong> {sourceBasisSummary}
                </div>
              </div>

              <div style={{ fontSize: '0.81rem', color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
                {book.testament === 'OT'
                  ? t('pipeline.otFollow', { ref: `${displayBookName} ${chapter}:${verse}` })
                  : t('pipeline.ntFollow', { ref: `${displayBookName} ${chapter}:${verse}` })}
              </div>

              {chapterMeta?.hasTextualVariantNote || chapterMeta?.note ? (
                <div className="vpv-assumption-box">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: '0.81rem', color: '#963829' }}>
                    <AlertTriangle size={14} />
                    {t('pipeline.chapterNote')}
                  </div>
                  <p style={{ margin: 0, fontSize: '0.81rem', lineHeight: 1.45 }}>
                    {chapterMeta.note ?? book.textualAssumptionsSummary.summary}
                  </p>
                </div>
              ) : (
                <div className="vpv-consensus-box">
                  <span style={{ fontWeight: 600, fontSize: '0.8rem', color: '#39553e' }}>
                    {t('pipeline.standardAlignment')}
                  </span>
                  <p style={{ margin: 0, fontSize: '0.79rem', color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
                    {t('pipeline.bookWideProfile')} <strong>{book.textualAssumptionsSummary.assumptionLevel}</strong>.{' '}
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
        <section
          className="vpv-stage-col"
          aria-label={t('pipeline.s3.aria')}
          data-testid="vpv-stage-history"
        >
          <div className="vpv-stage-head">
            <span className="eyebrow" style={{ fontSize: '0.67rem' }}>
              {t('pipeline.s3.eyebrow')}
            </span>
            <h5 className="vpv-stage-title">{t('pipeline.s3.title')}</h5>
          </div>

          <div className="vpv-timeline">
            {timelineSteps.map((step, idx) => {
              const discovery = isDiscoveryMilestone(step);
              const isModern = step.year >= 2000;
              return (
                <div
                  key={`${step.version}-${step.year}-${idx}`}
                  className={`vpv-timeline-item ${discovery ? 'is-discovery' : ''} ${
                    isModern ? 'is-esv' : ''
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
                      {t('pipeline.discoveryTag')}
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

        {/* STAGE 4: English Text */}
        <section className="vpv-stage-col" aria-label={t('pipeline.s4.aria')}>
          <div className="vpv-stage-head">
            <span className="eyebrow" style={{ fontSize: '0.67rem' }}>
              {t('pipeline.s4.eyebrow')}
            </span>
            <h5 className="vpv-stage-title">{t('pipeline.s4.title', { label: translationLabel })}</h5>
          </div>

          {curatedVerse ? (
            <div className="vpv-esv-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <span className="eyebrow" style={{ fontSize: '0.67rem' }}>
                  {englishText ? `${translationLabel} · ${activeReference}` : curatedVerse.esvResult.edition}
                </span>

                {comparableReadings.length > 0 && (
                  <div className="vpv-toggle-group" role="tablist" aria-label={t('pipeline.compareAria')}>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={stage4View === 'main'}
                      className={`vpv-toggle-btn ${stage4View === 'main' ? 'is-active' : ''}`}
                      onClick={() => setStage4View('main')}
                    >
                      {t('pipeline.mainText')}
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
                        {t('pipeline.compareReadings')}
                      </span>
                    </button>
                  </div>
                )}
              </div>

              {stage4View === 'main' ? (
                <>
                  <blockquote className="vpv-esv-quote">
                    “{englishText ?? curatedVerse.esvText}”
                    {curatedVerse.esvFootnotes.map((_, idx) => (
                      <span key={idx} className="vpv-footnote-ref">
                        [{idx + 1}]
                      </span>
                    ))}
                  </blockquote>

                  {curatedVerse.esvFootnotes.length > 0 && (
                    <div className="vpv-footnotes-list">
                      <span className="eyebrow" style={{ fontSize: '0.66rem' }}>
                        {t('pipeline.footnotesHeading')}
                      </span>
                      {curatedVerse.esvFootnotes.map((fn, idx) => (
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
                    <div>{curatedVerse.esvResult.renderingNote}</div>
                    {curatedVerse.esvResult.footnoteExplanation && (
                      <div style={{ marginTop: 4 }}>
                        <strong>{t('pipeline.footnotes')}</strong> {curatedVerse.esvResult.footnoteExplanation}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ padding: '9px 10px', background: 'var(--bg-parchment)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--rule-hairline)' }}>
                    <div className="eyebrow" style={{ fontSize: '0.65rem', marginBottom: 4 }}>
                      {t('pipeline.mainTextOf', { label: translationLabel, ref: curatedVerse.reference })}
                    </div>
                    <div className="font-serif" style={{ fontSize: '1.08rem', lineHeight: 1.4 }}>
                      “{englishText ?? curatedVerse.esvText}”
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
                {t('pipeline.textOf', { label: translationLabel, ref: `${displayBookName} ${chapter}:${verse}` })}
              </span>

              {englishText ? (
                <blockquote className="vpv-esv-quote">
                  “{englishText}”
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
                  {displayBookName} {chapter}:{verse}
                </div>
              )}

              <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
                {t('pipeline.criticalBasis')}{' '}
                <strong>{book.testament === 'OT' ? 'BHS (Masoretic base)' : 'NA28 / UBS5 (Eclectic Greek)'}</strong>{' '}
                {t('pipeline.underCoverage')}
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
