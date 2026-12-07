import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { assetUrl } from '../utils/assetUrl';
import { Archive, BookOpen, ScrollText, Sparkles, X } from 'lucide-react';
import type { BookAnalysis, Manuscript, ManuscriptTradition } from '../types/bible';
import {
  TRADITION_GUIDES,
  TRADITION_META,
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
}) => {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const backdropRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setFailedImages({});
  }, [tradition]);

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

  const connectedBooks = useMemo<ConnectedBookEntry[]>(() => {
    if (!tradition) return [];
    const msIdsInTradition = new Set(traditionManuscripts.map((m) => m.id));
    const result: ConnectedBookEntry[] = [];

    const sortedBooks = [...books].sort((a, b) => a.order - b.order);
    for (const book of sortedBooks) {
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
  }, [books, tradition, traditionManuscripts]);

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
          {/* Quick Archival Metadata */}
          <div className="tgd-meta-grid">
            <div className="tgd-meta-card">
              <div className="tgd-meta-label">Date Span</div>
              <div className="tgd-meta-value font-mono">{guide.dateSpan}</div>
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
                  Surviving Example Manuscripts
                </h3>
                <p style={{ margin: '2px 0 0', fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                  Click any surviving scroll or codex below to inspect its photograph and archive record.
                </p>
              </div>
              <span className="tgd-count-badge">
                {traditionManuscripts.length}{' '}
                {traditionManuscripts.length === 1 ? 'manuscript' : 'manuscripts'}
              </span>
            </div>

            {traditionManuscripts.length > 0 ? (
              <div className="tgd-ms-grid">
                {traditionManuscripts.map((ms) => {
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
                No individual manuscripts cataloged under this tradition yet.
              </p>
            )}
          </section>

          {/* Connected Bible Books */}
          <section className="tgd-divider-section">
            <div className="tgd-section-header-row">
              <div>
                <h3 className="tgd-section-title" style={{ fontSize: '1.16rem' }}>
                  Bible Books Connected to This Tradition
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
