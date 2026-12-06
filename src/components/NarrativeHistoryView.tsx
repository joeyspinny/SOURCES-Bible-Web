import React, { useMemo, useState } from 'react';
import { assetUrl } from '../utils/assetUrl';
import {
  Archive,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Compass,
  Copy,
  Info,
  Landmark,
  Layers,
  ScrollText,
  Sparkles,
  Sun,
} from 'lucide-react';
import type { BookAnalysis, Manuscript, ManuscriptTradition } from '../types/bible';
import { getTraditionColor, getTraditionLabel } from '../constants/traditions';
import {
  BIG_PICTURE_STEPS,
  HISTORICAL_ERAS,
  PLAIN_ENGLISH_GLOSSARY,
  SURVIVAL_FACTORS,
  type AssemblageBookStatus,
} from '../data/historicalAssemblages';
import '../styles/narrativeHistory.css';

export interface NarrativeHistoryViewProps {
  books: BookAnalysis[];
  manuscripts: Manuscript[];
  manuscriptsById: Map<string, Manuscript>;
  onSelectManuscript: (manuscriptId: string) => void;
  onSelectTradition: (tradition: ManuscriptTradition) => void;
  onExploreBook: (bookId: string) => void;
  onNavigateView: (view: '3d' | 'zoom' | 'table' | 'manuscripts') => void;
}

const SURVIVAL_ICONS: Record<string, React.ReactNode> = {
  'desert-dryness': <Sun size={16} />,
  'monastery-vaults': <Landmark size={16} />,
  'synagogue-genizot': <Archive size={16} />,
  'continuous-recopying': <Copy size={16} />,
};

const STATUS_LABEL: Record<AssemblageBookStatus, string> = {
  bound: 'Bound together in one volume',
  separate: 'Circulated as separate scrolls / booklets',
  absent: 'Not yet written or absent from that collection',
};

