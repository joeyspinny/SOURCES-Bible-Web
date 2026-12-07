import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { assetUrl } from '../utils/assetUrl';
import { Archive, BookOpen, Layers, ScrollText, Sparkles, X } from 'lucide-react';
import type { BookAnalysis, Manuscript, ManuscriptTradition } from '../types/bible';
import {
  TRADITION_GUIDES,
  TRADITION_META,
  getCollectionsForTradition,
  getTraditionColor,
  getTraditionLabel,
} from '../constants/traditions';
import '../styles/traditionGuide.css';

export interface TraditionGuideDrawerProps {
  tradition: ManuscriptTradition | null;
  manuscripts: Manuscript[];
  books: BookAnalysis[];
  onClose: () => void;
  onSelectManuscript: (manuscriptId: string) => void;
  onSelectBook: (bookId: string) => void;
  selectedCollectionId?: string | null;
  onSelectCollection?: (collectionId: string | null) => void;
}

interface ConnectedBookEntry {
  book: BookAnalysis;
  badge: string;
}

export const TraditionGuideDrawer: React.FC<TraditionGuideDrawerProps> = ({
  tradition,
  manuscripts,
  books,
  onClose,
  onSelectManuscript,
  onSelectBook,
  selectedCollectionId,
  onSelectCollection,
}) => {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [internalCollectionId, setInternalCollectionId] = useState<string | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);

  const isCollectionControlled = selectedCollectionId !== undefined;
  const effectiveCollectionId = isCollectionControlled
    ? selectedCollectionId ?? null
    : internalCollectionId;

  useEffect(() => {
    setFailedImages({});
    if (!isCollectionControlled) {
      setInternalCollectionId(null);
    }
  }, [tradition, isCollectionControlled]);

  const handleSelectCollection = (nextId: string | null) => {
    if (!isCollectionControlled) {
      setInternalCollectionId(nextId);
    }
    onSelectCollection?.(nextId);
  };

  useEffect(() => {
    if (!tradition) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const dialogs = document.querySelectorAll('[role="dialog"][aria-modal="true"]');
        if (dialogs.length > 0 && dialogs[dialogs.length - 1] !== backdropRef.current) {
          return;
        }
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [tradition, onClose]);

  const collections = useMemo(
    () => (tradition ? getCollectionsForTradition(tradition) : []),
    [tradition]
  );

  const activeCollection = useMemo(() => {
    if (!tradition || !effectiveCollectionId) return null;
    return collections.find((c) => c.id === effectiveCollectionId) ?? null;
  }, [collections, effectiveCollectionId, tradition]);

  const activeCollectionMsIds = useMemo(() => {
    if (!activeCollection) return null;
    return new Set(activeCollection.manuscriptIds);
  }, [activeCollection]);

  const traditionManuscripts = useMemo(() => {
    if (!tradition) return [];
    return manuscripts
      .filter((ms) => ms.tradition === tradition)
      .sort((a, b) => {
        const aHasImg = a.imagePath ? 0 : 1;
        const bHasImg = b.imagePath ? 0 : 1;
        if (aHasImg !== bHasImg) return aHasImg - bHasImg;
        return a.dateMinYear - b.dateMinYear;
      });
  }, [manuscripts, tradition]);

  const displayedManuscripts = useMemo(() => {
    if (!activeCollectionMsIds) return traditionManuscripts;
    return traditionManuscripts.filter((ms) => activeCollectionMsIds.has(ms.id));
  }, [traditionManuscripts, activeCollectionMsIds]);

  const manuscriptsById = useMemo(() => {
    const map = new Map<string, Manuscript>();
    for (const ms of manuscripts) map.set(ms.id, ms);
    return map;
  }, [manuscripts]);

  const connectedBooks = useMemo<ConnectedBookEntry[]>(() => {
    if (!tradition) return [];
    const msIdsInTradition = new Set(traditionManuscripts.map((m) => m.id));
    const result: ConnectedBookEntry[] = [];

    const sortedBooks = [...books].sort((a, b) => a.order - b.order);
    for (const book of sortedBooks) {
      const matchingColMsIds = activeCollectionMsIds
        ? book.manuscriptIds.filter((id) => activeCollectionMsIds.has(id))
        : null;

      if (matchingColMsIds && matchingColMsIds.length === 0) {
        continue;
      }

      const sourceMatch = book.sourcePercentages.find(
        (s) => s.tradition === tradition && s.percentage > 0
      );
      if (sourceMatch) {
        result.push({
          book,
          badge: `${Math.round(sourceMatch.percentage)}%`,
        });
        continue;
      }

      const witnessMatch = book.witnessCoveragePercentages.find(
        (w) => w.tradition === tradition && w.percentage > 0
      );
      if (witnessMatch) {
        result.push({
          book,
          badge: `${Math.round(witnessMatch.percentage)}% cov.`,
        });
        continue;
      }

      if (matchingColMsIds && matchingColMsIds.length > 0) {
        const firstSiglum = manuscriptsById.get(matchingColMsIds[0])?.siglum;
        result.push({
          book,
          badge:
            matchingColMsIds.length === 1 && firstSiglum
              ? firstSiglum
              : `${matchingColMsIds.length} witnesses`,
        });
        continue;
      }

      // Include direct manuscript links for traditions like pre_dss_hebrew
      // that appear in cataloged witnesses rather than percentage breakdowns.
      const hasDirectMs = book.manuscriptIds.some((id) => msIdsInTradition.has(id));
      if (hasDirectMs && tradition === 'pre_dss_hebrew') {
        result.push({
          book,
          badge: 'Early fragment',
        });
      }
    }

    return result;
  }, [books, tradition, traditionManuscripts, activeCollectionMsIds, manuscriptsById]);

  if (!tradition) return null;

  const guide = TRADITION_GUIDES[tradition];
  const meta = TRADITION_META[tradition];
  const traditionColor = getTraditionColor(tradition);

  const drawerContent = (
    <div
      ref={backdropRef}
      className="tgd-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${guide.plainTitle} guide`}
    >
      <aside className="tgd-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="tgd-accent-bar" style={{ backgroundColor: traditionColor }} />

        <header className="tgd-header">
          <div>
            <div className="tgd-eyebrow-row">
              <span
                className="tgd-tradition-dot"
                style={{ backgroundColor: traditionColor }}
                aria-hidden="true"
              />
              <span className="eyebrow" style={{ color: traditionColor }}>
                Manuscript Tradition Guide · {getTraditionLabel(tradition)}
              </span>
              {meta?.shortLabel && <span className="siglum">{meta.shortLabel}</span>}
            </div>
            <h2 className="tgd-title">{guide.plainTitle}</h2>
            <p className="tgd-subtitle">{guide.subtitle}</p>
          </div>

          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close tradition guide"
          >
            <X size={17} />
          </button>
        </header>

        <div className="tgd-body">
          {/* 2-Tier Collection Drill-Down Chips */}
          {collections.length > 0 && (
            <section className="tgd-collection-section" aria-label="Sub-collections">
              <div className="tgd-collection-header">
                <span className="tgd-collection-eyebrow">
                  <Layers size={13} style={{ color: traditionColor }} aria-hidden="true" />
                  <span>Filter by Landmark Collection</span>
                </span>
                {activeCollection && (
                  <button
                    type="button"
                    className="tgd-collection-clear"
                    onClick={() => handleSelectCollection(null)}
                  >
                    Show all {traditionManuscripts.length}
                  </button>
                )}
              </div>

              <div className="tgd-collection-chips" role="group" aria-label="Collection drill-down">
                <button
                  type="button"
                  className={`tgd-collection-chip ${!activeCollection ? 'is-active' : ''}`}
                  style={
                    !activeCollection
                      ? { borderColor: traditionColor, color: 'var(--ink-primary)' }
                      : undefined
                  }
                  aria-pressed={!activeCollection}
                  onClick={() => handleSelectCollection(null)}
                >
                  <span>All {getTraditionLabel(tradition)}</span>
                  <span className="tgd-collection-chip-count">{traditionManuscripts.length}</span>
                </button>

                {collections.map((col) => {
                  const isColActive = activeCollection?.id === col.id;
                  return (
                    <button
                      key={col.id}
                      type="button"
                      className={`tgd-collection-chip ${isColActive ? 'is-active' : ''}`}
                      style={
                        isColActive
                          ? { borderColor: traditionColor, color: 'var(--ink-primary)' }
                          : undefined
                      }
                      aria-pressed={isColActive}
                      onClick={() => handleSelectCollection(col.id)}
                      title={`${col.label} (${col.era})`}
                    >
                      <span>{col.shortLabel}</span>
                      <span className="tgd-collection-chip-count">{col.manuscriptIds.length}</span>
                    </button>
                  );
                })}
              </div>

              {activeCollection && (
                <div
                  className="tgd-collection-callout"
                  style={{ borderLeftColor: traditionColor }}
                >
                  <div className="tgd-collection-callout-meta">
                    <span className="eyebrow" style={{ color: traditionColor }}>
                      Collection Spotlight
                    </span>
                    <span className="font-mono tgd-collection-era">{activeCollection.era}</span>
                  </div>
                  <h3 className="tgd-collection-title">{activeCollection.label}</h3>
                  <p className="tgd-collection-summary">{activeCollection.summary}</p>
                  <div className="tgd-collection-why">
                    <strong>Why it matters:</strong> {activeCollection.whyItMatters}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Quick Archival Metadata */}
          <div className="tgd-meta-grid">
            <div className="tgd-meta-card">
              <div className="tgd-meta-label">Date Span</div>
              <div className="tgd-meta-value font-mono">
                {activeCollection ? activeCollection.era : guide.dateSpan}
              </div>
            </div>
            <div className="tgd-meta-card">
              <div className="tgd-meta-label">Physical Medium</div>
              <div className="tgd-meta-value">{guide.typicalMedium}</div>
            </div>
            <div className="tgd-meta-card">
              <div className="tgd-meta-label">Language</div>
              <div className="tgd-meta-value">{guide.languageSummary}</div>
            </div>
          </div>

          {/* Lay-Friendly Sections */}
          <section className="tgd-section">
            <h3 className="tgd-section-title">
              <ScrollText size={16} style={{ color: traditionColor }} aria-hidden="true" />
              <span>What They Are</span>
            </h3>
            <p className="tgd-prose">{guide.whatItIs}</p>
          </section>

          <section className="tgd-section">
            <h3 className="tgd-section-title">
              <Archive size={16} style={{ color: traditionColor }} aria-hidden="true" />
              <span>How They Were Preserved</span>
            </h3>
            <p className="tgd-prose">{guide.howPreserved}</p>
          </section>

          <section className="tgd-section">
            <h3 className="tgd-section-title">
              <BookOpen size={16} style={{ color: traditionColor }} aria-hidden="true" />
              <span>Why They Matter for Your Bible</span>
            </h3>
            <p className="tgd-prose">{guide.whyItMatters}</p>
          </section>

          {/* Archival Fun Fact */}
          <div className="tgd-funfact" style={{ borderLeftColor: traditionColor }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                marginBottom: 4,
                fontWeight: 600,
                color: 'var(--ink-primary)',
                fontSize: '0.8rem',
                letterSpacing: '0.04em',
                textTransform: 'uppercase',
              }}
            >
              <Sparkles size={13} style={{ color: traditionColor }} aria-hidden="true" />
              <span>Archival Note</span>
            </div>
            <div>{guide.funFact}</div>
          </div>

          {/* Surviving Example Manuscripts */}
          <section className="tgd-divider-section">
            <div className="tgd-section-header-row">
              <div>
                <h3 className="tgd-section-title" style={{ fontSize: '1.16rem' }}>
                  {activeCollection
                    ? `Manuscripts in ${activeCollection.label}`
                    : 'Surviving Example Manuscripts'}
                </h3>
                <p style={{ margin: '2px 0 0', fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                  Click any surviving scroll or codex below to inspect its photograph and archive record.
                </p>
              </div>
              <span className="tgd-count-badge">
                {displayedManuscripts.length}{' '}
                {displayedManuscripts.length === 1 ? 'manuscript' : 'manuscripts'}
              </span>
            </div>

            {displayedManuscripts.length > 0 ? (
              <div className="tgd-ms-grid">
                {displayedManuscripts.map((ms) => {
                  const showImg = Boolean(ms.imagePath) && !failedImages[ms.id];
                  return (
                    <button
                      key={ms.id}
                      type="button"
                      className="tgd-ms-card"
                      onClick={() => onSelectManuscript(ms.id)}
                    >
                      <div className="tgd-ms-thumb-wrap">
                        {showImg ? (
                          <img
                            src={assetUrl(ms.imagePath!)}
                            alt={`${ms.name} (${ms.siglum})`}
                            className="tgd-ms-thumb"
                            loading="lazy"
                            onError={() =>
                              setFailedImages((prev) => ({ ...prev, [ms.id]: true }))
                            }
                          />
                        ) : (
                          <div className="tgd-ms-placeholder">
                            <span className="siglum">{ms.siglum}</span>
                            <span style={{ fontSize: '0.72rem' }}>{ms.dateDisplay}</span>
                          </div>
                        )}
                      </div>
                      <div className="tgd-ms-card-body">
                        <div className="tgd-ms-siglum">{ms.siglum}</div>
                        <div className="tgd-ms-name">{ms.name}</div>
                        <div className="tgd-ms-meta">
                          {ms.dateDisplay} · {ms.discoveryLocation}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--ink-muted)' }}>
                No individual manuscripts cataloged under this selection yet.
              </p>
            )}
          </section>

          {/* Connected Bible Books */}
          <section className="tgd-divider-section">
            <div className="tgd-section-header-row">
              <div>
                <h3 className="tgd-section-title" style={{ fontSize: '1.16rem' }}>
                  {activeCollection
                    ? `Bible Books Preserved in ${activeCollection.label}`
                    : 'Bible Books Connected to This Tradition'}
                </h3>
                <p style={{ margin: '2px 0 0', fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                  Select any book to trace how these witnesses shape its verses in the ESV.
                </p>
              </div>
              <span className="tgd-count-badge">
                {connectedBooks.length} {connectedBooks.length === 1 ? 'book' : 'books'}
              </span>
            </div>

            {connectedBooks.length > 0 ? (
              <div className="tgd-books-wrap">
                {connectedBooks.map(({ book, badge }) => (
                  <button
                    key={book.id}
                    type="button"
                    className="tgd-book-pill"
                    onClick={() => onSelectBook(book.id)}
                  >
                    <span>{book.name}</span>
                    <span className="tgd-book-pill-meta">{badge}</span>
                  </button>
                ))}
              </div>
            ) : (
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--ink-muted)' }}>
                No direct book connections listed.
              </p>
            )}
          </section>
        </div>
      </aside>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(drawerContent, document.body) : drawerContent;
};
