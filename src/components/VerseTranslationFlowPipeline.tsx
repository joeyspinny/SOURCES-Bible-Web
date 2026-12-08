import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  GitCompare,
  Sparkles,
} from 'lucide-react';
import { assetUrl } from '../utils/assetUrl';
import { TRADITION_META, getTraditionColor } from '../constants/traditions';
import type {
  BookAnalysis,
  ChapterOldestSource,
  Manuscript,
  VerseProvenance,
  VerseScrollWitness,
  VerseTranslationStep,
} from '../types/bible';
import '../styles/verseProvenance.css';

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
        version: 'Modern Critical Editions (BSB / WEB)',
        year: 2020,
        rendering: '',
        textualChoiceNote:
          'Anchored in BHS (Leningrad Codex B19ᴬ) with transparent Dead Sea Scrolls and Septuagint comparison.',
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
      version: 'Modern Critical Editions (BSB / WEB)',
      year: 2020,
      rendering: '',
      textualChoiceNote:
        'Aligned with the eclectic Nestle-Aland NA28 & UBS5 critical Greek text weighing early papyri and uncials.',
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
  const [stage4View, setStage4View] = useState<'main' | 'compare'>('main');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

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
          alignmentNote = 'Differs from critical main text';
        } else if (w.status === 'lacuna' || w.status === 'absent') {
          badgeKind = 'lacuna';
          alignmentNote = w.status === 'absent' ? 'Omitted in witness' : 'Damaged / lacuna';
        } else {
          badgeKind = cov?.completeness === 'fragmentary' ? 'fragmentary' : 'intact';
          alignmentNote = 'Aligns with critical text';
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
        cov && cov.verseRanges.length > 0 ? cov.verseRanges.join(', ') : `Ch. ${chapter}`;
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
          : `Chapter ${chapter} witness`,
        readingOriginal: null,
        readingEnglish: null,
        notes: `${ms.summary} Covers ${ranges} in ${book.name}; click to inspect full archival record and folio links.`,
      });
    }

    witnesses.sort((a, b) => b.ageYears2026 - a.ageYears2026 || a.label.localeCompare(b.label));
    return witnesses;
  }, [curatedVerse, book.id, book.manuscriptIds, book.name, chapterMeta, manuscriptsById, chapter]);

  const timelineSteps: VerseTranslationStep[] = useMemo(() => {
    if (curatedVerse) {
      return [...curatedVerse.translationEfforts].sort((a, b) => a.year - b.year);
    }
    return buildSynthesizedTimeline(book);
  }, [curatedVerse, book]);

  const comparableReadings = useMemo(() => {
    if (!curatedVerse) return [];
    return stage1Witnesses.filter(
      (w) => Boolean(w.readingEnglish) || Boolean(w.readingOriginal)
    );
  }, [curatedVerse, stage1Witnesses]);

  const activeReference = curatedVerse
    ? curatedVerse.reference
    : `${book.name} ${chapter}:${verse}`;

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
            4-Stage Translation Flow · {activeReference}
          </h3>
          {curatedVerse && (
            <span className="vpv-mode-badge is-curated">
              <Sparkles size={12} />
              Curated Scholarly Provenance
            </span>
          )}
        </div>
        <span style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
          Ancient witnesses → Critical text &amp; assumptions → English lineage → Final rendering
        </span>
      </div>

      {/* 4-Stage Horizontal Provenance Pipeline */}
      <div className="vpv-pipeline" role="region" aria-label={`${activeReference} 4-Stage Translation Flow`}>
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
                {chapter}.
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

          {curatedVerse ? (
            <>
              <div className="vpv-edition-card">
                <span className="eyebrow" style={{ fontSize: '0.66rem' }}>
                  Critical Edition
                </span>
                <div style={{ fontWeight: 600, fontSize: '0.88rem', lineHeight: 1.35 }}>
                  {curatedVerse.consolidatedSolution.edition}
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
                  <strong>Basis:</strong> {curatedVerse.consolidatedSolution.textualBasis}
                </div>
              </div>

              <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
                <strong style={{ color: 'var(--ink-primary)' }}>How Witnesses Reconcile:</strong>{' '}
                {curatedVerse.consolidatedSolution.scholarlyRationale}
              </div>

              {curatedVerse.hasTextualAssumption ? (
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
                    <span className={`vpv-confidence-pill is-${curatedVerse.confidenceLevel}`}>
                      {CONFIDENCE_LABELS[curatedVerse.confidenceLevel]}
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
                      Direct Witness Consensus
                    </span>
                    <span className={`vpv-confidence-pill is-${curatedVerse.confidenceLevel}`}>
                      {CONFIDENCE_LABELS[curatedVerse.confidenceLevel]}
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
                    No conjectural reconstruction or disputed omission affects the translation of{' '}
                    {curatedVerse.reference}.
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
                  ? `For ${book.name} ${chapter}:${verse}, modern critical translations follow the diplomatic Masoretic Text of BHS (Leningrad Codex B19ᴬ), cross-checked against Dead Sea Scrolls and Septuagint witnesses where preserved.`
                  : `For ${book.name} ${chapter}:${verse}, modern critical translations follow the eclectic NA28 / UBS5 critical Greek text weighing early papyri and 4th–5th century Alexandrian uncials.`}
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
        <section
          className="vpv-stage-col"
          aria-label="Stage 3: Translation Efforts"
          data-testid="vpv-stage-history"
        >
          <div className="vpv-stage-head">
            <span className="eyebrow" style={{ fontSize: '0.67rem' }}>
              Stage 03 · English Lineage
            </span>
            <h5 className="vpv-stage-title">Translation Efforts</h5>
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

        {/* STAGE 4: English Text */}
        <section className="vpv-stage-col" aria-label="Stage 4: English Text">
          <div className="vpv-stage-head">
            <span className="eyebrow" style={{ fontSize: '0.67rem' }}>
              Stage 04 · Final Rendering
            </span>
            <h5 className="vpv-stage-title">English Text ({translationLabel})</h5>
          </div>

          {curatedVerse ? (
            <div className="vpv-esv-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <span className="eyebrow" style={{ fontSize: '0.67rem' }}>
                  {englishText ? `${translationLabel} · ${activeReference}` : curatedVerse.esvResult.edition}
                </span>

                {comparableReadings.length > 0 && (
                  <div className="vpv-toggle-group" role="tablist" aria-label="Reading comparison mode">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={stage4View === 'main'}
                      className={`vpv-toggle-btn ${stage4View === 'main' ? 'is-active' : ''}`}
                      onClick={() => setStage4View('main')}
                    >
                      Main Text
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
                        Textual Footnotes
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
                        <strong>Footnotes:</strong> {curatedVerse.esvResult.footnoteExplanation}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ padding: '9px 10px', background: 'var(--bg-parchment)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--rule-hairline)' }}>
                    <div className="eyebrow" style={{ fontSize: '0.65rem', marginBottom: 4 }}>
                      {translationLabel} Main Text ({curatedVerse.reference})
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
                {translationLabel} Text · {book.name} {chapter}:{verse}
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
                  {book.name} {chapter}:{verse}
                </div>
              )}

              <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
                Critical basis:{' '}
                <strong>{book.testament === 'OT' ? 'BHS (Masoretic base)' : 'NA28 / UBS5 (Eclectic Greek)'}</strong>{' '}
                under the extant witness coverage shown in Stage 1.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
