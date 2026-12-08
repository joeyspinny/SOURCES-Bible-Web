import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  GitBranch,
  Link2,
  ScrollText,
  Share2,
  Sparkles,
} from 'lucide-react';
import type {
  BookAnalysis,
  Manuscript,
  ManuscriptTradition,
  VerseProvenance,
} from '../types/bible';
import { getTraditionColor } from '../constants/traditions';
import {
  DEFAULT_TRANSLATIONS,
  useBibleManifest,
  useBookText,
  useOriginalBookText,
} from '../hooks/useBibleText';
import {
  EXACT_FOLIO_HIGHLIGHTS,
  getExactFolioHighlightsForVerse,
} from '../data/scrollHighlights';
import {
  VerseScrollFlowInspector,
  type VerseInspectSnapshot,
} from './VerseScrollFlowInspector';
import { VerseTranslationFlowPipeline } from './VerseTranslationFlowPipeline';
import { buildDeepLinkUrl, copyTextToClipboard } from '../utils/deepLink';
import type { VerseShareCardPayload } from '../utils/shareCardGenerator';
import '../styles/continuousStage.css';

export interface BookReadViewProps {
  book: BookAnalysis;
  manuscripts: Manuscript[];
  manuscriptsById: Record<string, Manuscript>;
  curatedVerses: VerseProvenance[];
  chapter: number;
  activeVerse: number | null;
  translationId: string;
  initialWordParam?: string | null;
  initialWitnessId?: string | null;
  onVerseInspectChange?: (wordParam: string | null, witnessId: string | null) => void;
  onOpenShareCard?: (payload: VerseShareCardPayload) => void;
  onChangeTranslation: (id: string) => void;
  onSelectChapter: (chapter: number) => void;
  onSelectVerse: (verse: number | null) => void;
  onSwitchToOverview: () => void;
  onBackToCanon: () => void;
  onSelectManuscript: (manuscriptId: string) => void;
  onSelectTradition: (tradition: ManuscriptTradition | null) => void;
}

interface HighlightedSpotRef {
  chapter: number;
  verse: number;
  folioLabel: string;
  siglum: string;
}

function getDominantTradition(book: BookAnalysis): ManuscriptTradition | undefined {
  const nonAssumption = book.sourcePercentages.find(
    (s) => s.tradition !== 'editorial_assumption'
  );
  const candidate = nonAssumption?.tradition ?? book.sourcePercentages[0]?.tradition;
  if (candidate && candidate !== 'editorial_assumption') {
    return candidate;
  }
  return book.witnessCoveragePercentages[0]?.tradition;
}