export const NarrativeHistoryView: React.FC<NarrativeHistoryViewProps> = ({
  books,
  manuscripts,
  manuscriptsById,
  onSelectManuscript,
  onSelectTradition,
  onExploreBook,
  onNavigateView,
}) => {
  const [activeEraIndex, setActiveEraIndex] = useState(0);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const activeEra = HISTORICAL_ERAS[activeEraIndex] ?? HISTORICAL_ERAS[0];
  const prevEra = activeEraIndex > 0 ? HISTORICAL_ERAS[activeEraIndex - 1] : null;
  const nextEra =
    activeEraIndex < HISTORICAL_ERAS.length - 1 ? HISTORICAL_ERAS[activeEraIndex + 1] : null;

  const sortedBooks = useMemo(
    () => [...books].sort((a, b) => a.order - b.order),
    [books]
  );

  const otBooks = useMemo(
    () => sortedBooks.filter((b) => b.testament === 'OT'),
    [sortedBooks]
  );

  const ntBooks = useMemo(
    () => sortedBooks.filter((b) => b.testament === 'NT'),
    [sortedBooks]
  );

  const eraCounts = useMemo(() => {
    let bound = 0;
    let separate = 0;
    let absent = 0;
    for (const book of sortedBooks) {
      const status = activeEra.getBookStatus(book);
      if (status === 'bound') bound += 1;
      else if (status === 'separate') separate += 1;
      else absent += 1;
    }
    return { bound, separate, absent };
  }, [activeEra, sortedBooks]);

  const fallbackManuscriptMap = useMemo(() => {
    const map = new Map<string, Manuscript>();
    for (const ms of manuscripts) {
      map.set(ms.id, ms);
    }
    return map;
  }, [manuscripts]);

  const resolveManuscript = (id: string): Manuscript | undefined => {
    if (typeof manuscriptsById?.get === 'function') {
      return manuscriptsById.get(id) ?? fallbackManuscriptMap.get(id);
    }
    const record = manuscriptsById as unknown as Record<string, Manuscript> | undefined;
    return record?.[id] ?? fallbackManuscriptMap.get(id);
  };

  const eraArtifacts = useMemo(() => {
    return activeEra.featuredArtifacts
      .map((artifact) => {
        const manuscript = resolveManuscript(artifact.manuscriptId);
        if (!manuscript) return null;
        return { ...artifact, manuscript };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [activeEra, manuscriptsById, fallbackManuscriptMap]);

  const verifiedPhotoCount = useMemo(
    () => manuscripts.filter((ms) => Boolean(ms.imagePath)).length,
    [manuscripts]
  );

  const handleImageError = (id: string) => {
    setFailedImages((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  };

  return (
    <div className="nh-page">
      {/* 1. Welcoming Editorial Opening */}
      <section className="nh-hero" aria-labelledby="nh-hero-heading">
        <div className="nh-hero-header">
          <span className="eyebrow">Museum Exhibition · Orientation for Readers</span>
          <h2 id="nh-hero-heading" className="nh-hero-title">
            How We Have the Bible Today
          </h2>
          <p className="nh-hero-lead">
            Before the printing press, &lsquo;the Bible&rsquo; was rarely a single bound book. For
            over two thousand years, its 66 books traveled across history in different physical
            assemblages—first as silver amulets and rolled leather scrolls, then as early Christian
            papyrus notebooks, giant single-volume parchment Bibles, vowel-pointed Hebrew codices,
            and finally modern critical editions.
          </p>
        </div>

        <div className="nh-big-picture" aria-label="Four-stage overview of how the Bible reached us">
          {BIG_PICTURE_STEPS.map((item) => (
            <article key={item.step} className="nh-step-card">
              <div className="nh-step-top">
                <span className="nh-step-num">Step {item.step} of 4</span>
                <span className="nh-step-tag">{item.tag}</span>
              </div>
              <h3 className="nh-step-title">{item.title}</h3>
              <p className="nh-step-summary">{item.summary}</p>
            </article>
          ))}
        </div>
      </section>

      {/* 2. Interactive "Assemblages Across History" Timeline & 66-Book Visual Shelf */}
      <section className="nh-timeline-section" aria-labelledby="nh-timeline-heading">
        <div className="nh-section-header">
          <div>
            <span className="eyebrow">Interactive Historical Timeline</span>
            <h2 id="nh-timeline-heading" className="nh-section-title">
              Assemblages Across History
            </h2>
            <p className="nh-section-subtitle">
              Step through eight historical eras to see what a reader actually held in their hands—and
              which of the 66 books traveled separately versus together.
            </p>
          </div>

          <div className="nh-era-controls" aria-label="Era navigation">
            <button
              type="button"
              className="btn-archival"
              disabled={!prevEra}
              onClick={() => prevEra && setActiveEraIndex(activeEraIndex - 1)}
              style={{ opacity: prevEra ? 1 : 0.45, cursor: prevEra ? 'pointer' : 'not-allowed' }}
            >
              <ArrowLeft size={14} />
              <span>Previous</span>
            </button>
            <span className="nh-era-counter">
              Era {activeEra.stepNumber} / {HISTORICAL_ERAS.length}
            </span>
            <button
              type="button"
              className="btn-archival btn-archival-primary"
              disabled={!nextEra}
              onClick={() => nextEra && setActiveEraIndex(activeEraIndex + 1)}
              style={{ opacity: nextEra ? 1 : 0.45, cursor: nextEra ? 'pointer' : 'not-allowed' }}
            >
              <span>Next Era</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>

        {/* Horizontal Era Stepper */}
        <div className="nh-stepper" role="tablist" aria-label="Historical eras">
          {HISTORICAL_ERAS.map((era, idx) => {
            const isActive = idx === activeEraIndex;
            return (
              <button
                key={era.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`nh-stepper-btn ${isActive ? 'is-active' : ''}`}
                onClick={() => setActiveEraIndex(idx)}
              >
                <span className="nh-stepper-meta">
                  <span>Era {era.stepNumber}</span>
                </span>
                <span className="nh-stepper-date">{era.dateSpan}</span>
                <span className="nh-stepper-title">{era.shortTitle}</span>
              </button>
            );
          })}
        </div>

        {/* Active Era Panel */}
        <article className="nh-era-panel" role="tabpanel" aria-label={activeEra.title}>
          <div className="nh-era-top">
            <div className="nh-era-badges">
              <span className="nh-date-pill">{activeEra.dateSpan}</span>
              {activeEra.traditions.map((tradition) => (
                <button
                  key={tradition}
                  type="button"
                  className="nh-tradition-btn"
                  onClick={() => onSelectTradition(tradition)}
                  title={`Open lay guide to ${getTraditionLabel(tradition)}`}
                >
                  <span
                    className="nh-tradition-dot"
                    style={{ backgroundColor: getTraditionColor(tradition) }}
                  />
                  <span>{getTraditionLabel(tradition)}</span>
                  <Info size={12} style={{ color: 'var(--ink-muted)' }} />
                </button>
              ))}
            </div>

            <div>
              <h3 className="nh-era-title">{activeEra.title}</h3>
              <p className="nh-era-subtitle">{activeEra.subtitle}</p>
            </div>

            <p className="nh-era-narrative">{activeEra.narrative}</p>

            <div className="nh-insight-callout">
              <strong>How the 66 books traveled:</strong> {activeEra.assemblageInsight}
            </div>

            {activeEra.bookletHighlights && activeEra.bookletHighlights.length > 0 && (
              <div className="nh-booklet-row" aria-label="Known early church booklets">
                {activeEra.bookletHighlights.map((item) => (
                  <span key={item} className="nh-booklet-pill">
                    {item}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Live 66-Book Assemblage Shelf + "What a Reader Held" Card */}
          <div className="nh-exhibit-grid">
            <div className="nh-shelf-card">
              <div className="nh-shelf-head">
                <div>
                  <h4 className="nh-shelf-title">The 66 Books in This Era</h4>
                </div>
                <div className="nh-shelf-legend" aria-label="66-book status legend">
                  <span className="nh-legend-item">
                    <span className="nh-legend-swatch is-bound" />
                    <span>Bound together ({eraCounts.bound})</span>
                  </span>
                  <span className="nh-legend-item">
                    <span className="nh-legend-swatch is-separate" />
                    <span>Separate scrolls / booklets ({eraCounts.separate})</span>
                  </span>
                  <span className="nh-legend-item">
                    <span className="nh-legend-swatch is-absent" />
                    <span>Absent / not yet written ({eraCounts.absent})</span>
                  </span>
                </div>
              </div>

              <div className="nh-testament-block">
                <span className="nh-testament-label">Old Testament · 39 Books</span>
                <div className="nh-books-grid">
                  {otBooks.map((book) => {
                    const status = activeEra.getBookStatus(book);
                    return (
                      <button
                        key={book.id}
                        type="button"
                        className={`nh-book-chip is-${status}`}
                        onClick={() => onExploreBook(book.id)}
                        title={`${book.name} — ${STATUS_LABEL[status]}. Click to explore in Zoom Explorer.`}
                        aria-label={`${book.name}: ${STATUS_LABEL[status]}`}
                      >
                        {book.abbreviation}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="nh-testament-block">
                <span className="nh-testament-label">New Testament · 27 Books</span>
                <div className="nh-books-grid">
                  {ntBooks.map((book) => {
                    const status = activeEra.getBookStatus(book);
                    return (
                      <button
                        key={book.id}
                        type="button"
                        className={`nh-book-chip is-${status}`}
                        onClick={() => onExploreBook(book.id)}
                        title={`${book.name} — ${STATUS_LABEL[status]}. Click to explore in Zoom Explorer.`}
                        aria-label={`${book.name}: ${STATUS_LABEL[status]}`}
                      >
                        {book.abbreviation}
                      </button>
                    );
                  })}
                </div>
              </div>

              <p className="nh-shelf-hint">
                Click any of the 66 books above to open its chapters, surviving scrolls, and verses
                in the Zoom Explorer.
              </p>
            </div>

            <aside className="nh-held-card" aria-label="What a reader held in this era">
              <h4 className="nh-shelf-title">What a Reader Held</h4>
              <dl className="nh-held-list">
                <div className="nh-held-row">
                  <dt>Physical Format</dt>
                  <dd>{activeEra.whatReaderHeld.format}</dd>
                </div>
                <div className="nh-held-row">
                  <dt>Writing Material</dt>
                  <dd>{activeEra.whatReaderHeld.material}</dd>
                </div>
                <div className="nh-held-row">
                  <dt>Language(s)</dt>
                  <dd>{activeEra.whatReaderHeld.languages}</dd>
                </div>
                <div className="nh-held-row">
                  <dt>Typical Size &amp; Scale</dt>
                  <dd>{activeEra.whatReaderHeld.typicalSize}</dd>
                </div>
                <div className="nh-held-row">
                  <dt>How It Survived</dt>
                  <dd>{activeEra.whatReaderHeld.howItSurvived}</dd>
                </div>
              </dl>
            </aside>
          </div>

          {/* Archival Manuscript Plates from This Era */}
          <div className="nh-artifacts-section">
            <div>
              <span className="eyebrow">Surviving Archival Witnesses</span>
              <h4 className="nh-shelf-title" style={{ marginTop: 2 }}>
                Key Artifacts from {activeEra.dateSpan}
              </h4>
            </div>

            <div className="nh-artifacts-grid">
              {eraArtifacts.map(({ manuscript, eraCaption }) => {
                const showPhoto = Boolean(manuscript.imagePath) && !failedImages[manuscript.id];
                return (
                  <button
                    key={manuscript.id}
                    type="button"
                    className="nh-artifact-card"
                    onClick={() => onSelectManuscript(manuscript.id)}
                  >
                    {showPhoto ? (
                      <img
                        src={assetUrl(manuscript.imagePath!)}
                        alt={`${manuscript.name} (${manuscript.siglum})`}
                        className="nh-artifact-img"
                        onError={() => handleImageError(manuscript.id)}
                      />
                    ) : (
                      <div className="nh-artifact-placeholder">
                        <ScrollText size={22} />
                        <span className="siglum">{manuscript.siglum}</span>
                        <span style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                          {manuscript.script} · View archive details
                        </span>
                      </div>
                    )}
                    <div className="nh-artifact-body">
                      <div className="nh-artifact-meta">
                        <span className="siglum">{manuscript.siglum}</span>
                        <span className="nh-artifact-date">{manuscript.dateDisplay}</span>
                      </div>
                      <h5 className="nh-artifact-name">{manuscript.name}</h5>
                      <p className="nh-artifact-caption">{eraCaption}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Guided Era Footer */}
          <div className="nh-era-footer">
            {prevEra ? (
              <button
                type="button"
                className="btn-archival"
                onClick={() => setActiveEraIndex(activeEraIndex - 1)}
              >
                <ArrowLeft size={14} />
                <span>
                  Back to Era {prevEra.stepNumber}: {prevEra.shortTitle}
                </span>
              </button>
            ) : (
              <span className="eyebrow">Beginning of Surviving Manuscript Record</span>
            )}

            {nextEra ? (
              <button
                type="button"
                className="btn-archival btn-archival-primary"
                onClick={() => setActiveEraIndex(activeEraIndex + 1)}
              >
                <span>
                  Continue to Era {nextEra.stepNumber}: {nextEra.shortTitle}
                </span>
                <ArrowRight size={14} />
              </button>
            ) : (
              <button
                type="button"
                className="btn-archival btn-archival-primary"
                onClick={() => onNavigateView('zoom')}
              >
                <span>Start Exploring the 66 Books</span>
                <ArrowRight size={14} />
              </button>
            )}
          </div>
        </article>
      </section>

      {/* 3. Lay Reader's Survival Guide & Plain-English Glossary */}
      <section className="nh-guide-section" aria-labelledby="nh-survival-heading">
        <div className="nh-section-header">
          <div>
            <span className="eyebrow">Reader&rsquo;s Field Guide</span>
            <h2 id="nh-survival-heading" className="nh-section-title">
              How Ancient Pages Survived 2,000 Years
            </h2>
            <p className="nh-section-subtitle">
              Papyrus and leather normally rot within a generation. Four historical accidents—and
              centuries of scribal devotion—preserved the {manuscripts.length} witnesses ({verifiedPhotoCount}{' '}
              archival photographs) in this exhibition.
            </p>
          </div>
        </div>

        <div className="nh-survival-grid">
          {SURVIVAL_FACTORS.map((factor) => (
            <article key={factor.id} className="nh-survival-card">
              <div className="nh-survival-icon" aria-hidden="true">
                {SURVIVAL_ICONS[factor.id] ?? <Sparkles size={16} />}
              </div>
              <h3 className="nh-survival-title">{factor.title}</h3>
              <span className="nh-survival-region">{factor.regionExample}</span>
              <p className="nh-survival-text">{factor.explanation}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="nh-guide-section" aria-labelledby="nh-glossary-heading">
        <div>
          <span className="eyebrow">Zero-Jargon Reference</span>
          <h2 id="nh-glossary-heading" className="nh-section-title">
            Eight Essential Terms in Plain English
          </h2>
          <p className="nh-section-subtitle">
            Everything you need to read Bible footnotes and manuscript labels with confidence.
          </p>
        </div>

        <div className="nh-glossary-grid">
          {PLAIN_ENGLISH_GLOSSARY.map((entry) => (
            <article key={entry.term} className="nh-glossary-card">
              <h3 className="nh-glossary-term">{entry.term}</h3>
              <p className="nh-glossary-def">{entry.plainDefinition}</p>
              <p className="nh-glossary-why">
                <strong>Why it matters:</strong> {entry.whyItMatters}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Closing CTA */}
      <section className="nh-cta-panel" aria-label="Next steps to explore the Bible">
        <div>
          <span className="eyebrow">Continue Your Exploration</span>
          <h2 className="nh-section-title" style={{ marginBottom: 4 }}>
            Trace Any Book, Chapter, or Verse Yourself
          </h2>
          <p className="nh-section-subtitle">
            Jump straight into the interactive 66-book Zoom Explorer, walk the 3D Canon Atlas, or
            browse the full catalog of {manuscripts.length} ancient manuscripts.
          </p>
        </div>

        <div className="nh-cta-buttons">
          <button
            type="button"
            className="btn-archival btn-archival-primary"
            onClick={() => onNavigateView('zoom')}
          >
            <Layers size={15} />
            <span>Open Zoom Explorer</span>
          </button>
          <button
            type="button"
            className="btn-archival"
            onClick={() => onNavigateView('3d')}
          >
            <Compass size={15} />
            <span>3D Canon Atlas</span>
          </button>
          <button
            type="button"
            className="btn-archival"
            onClick={() => onNavigateView('manuscripts')}
          >
            <ScrollText size={15} />
            <span>Manuscript Catalog</span>
          </button>
          <button
            type="button"
            className="btn-archival"
            onClick={() => onNavigateView('table')}
          >
            <BookOpen size={15} />
            <span>66-Book Table</span>
          </button>
        </div>
      </section>
    </div>
  );
};
