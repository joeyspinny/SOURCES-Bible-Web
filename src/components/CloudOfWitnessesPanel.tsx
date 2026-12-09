import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  History,
  Loader2,
  Scale,
  Users,
} from 'lucide-react';
import type { BookAnalysis, Manuscript } from '../types/bible';
import {
  WITNESS_ERA_META,
  getCuratedWitnessesForVerse,
  type LineageBridgeStep,
  type WitnessEraId,
} from '../data/curatedWitnesses';
import { getLivingEchoesForPassage } from '../data/livingEchoesLinks';
import {
  fetchLiveCommentariesForVerse,
  type LiveCommentaryEntry,
} from '../utils/witnessesApi';
import {
  tokenizeCommentaryRefs,
  type ParsedScriptureRef,
} from '../utils/commentaryRefs';
import { buildDeepLinkUrl } from '../utils/deepLink';
import '../styles/cloudOfWitnesses.css';

export type WitnessFilterId =
  | 'all'
  | WitnessEraId
  | 'live_commentaries'
  | 'living_echoes';

export interface CrossRefOrigin {
  bookId: string;
  bookName: string;
  chapter: number;
  verse: number;
}

export interface CloudOfWitnessesPanelProps {
  book: BookAnalysis;
  chapter: number;
  verse: number;
  englishText: string | null;
  translationLabel: string;
  translationId?: string;
  oldestManuscript?: Manuscript | null;
  targetCommentatorId?: string | null;
  crossRefOrigin?: CrossRefOrigin | null;
  onSelectManuscript: (manuscriptId: string) => void;
  onNavigateToCrossRef?: (ref: ParsedScriptureRef, fromCommentatorId: string) => void;
  onReturnFromCrossRef?: () => void;
}

const FILTER_OPTIONS: Array<{ id: WitnessFilterId; label: string; dotColor?: string }> = [
  { id: 'all', label: 'All' },
  { id: 'patristic', label: 'Patristic', dotColor: WITNESS_ERA_META.patristic.color },
  { id: 'medieval', label: 'Medieval', dotColor: WITNESS_ERA_META.medieval.color },
  { id: 'reformation', label: 'Reformation', dotColor: WITNESS_ERA_META.reformation.color },
  { id: 'puritan_revival', label: 'Puritan / Revival', dotColor: WITNESS_ERA_META.puritan_revival.color },
  { id: 'jewish_tradition', label: 'Jewish Tradition', dotColor: WITNESS_ERA_META.jewish_tradition.color },
  { id: 'live_commentaries', label: 'Commentaries', dotColor: '#8B4A2B' },
  { id: 'living_echoes', label: 'Living Echoes', dotColor: '#2F4F6F' },
];