export const BookReadView: React.FC<BookReadViewProps> = ({
  book,
  manuscripts,
  manuscriptsById,
  curatedVerses,
  chapter,
  activeVerse,
  translationId,
  initialWordParam,
  initialWitnessId,
  onVerseInspectChange,
  onOpenShareCard,
  onChangeTranslation,
  onSelectChapter,
  onSelectVerse,
  onSwitchToOverview,
  onBackToCanon,
  onSelectManuscript,
  onSelectTradition,
}) => {
  const { manifest } = useBibleManifest();
  const availableTranslations = manifest?.translations ?? DEFAULT_TRANSLATIONS;
  const [latestSnapshot, setLatestSnapshot] = useState<VerseInspectSnapshot | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const handleInspectStateChange = useCallback(
    (snapshot: VerseInspectSnapshot) => {
      setLatestSnapshot(snapshot);
      onVerseInspectChange?.(snapshot.wordParam, snapshot.witnessId);
    },
    [onVerseInspectChange],
  );

  const {
    chapters: bookChapters,
    loading: bookTextLoading,
    error: bookTextError,
  } = useBookText(book.id, translationId, chapter);

  const { chapters: originalChapters } = useOriginalBookText(
    activeVerse !== null ? book.id : null,
    chapter
  );

  const manuscriptsMap = useMemo(() => {
    const map = new Map<string, Manuscript>();
    for (const ms of manuscripts) map.set(ms.id, ms);
    return map;
  }, [manuscripts]);

  // Escape steps cleanly from Verse -> Chapter -> Overview (unless a modal/drawer is open)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) {
        return;
      }
      e.preventDefault();
      if (activeVerse !== null) {
        onSelectVerse(null);
      } else {
        onSwitchToOverview();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeVerse, onSelectVerse, onSwitchToOverview]);

  const bookExactHighlights = useMemo(() => {
    const chapters = new Set<number>();
    const spots: HighlightedSpotRef[] = [];
    const seenSpotKeys = new Set<string>();
    const prefix = `${book.id}:`;

    for (const hl of EXACT_FOLIO_HIGHLIGHTS) {
      for (const vk of hl.verseKeys) {
        if (!vk.startsWith(prefix)) continue;
        const parts = vk.split(':');
        const ch = Number(parts[1]);
        const v = Number(parts[2]);
        if (!Number.isFinite(ch) || !Number.isFinite(v)) continue;
        chapters.add(ch);
        const dedupKey = `${ch}:${v}:${hl.manuscriptId}`;
        if (!seenSpotKeys.has(dedupKey)) {
          seenSpotKeys.add(dedupKey);
          const ms = manuscriptsById[hl.manuscriptId];
          spots.push({
            chapter: ch,
            verse: v,
            folioLabel: hl.folioLabel,
            siglum: ms?.siglum ?? hl.manuscriptId,
          });
        }
      }
    }
    spots.sort((a, b) => a.chapter - b.chapter || a.verse - b.verse);
    return { chapters, spots };
  }, [book.id, manuscriptsById]);

  const chapterAssumptionSet = useMemo(() => {
    const set = new Set<number>();
    for (const vp of curatedVerses) {
      if (vp.hasTextualAssumption) {
        set.add(vp.chapter);
      }
    }
    return set;
  }, [curatedVerses]);

  const chapterOldestMap = useMemo(() => {
    const map = new Map<number, BookAnalysis['chapterOldestAges'][number]>();
    for (const item of book.chapterOldestAges) {
      map.set(item.chapter, item);
    }
    return map;
  }, [book.chapterOldestAges]);

  const activeChapterVerses = useMemo(() => {
    if (!bookChapters) return [];
    const chObj = bookChapters[String(chapter)];
    if (!chObj) return [];
    return Object.entries(chObj)
      .map(([vKey, text]) => ({
        verse: Number(vKey),
        text,
      }))
      .filter((entry) => Number.isFinite(entry.verse))
      .sort((a, b) => a.verse - b.verse);
  }, [bookChapters, chapter]);

  const activeTranslationMeta = availableTranslations.find((t) => t.id === translationId);
  const translationLabel = activeTranslationMeta?.shortName ?? translationId.toUpperCase();
  const translationFullName = activeTranslationMeta?.name ?? translationLabel;
  const translationLicense = activeTranslationMeta?.license ?? 'Public Domain';

  const currentChapterMeta = chapterOldestMap.get(chapter) ?? null;
  const dominantTradition = getDominantTradition(book);

  const currentVerseEntry = useMemo(() => {
    if (activeVerse === null) return null;
    return activeChapterVerses.find((v) => v.verse === activeVerse) ?? null;
  }, [activeChapterVerses, activeVerse]);

  const currentVerseText = currentVerseEntry?.text ?? null;

  const currentOriginalVerse = useMemo(() => {
    if (!originalChapters || activeVerse === null) return null;
    return originalChapters[String(chapter)]?.[String(activeVerse)] ?? null;
  }, [originalChapters, chapter, activeVerse]);

  const matchingCuratedProvenance = useMemo(() => {
    if (activeVerse === null) return null;
    return (
      curatedVerses.find(
        (vp) =>
          vp.chapter === chapter &&
          activeVerse >= vp.verse &&
          activeVerse <= (vp.verseEnd ?? vp.verse)
      ) ?? null
    );
  }, [curatedVerses, chapter, activeVerse]);

  const currentVerseIndex = useMemo(() => {
    if (activeVerse === null) return -1;
    return activeChapterVerses.findIndex((v) => v.verse === activeVerse);
  }, [activeChapterVerses, activeVerse]);

  const canGoPrevVerse = currentVerseIndex > 0;
  const canGoNextVerse =
    currentVerseIndex >= 0 && currentVerseIndex < activeChapterVerses.length - 1;

  const handleOpenVerse = (verseNum: number, targetChapter?: number) => {
    if (targetChapter && targetChapter !== chapter) {
      onSelectChapter(targetChapter);
    }
    onSelectVerse(verseNum);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (activeVerse !== null) {
    const handleCopyVerseDeepLink = async () => {
      const url =
        latestSnapshot?.sharePayload.shareUrl ||
        buildDeepLinkUrl({
          book: book.id,
          ch: chapter,
          v: activeVerse,
          t: translationId,
        });
      const ok = await copyTextToClipboard(url);
      if (ok) {
        setCopiedLink(true);
        window.setTimeout(() => setCopiedLink(false), 2100);
      }
    };

    return (
      <div className="cbs-reader-shell is-verse-compact" data-testid="book-verse-view">
        <header className="cbs-verse-slim-nav" data-testid="verse-slim-topbar">
          <div className="cbs-verse-slim-left">
            <button
              type="button"
              className="cbs-slim-btn"
              onClick={() => {
                onSelectVerse(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              data-testid="verse-back-chapter-btn"
              title={`Back to ${book.name} Chapter ${chapter}`}
            >
              <ArrowLeft size={13} />
              <span>Ch. {chapter}</span>
            </button>
            <button
              type="button"
              className="cbs-slim-btn"
              onClick={onSwitchToOverview}
              data-testid="verse-back-overview-btn"
              title={`${book.name} Overview`}
            >
              <GitBranch size={13} />
              <span>Overview</span>
            </button>

            <span className="cbs-slim-divider" aria-hidden="true" />

            <h2 className="font-serif cbs-verse-slim-ref">
              {book.name} {chapter}:{activeVerse}
            </h2>

            <div className="cbs-slim-steppers" role="group" aria-label="Previous or next verse">
              <button
                type="button"
                className="cbs-slim-icon-btn"
                disabled={!canGoPrevVerse}
                onClick={() => {
                  if (!canGoPrevVerse) return;
                  onSelectVerse(activeChapterVerses[currentVerseIndex - 1].verse);
                  window.scrollTo({ top: 0, behavior: 'auto' });
                }}
                aria-label="Previous verse"
                title="Previous verse"
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                className="cbs-slim-icon-btn"
                disabled={!canGoNextVerse}
                onClick={() => {
                  if (!canGoNextVerse) return;
                  onSelectVerse(activeChapterVerses[currentVerseIndex + 1].verse);
                  window.scrollTo({ top: 0, behavior: 'auto' });
                }}
                aria-label="Next verse"
                title="Next verse"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>

          <div className="cbs-verse-slim-right">
            <div className="cbs-version-pills is-slim" role="group" aria-label="Bible Translation">
              {availableTranslations.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`cbs-version-btn ${translationId === t.id ? 'is-active' : ''}`}
                  onClick={() => onChangeTranslation(t.id)}
                  title={t.name}
                >
                  <span>{t.shortName}</span>
                </button>
              ))}
            </div>

            <button
              type="button"
              className="cbs-slim-btn"
              onClick={handleCopyVerseDeepLink}
              data-testid="verse-copy-link-btn"
              title="Copy direct link to this exact verse, word, and manuscript"
            >
              {copiedLink ? <Check size={13} /> : <Link2 size={13} />}
              <span>{copiedLink ? 'Copied!' : 'Copy Link'}</span>
            </button>

            {onOpenShareCard && latestSnapshot && (
              <button
                type="button"
                className="cbs-slim-btn is-accent"
                onClick={() => onOpenShareCard(latestSnapshot.sharePayload)}
                data-testid="verse-share-card-btn"
                title="Export a 16:9 presentation slide or 4:5 social card with scroll pixels"
              >
                <Share2 size={13} />
                <span>Share Card</span>
              </button>
            )}
          </div>
        </header>

        <div className="cbs-verse-inspector-wrap is-compact">
          <VerseScrollFlowInspector
            book={book}
            chapter={chapter}
            verse={activeVerse}
            englishText={currentVerseText}
            translationLabel={translationLabel}
            translationId={translationId}
            originalVerse={currentOriginalVerse}
            curatedProvenance={matchingCuratedProvenance}
            manuscripts={manuscripts}
            manuscriptsById={manuscriptsMap}
            initialWordParam={initialWordParam}
            initialWitnessId={initialWitnessId}
            onInspectStateChange={handleInspectStateChange}
            onSelectManuscript={onSelectManuscript}
            onSelectTradition={onSelectTradition}
          />
        </div>

        <div className="cbs-verse-inspector-wrap">
          <VerseTranslationFlowPipeline
            book={book}
            chapter={chapter}
            verse={activeVerse}
            englishText={currentVerseText}
            translationLabel={translationLabel}
            curatedVerse={matchingCuratedProvenance}
            manuscriptsById={manuscriptsById}
            onOpenManuscript={onSelectManuscript}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="cbs-reader-shell" data-testid="book-read-view">
      {/* Chapter READ Top Bar */}
      <header className="cbs-reader-topbar">
        <div className="cbs-reader-title-block">
          <div className="cbs-reader-eyebrow-row">
            <span
              className="legend-swatch"
              style={{ backgroundColor: getTraditionColor(dominantTradition) }}
            />
            <span className="eyebrow">
              Read · Book {book.order} ·{' '}
              {book.testament === 'OT' ? 'Old Testament' : 'New Testament'} · {book.category}
            </span>
            <span className="font-mono cbs-meta-chip">
              {book.chapterCount} chapters · {book.verseCount.toLocaleString()} verses
            </span>
          </div>
          <h2 className="font-serif cbs-reader-title">{book.name}</h2>
        </div>

        <div className="cbs-reader-actions">
          {/* Bible Version Switcher */}
          <div className="cbs-version-group">
            <div className="cbs-version-pills" role="group" aria-label="Bible Translation">
              {availableTranslations.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`cbs-version-btn ${translationId === t.id ? 'is-active' : ''}`}
                  onClick={() => onChangeTranslation(t.id)}
                  title={t.name}
                  data-testid={`read-translation-${t.id}`}
                >
                  <span>{t.shortName}</span>
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            className="btn-archival"
            onClick={onSwitchToOverview}
            data-testid="read-back-overview-btn"
          >
            <GitBranch size={14} />
            <span>Book Overview</span>
          </button>

          <button
            type="button"
            className="btn-archival"
            onClick={onBackToCanon}
            data-testid="read-back-canon-btn"
          >
            <ArrowLeft size={14} />
            <span>Canon</span>
          </button>
        </div>
      </header>

      {/* Chapter Selector Pills */}
      <div className="cbs-chapter-bar">
        <div className="cbs-chapter-bar-head">
          <span className="eyebrow">Chapters ({book.chapterCount})</span>
          <span className="cbs-chapter-legend">
            <span className="cbs-dot-key">
              <span className="cbs-dot cbs-dot-scroll" /> Scroll Letters Match
            </span>
            <span className="cbs-dot-key">
              <span className="cbs-dot cbs-dot-note" /> Textual Note
            </span>
          </span>
        </div>
        <div className="cbs-chapter-pills" role="tablist" aria-label="Select Chapter">
          {Array.from({ length: book.chapterCount }, (_, idx) => idx + 1).map((ch) => {
            const chMeta = chapterOldestMap.get(ch);
            const hasHighlight = bookExactHighlights.chapters.has(ch);
            const hasAssumption = chapterAssumptionSet.has(ch);
            const isSelected = ch === chapter;
            const compact = book.chapterCount > 32;
            const tooltip = chMeta
              ? `Ch. ${ch} · Oldest: ${chMeta.oldestManuscriptSiglum} (${chMeta.dateDisplay}, ~${Math.round(chMeta.ageYears2026).toLocaleString()} yrs)`
              : `Chapter ${ch}`;
            return (
              <button
                key={ch}
                type="button"
                role="tab"
                aria-selected={isSelected}
                data-testid={`cbs-chapter-pill-${ch}`}
                className={`cbs-chapter-pill ${isSelected ? 'is-active' : ''} ${
                  hasHighlight ? 'has-scroll' : ''
                }`}
                onClick={() => onSelectChapter(ch)}
                title={tooltip}
              >
                <span>{compact ? ch : `Ch. ${ch}`}</span>
                {hasHighlight && (
                  <span className="cbs-pill-dot cbs-dot-scroll" aria-hidden="true" />
                )}
                {!hasHighlight && hasAssumption && (
                  <span className="cbs-pill-dot cbs-dot-note" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>

        {bookExactHighlights.spots.length > 0 && (
          <div className="cbs-spotlight-jump-strip">
            <span className="cbs-jump-label">
              <Sparkles size={12} />
              <span>Highlighted Scroll Letters in {book.name}:</span>
            </span>
            <div className="cbs-jump-pills">
              {bookExactHighlights.spots.slice(0, 6).map((spot) => (
                <button
                  key={`${spot.chapter}:${spot.verse}:${spot.siglum}`}
                  type="button"
                  className="cbs-jump-pill"
                  data-testid={`cbs-jump-pill-${spot.chapter}-${spot.verse}`}
                  onClick={() => handleOpenVerse(spot.verse, spot.chapter)}
                  title={`Open ${book.name} ${spot.chapter}:${spot.verse} on ${spot.folioLabel}`}
                >
                  <strong>
                    Ch. {spot.chapter}:{spot.verse}
                  </strong>
                  <span className="font-mono cbs-jump-siglum">{spot.siglum}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Single-Column Full-Width Chapter Reader (Sources pane removed — covered in Overview & Verse view) */}
      <article className="cbs-scripture-panel" aria-label={`${book.name} Chapter ${chapter} Text`}>
        <div className="cbs-scripture-head">
          <div>
            <div className="eyebrow">
              {translationFullName} · {translationLicense}
            </div>
            <h3 className="font-serif cbs-chapter-heading">
              {book.name} — Chapter {chapter}
            </h3>
            {currentChapterMeta && (
              <p className="cbs-chapter-meta-line">
                Oldest surviving witness for Ch. {chapter}:{' '}
                <strong>
                  {manuscriptsById[currentChapterMeta.oldestManuscriptId]?.name ??
                    currentChapterMeta.oldestManuscriptSiglum}
                </strong>{' '}
                (<span className="font-mono">{currentChapterMeta.oldestManuscriptSiglum}</span>),{' '}
                {currentChapterMeta.dateDisplay}, ~
                {Math.round(currentChapterMeta.ageYears2026).toLocaleString()} yrs
              </p>
            )}
          </div>

          <div className="cbs-ch-nav">
            <button
              type="button"
              className="btn-archival"
              disabled={chapter <= 1}
              onClick={() => onSelectChapter(Math.max(1, chapter - 1))}
            >
              <ChevronLeft size={14} />
              <span>Prev Ch.</span>
            </button>
            <button
              type="button"
              className="btn-archival"
              disabled={chapter >= book.chapterCount}
              onClick={() => onSelectChapter(Math.min(book.chapterCount, chapter + 1))}
            >
              <span>Next Ch.</span>
              <ChevronRight size={14} />
            </button>
          </div>
        </div>

        <p className="cbs-verse-hint">
          Click any verse below to inspect its original Hebrew/Greek script, ancient manuscript
          photos, and 4-stage translation flow.
        </p>

        {bookTextLoading ? (
          <div className="cbs-loading-state">
            Loading {book.name} Chapter {chapter} ({translationLabel})…
          </div>
        ) : bookTextError ? (
          <div className="cbs-error-state">
            <AlertCircle size={15} />
            <span>Unable to load chapter text: {bookTextError}</span>
          </div>
        ) : activeChapterVerses.length === 0 ? (
          <div className="cbs-loading-state">
            No verses available for {book.name} Chapter {chapter}.
          </div>
        ) : (
          <div className="cbs-verses-list">
            {activeChapterVerses.map(({ verse, text }) => {
              const hasScrollLetters =
                getExactFolioHighlightsForVerse(book.id, chapter, verse).length > 0;
              const curated = curatedVerses.find(
                (vp) =>
                  vp.chapter === chapter &&
                  verse >= vp.verse &&
                  verse <= (vp.verseEnd ?? vp.verse)
              );
              const hasAssumption = Boolean(curated?.hasTextualAssumption);

              return (
                <button
                  key={verse}
                  type="button"
                  className={`cbs-verse-row ${hasScrollLetters ? 'has-scroll-letters' : ''}`}
                  onClick={() => handleOpenVerse(verse)}
                  data-testid={`read-verse-row-${verse}`}
                >
                  <span className="cbs-verse-num font-mono">{verse}</span>
                  <span className="cbs-verse-content">
                    <span className="cbs-verse-text font-serif">{text}</span>
                    {(hasScrollLetters || hasAssumption) && (
                      <span className="cbs-verse-badges">
                        {hasScrollLetters && (
                          <span className="cbs-badge cbs-badge-scroll">
                            <ScrollText size={11} />
                            <span>Scroll Letters</span>
                          </span>
                        )}
                        {hasAssumption && (
                          <span className="cbs-badge cbs-badge-note">
                            <Sparkles size={11} />
                            <span>Textual Note</span>
                          </span>
                        )}
                      </span>
                    )}
                  </span>
                  <span className="cbs-verse-zoom-cue" aria-hidden="true">
                    <ArrowRight size={14} />
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </article>
    </div>
  );
};