export const CloudOfWitnessesPanel: React.FC<CloudOfWitnessesPanelProps> = ({
  book,
  chapter,
  verse,
  englishText,
  translationLabel,
  translationId,
  oldestManuscript,
  targetCommentatorId,
  crossRefOrigin,
  onSelectManuscript,
  onNavigateToCrossRef,
  onReturnFromCrossRef,
}) => {
  const curated = useMemo(
    () => getCuratedWitnessesForVerse(book.id, chapter, verse),
    [book.id, chapter, verse],
  );

  const [activeFilter, setActiveFilter] = useState<WitnessFilterId>('all');
  const [liveEntries, setLiveEntries] = useState<LiveCommentaryEntry[]>([]);
  const [liveLoading, setLiveLoading] = useState<boolean>(false);
  const [liveLoadedKey, setLiveLoadedKey] = useState<string>('');
  const [expandedCommentaryIds, setExpandedCommentaryIds] = useState<Record<string, boolean>>({});
  const [expandedTextIds, setExpandedTextIds] = useState<Record<string, boolean>>({});
  const commentatorItemRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const verseKey = `${book.id}:${chapter}:${verse}`;

  useEffect(() => {
    setActiveFilter('all');
    setExpandedTextIds({});
  }, [verseKey]);

  useEffect(() => {
    let cancelled = false;
    setLiveLoading(true);
    fetchLiveCommentariesForVerse(book.id, chapter, verse)
      .then((res) => {
        if (cancelled) return;
        setLiveEntries(res.entries);
        setLiveLoadedKey(verseKey);
        setLiveLoading(false);

        if (targetCommentatorId) {
          setExpandedCommentaryIds({ [targetCommentatorId]: true });
        } else if (!curated && res.entries.length > 0) {
          const initExpanded: Record<string, boolean> = {};
          res.entries.slice(0, 2).forEach((entry) => {
            initExpanded[entry.source.id] = true;
          });
          setExpandedCommentaryIds(initExpanded);
        } else {
          setExpandedCommentaryIds({});
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLiveEntries([]);
          setLiveLoadedKey(verseKey);
          setLiveLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [book.id, chapter, verse, verseKey, curated, targetCommentatorId]);

  // Expand & smoothly scroll to target commentator when arriving via cross-reference or &commentator= deep link
  useEffect(() => {
    if (!targetCommentatorId || liveLoading || liveLoadedKey !== verseKey) return;
    const hasMatch = liveEntries.some((e) => e.source.id === targetCommentatorId);
    if (!hasMatch) return;

    setExpandedCommentaryIds((prev) =>
      prev[targetCommentatorId] ? prev : { ...prev, [targetCommentatorId]: true },
    );

    const timer = window.setTimeout(() => {
      const el = commentatorItemRefs.current[targetCommentatorId];
      if (el && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 90);

    return () => window.clearTimeout(timer);
  }, [targetCommentatorId, liveLoading, liveLoadedKey, verseKey, liveEntries]);

  const fallbackLineage: LineageBridgeStep[] = useMemo(() => {
    const oldestLabel = oldestManuscript
      ? `${oldestManuscript.name} (${oldestManuscript.dateDisplay})`
      : `${book.oldestSourceDateDisplay}`;
    return [
      {
        stage: 'Manuscript',
        label: oldestLabel,
        detail: `Earliest surviving textual witness attesting ${book.name} ${chapter}.`,
        eraColor: '#A85A32',
        manuscriptId: oldestManuscript?.id,
      },
      {
        stage: 'Reformation',
        label: 'John Calvin (1540–1565)',
        detail: 'Line-by-line historical & grammatical exposition in the Geneva commentaries.',
        eraColor: '#8B4A2B',
      },
      {
        stage: 'Puritan / Revival',
        label: 'Matthew Henry, Gill, Clarke & JFB (1706–1875)',
        detail: 'Classic verse-by-verse expositions from the 18th and 19th centuries.',
        eraColor: '#9E6C14',
      },
      {
        stage: 'Living Echoes',
        label: 'Tim Keller, BibleProject & John Piper',
        detail: 'Tim Keller sermons, BibleProject videos, and modern studies.',
        eraColor: '#2F4F6F',
      },
    ];
  }, [book.name, book.oldestSourceDateDisplay, chapter, oldestManuscript]);

  const echoesList = useMemo(
    () => getLivingEchoesForPassage(book.id, chapter, curated?.livingEchoes),
    [book.id, chapter, curated?.livingEchoes],
  );

  const filteredCuratedWitnesses = useMemo(() => {
    if (!curated) return [];
    if (activeFilter === 'all') return curated.witnesses;
    if (activeFilter === 'live_commentaries' || activeFilter === 'living_echoes') return [];
    return curated.witnesses.filter((w) => w.era === activeFilter);
  }, [curated, activeFilter]);

  const filteredLiveEntries = useMemo(() => {
    if (activeFilter === 'living_echoes') return [];
    if (
      activeFilter === 'patristic' ||
      activeFilter === 'medieval' ||
      activeFilter === 'jewish_tradition'
    ) {
      return [];
    }
    if (activeFilter === 'reformation') {
      return liveEntries.filter((e) => e.source.era === 'Reformation');
    }
    if (activeFilter === 'puritan_revival') {
      return liveEntries.filter((e) => e.source.era === 'Puritan / Revival');
    }
    return liveEntries;
  }, [liveEntries, activeFilter]);

  const showLivingEchoes = activeFilter === 'all' || activeFilter === 'living_echoes';
  const showCuratedSection =
    curated !== null &&
    activeFilter !== 'live_commentaries' &&
    activeFilter !== 'living_echoes';
  const showLiveSection =
    activeFilter === 'all' ||
    activeFilter === 'live_commentaries' ||
    activeFilter === 'reformation' ||
    activeFilter === 'puritan_revival';

  const countForFilter = (id: WitnessFilterId): number => {
    if (id === 'all') {
      return (curated?.witnesses.length ?? 0) + liveEntries.length;
    }
    if (id === 'live_commentaries') return liveEntries.length;
    if (id === 'living_echoes') return echoesList.length;
    const cCount = curated ? curated.witnesses.filter((w) => w.era === id).length : 0;
    const lCount =
      id === 'reformation'
        ? liveEntries.filter((e) => e.source.era === 'Reformation').length
        : id === 'puritan_revival'
          ? liveEntries.filter((e) => e.source.era === 'Puritan / Revival').length
          : 0;
    return cCount + lCount;
  };

  const toggleLiveAccordion = (id: string) => {
    setExpandedCommentaryIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleFullText = (id: string) => {
    setExpandedTextIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const renderCommentaryProse = (proseText: string, commentatorId: string) => {
    const segments = tokenizeCommentaryRefs(proseText);
    return segments.map((seg, idx) => {
      if (seg.type === 'text') {
        return <React.Fragment key={`txt-${idx}`}>{seg.text}</React.Fragment>;
      }
      const href =
        buildDeepLinkUrl({
          book: seg.ref.bookId,
          ch: seg.ref.chapter,
          v: seg.ref.verse,
          tab: 'witnesses',
          commentator: commentatorId,
          t: translationId,
        }) ||
        `/?book=${encodeURIComponent(seg.ref.bookId)}&ch=${seg.ref.chapter}&verse=${seg.ref.verse}&tab=witnesses&commentator=${encodeURIComponent(commentatorId)}`;
      return (
        <a
          key={`ref-${idx}`}
          href={href}
          className="cow-crossref-link"
          data-testid={`cow-crossref-${seg.ref.bookId}-${seg.ref.chapter}-${seg.ref.verse}`}
          title={`Jump to ${seg.ref.bookName} ${seg.ref.chapter}:${seg.ref.verse}`}
          onClick={(e) => {
            if (
              onNavigateToCrossRef &&
              !e.metaKey &&
              !e.ctrlKey &&
              !e.shiftKey &&
              !e.altKey &&
              e.button === 0
            ) {
              e.preventDefault();
              onNavigateToCrossRef(seg.ref, commentatorId);
            }
          }}
        >
          {seg.text}
        </a>
      );
    });
  };

  const lineageSteps = curated?.lineageBridge ?? fallbackLineage;

  return (
    <div className="cow-root" data-testid="cloud-of-witnesses-panel">
      {crossRefOrigin && onReturnFromCrossRef && (
        <div className="cow-crossref-breadcrumb-row">
          <button
            type="button"
            className="cow-crossref-breadcrumb"
            onClick={onReturnFromCrossRef}
            data-testid="cow-crossref-back-btn"
          >
            <ArrowLeft size={13} aria-hidden="true" />
            <span>
              Back to {crossRefOrigin.bookName} {crossRefOrigin.chapter}:{crossRefOrigin.verse}
            </span>
          </button>
        </div>
      )}

      {/* 1. Passage Header */}
      <header className="cow-trust-header">
        <div className="cow-passage-heading-row">
          <div>
            <h3 className="cow-passage-ref">
              {curated?.reference ?? `${book.name} ${chapter}:${verse}`} — Cloud of Witnesses
            </h3>
            <p className="cow-passage-title">
              {curated?.title ??
                `Two thousand years of interpretation on ${book.name} ${chapter}:${verse}.`}
            </p>
          </div>
        </div>

        {englishText && (
          <blockquote className="cow-verse-echo-quote">
            <span className="cow-verse-echo-ver">{translationLabel}</span>
            {englishText}
          </blockquote>
        )}
      </header>

      {/* 2. The Lineage Bridge */}
      <section className="cow-card" aria-label="The Lineage Bridge">
        <div>
          <div className="cow-card-kicker">The Lineage Bridge · Manuscripts to Centuries of Preaching</div>
          <h4 className="cow-card-heading">
            From Surviving Scroll &amp; Codex to Historical Interpretation
          </h4>
        </div>

        <div className="cow-lineage-track">
          {lineageSteps.map((step, idx) => {
            const inner = (
              <>
                <div className="cow-lineage-stage-row">
                  <span
                    className="cow-lineage-dot"
                    style={{ backgroundColor: step.eraColor }}
                    aria-hidden="true"
                  />
                  <span className="cow-lineage-stage">{step.stage}</span>
                </div>
                <div className="cow-lineage-label">{step.label}</div>
                <p className="cow-lineage-detail">{step.detail}</p>
              </>
            );
            if (step.manuscriptId) {
              return (
                <button
                  key={`${step.stage}-${idx}`}
                  type="button"
                  className="cow-lineage-step is-clickable"
                  onClick={() => onSelectManuscript(step.manuscriptId!)}
                  title={`Inspect ${step.label} manuscript record`}
                >
                  {inner}
                </button>
              );
            }
            return (
              <div key={`${step.stage}-${idx}`} className="cow-lineage-step">
                {inner}
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Consensus vs. Fault-Line Card */}
      {curated?.faultLine && (
        <section
          className={`cow-card cow-faultline-card ${curated.faultLine.hasActiveDivergence ? 'is-divergent' : ''}`}
          aria-label="Consensus vs Fault-Line"
          data-testid="cow-faultline-card"
        >
          <div className="cow-faultline-head">
            <div>
              <div className="cow-card-kicker">Consensus vs. Fault-Line</div>
              <h4 className="cow-card-heading">{curated.faultLine.headline}</h4>
            </div>
            <span
              className={`cow-faultline-pill ${curated.faultLine.hasActiveDivergence ? '' : 'is-stable'}`}
            >
              <Scale size={11} style={{ marginRight: 4, verticalAlign: '-1px' }} aria-hidden="true" />
              {curated.faultLine.hasActiveDivergence
                ? 'Active Textual / Interpretive Fault-Line'
                : 'Broad Historical Consensus'}
            </span>
          </div>

          <div className="cow-faultline-grid">
            <div className="cow-faultline-col">
              <div className="cow-faultline-sub">Shared Consensus Across Eras</div>
              <p>{curated.faultLine.consensus}</p>
            </div>
            <div className="cow-faultline-col is-fault">
              <div className="cow-faultline-sub">Where Witnesses Diverged</div>
              <p>{curated.faultLine.faultLine}</p>
            </div>
          </div>
        </section>
      )}

      {/* 4. Era / Tradition Filter Pills */}
      <nav className="cow-filter-bar" aria-label="Filter witnesses by era or tradition">
        {FILTER_OPTIONS.map((opt) => {
          const isActive = activeFilter === opt.id;
          const cnt = countForFilter(opt.id);
          if (opt.id !== 'all' && cnt === 0 && !isActive) {
            return null;
          }
          return (
            <button
              key={opt.id}
              type="button"
              className={`cow-filter-pill ${isActive ? 'is-active' : ''}`}
              onClick={() => setActiveFilter(opt.id)}
              aria-pressed={isActive}
              data-testid={`cow-filter-${opt.id}`}
            >
              {opt.dotColor && (
                <span
                  className="cow-filter-dot"
                  style={{ backgroundColor: isActive ? '#fcfaf6' : opt.dotColor }}
                  aria-hidden="true"
                />
              )}
              <span>{opt.label}</span>
              <span className="cow-filter-count">{cnt}</span>
            </button>
          );
        })}
      </nav>

      {/* 5. Curated Verbatim Primary-Source Witness Cards */}
      {showCuratedSection && (
        <section className="cow-witness-list" aria-label="Curated Primary-Source Witnesses">
          {filteredCuratedWitnesses.length === 0 ? (
            <div className="cow-status-note">
              <History size={15} aria-hidden="true" />
              <span>
                No curated excerpts in this era filter for {curated.reference}. Try{' '}
                <strong>All</strong> or <strong>Commentaries</strong> below.
              </span>
            </div>
          ) : (
            filteredCuratedWitnesses.map((w) => {
              const meta = WITNESS_ERA_META[w.era];
              return (
                <article
                  key={w.id}
                  className="cow-witness-card"
                  style={{ borderLeftColor: meta.color }}
                  data-testid={`cow-witness-card-${w.id}`}
                >
                  <div className="cow-witness-head">
                    <div className="cow-witness-author-wrap">
                      <span
                        className="cow-monogram"
                        style={{ backgroundColor: meta.color }}
                        aria-hidden="true"
                      >
                        {w.monogram}
                      </span>
                      <div>
                        <h4 className="cow-author-name">{w.author}</h4>
                        <div className="cow-author-meta">
                          <span className="cow-era-tag">
                            <span
                              className="cow-filter-dot"
                              style={{ backgroundColor: meta.color }}
                              aria-hidden="true"
                            />
                            {meta.label}
                          </span>
                          <span>{w.dates}</span>
                          <span>·</span>
                          <span>{w.traditionLabel}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="cow-citation">{w.citation}</div>

                  <blockquote className="cow-quote">
                    &ldquo;{w.quote}&rdquo;
                  </blockquote>

                  <p className="cow-context-note">{w.contextNote}</p>
                </article>
              );
            })
          )}
        </section>
      )}

      {/* 6. Classical Commentaries Accordion */}
      {showLiveSection && (
        <section className="cow-card" aria-label="Classical Commentaries" data-testid="cow-live-commentaries">
          <div>
            <div className="cow-card-kicker">Classical Commentaries</div>
            <h4 className="cow-card-heading">
              Expositions for {book.name} {chapter}:{verse}
            </h4>
          </div>

          {liveLoading && liveLoadedKey !== verseKey ? (
            <div className="cow-status-note">
              <Loader2 size={15} className="cow-spin" aria-hidden="true" />
              <span>
                Loading classical commentaries for {book.name} {chapter}:{verse}…
              </span>
            </div>
          ) : filteredLiveEntries.length === 0 ? (
            <div className="cow-status-note">
              <Users size={15} aria-hidden="true" />
              <span>
                No commentary entries matched this filter for {book.name} {chapter}:{verse}.
              </span>
            </div>
          ) : (
            <div className="cow-live-accordion">
              {filteredLiveEntries.map((entry) => {
                const isOpen = Boolean(expandedCommentaryIds[entry.source.id]);
                const isFocused = targetCommentatorId === entry.source.id;
                const isFullText = Boolean(expandedTextIds[entry.source.id]);
                const needsTruncate = entry.text.length > 900;
                const visibleText =
                  needsTruncate && !isFullText
                    ? `${entry.text.slice(0, 900).trimEnd()}…`
                    : entry.text;

                return (
                  <div
                    key={entry.source.id}
                    ref={(el) => {
                      commentatorItemRefs.current[entry.source.id] = el;
                    }}
                    className={`cow-live-item ${isFocused ? 'is-focused-commentator' : ''}`}
                    data-testid={`cow-live-item-${entry.source.id}`}
                  >
                    <button
                      type="button"
                      className="cow-live-trigger"
                      aria-expanded={isOpen}
                      onClick={() => toggleLiveAccordion(entry.source.id)}
                      data-testid={`cow-live-toggle-${entry.source.id}`}
                    >
                      <div className="cow-live-trigger-left">
                        <span className="cow-live-monogram">{entry.source.monogram}</span>
                        <div>
                          <div className="cow-live-author">{entry.source.author}</div>
                          <div className="cow-live-sub">
                            {entry.source.title} · {entry.source.traditionTag}
                          </div>
                        </div>
                      </div>
                      <div className="cow-live-trigger-right">
                        <span className="cow-live-range-pill">{entry.verseRangeLabel}</span>
                        {isOpen ? (
                          <ChevronDown size={16} aria-hidden="true" />
                        ) : (
                          <ChevronRight size={16} aria-hidden="true" />
                        )}
                      </div>
                    </button>

                    {isOpen && (
                      <div className="cow-live-body">
                        <p className="cow-live-prose">
                          {renderCommentaryProse(visibleText, entry.source.id)}
                        </p>
                        {needsTruncate && (
                          <div>
                            <button
                              type="button"
                              className="vsf-inline-text-btn"
                              onClick={() => toggleFullText(entry.source.id)}
                            >
                              {isFullText ? 'Show shorter excerpt' : 'Read full commentary note →'}
                            </button>
                          </div>
                        )}
                        <div className="cow-live-footer">
                          <span>{entry.source.dates}</span>
                          <a
                            href={entry.source.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <span>Reference</span>
                            <ExternalLink size={11} aria-hidden="true" />
                          </a>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 7. Living Echoes */}
      {showLivingEchoes && (
        <section className="cow-card" aria-label="Living Echoes" data-testid="cow-living-echoes">
          <div>
            <div className="cow-card-kicker">Living Echoes</div>
            <h4 className="cow-card-heading">Modern Sermons &amp; Videos</h4>
          </div>

          <div className="cow-echoes-grid">
            {echoesList.map((echo) => (
              <a
                key={echo.id}
                href={echo.url}
                target="_blank"
                rel="noopener noreferrer"
                className="cow-echo-card"
                data-testid={`cow-echo-link-${echo.id}`}
              >
                <div>
                  <div className="cow-echo-top">
                    <span>{echo.ministryLabel}</span>
                    <ExternalLink size={12} aria-hidden="true" />
                  </div>
                  <h5 className="cow-echo-title">{echo.title}</h5>
                </div>
                <div className="cow-echo-meta">
                  {echo.speakerOrMinistry} · {echo.format} · {echo.year}
                </div>
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
