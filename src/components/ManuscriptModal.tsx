import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, Check, ExternalLink, Layers, Link2, MapPin, Maximize2, Minimize2, Share2, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { BookAnalysis, Manuscript } from '../types/bible';
import type { SpixDatasetDescriptor } from '../types/spix';
import { getTraditionColor, getTraditionLabel } from '../constants/traditions';
import { assetUrl } from '../utils/assetUrl';
import { buildDeepLinkUrl, copyTextToClipboard } from '../utils/deepLink';
import { SPIX_DATASETS, findSpixDatasetsForManuscript } from '../utils/spixStore';
import type { SourceShareCardPayload } from '../utils/shareCardGenerator';

export interface ManuscriptModalProps {
  manuscript: Manuscript | null;
  booksById: Record<string, BookAnalysis>;
  spixDatasets?: SpixDatasetDescriptor[];
  onOpenSpixDrawer?: (datasetId: string) => void;
  onClose: () => void;
  onSelectBook: (bookId: string) => void;
  onOpenShareCard?: (payload: SourceShareCardPayload) => void;
}

const COMPLETENESS_LABELS: Record<'complete' | 'substantial' | 'fragmentary', string> = {
  complete: 'Complete',
  substantial: 'Substantial',
  fragmentary: 'Fragmentary',
};

export const ManuscriptModal: React.FC<ManuscriptModalProps> = ({
  manuscript,
  booksById,
  spixDatasets,
  onOpenSpixDrawer,
  onClose,
  onSelectBook,
  onOpenShareCard,
}) => {
  const [isZoomed, setIsZoomed] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [copiedSourceLink, setCopiedSourceLink] = useState(false);

  useEffect(() => {
    setIsZoomed(false);
    setImgFailed(false);
    setCopiedSourceLink(false);
  }, [manuscript?.id]);

  useEffect(() => {
    if (!manuscript) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isZoomed) {
          setIsZoomed(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isZoomed, manuscript, onClose]);

  if (!manuscript) return null;

  const traditionColor = getTraditionColor(manuscript.tradition);
  const hasDisplayableImage = Boolean(manuscript.imagePath) && !imgFailed;
  const sourceDeepLink = buildDeepLinkUrl({ source: manuscript.id });

  const handleCopySourceLink = async () => {
    const ok = await copyTextToClipboard(sourceDeepLink);
    if (ok) {
      setCopiedSourceLink(true);
      window.setTimeout(() => setCopiedSourceLink(false), 2100);
    }
  };

  const handleShareSourceCard = () => {
    if (!onOpenShareCard) return;
    onOpenShareCard({
      kind: 'source',
      manuscriptId: manuscript.id,
      name: manuscript.name,
      siglum: manuscript.siglum,
      traditionLabel: getTraditionLabel(manuscript.tradition),
      traditionColor,
      dateDisplay: manuscript.dateDisplay,
      ageYears: Math.round(manuscript.ageYears2026),
      language: manuscript.language,
      repository: manuscript.repository,
      significance: manuscript.significance,
      imagePath: hasDisplayableImage ? (manuscript.imagePath ?? undefined) : undefined,
      imageCredit: manuscript.imageCredit,
      bookCount: manuscript.coverage.length,
      shareUrl: sourceDeepLink,
    });
  };

  const modalContent = (
    <div
      className="modal-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${manuscript.name} archival plate`}
    >
      <div
        className="modal-panel"
        style={{ width: isZoomed ? 'min(1140px, 100%)' : 'min(960px, 100%)', transition: 'width 200ms ease' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 16,
            paddingBottom: 16,
            borderBottom: '1px solid var(--rule-hairline)',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, flexWrap: 'wrap' }}>
              <span className="eyebrow" style={{ color: traditionColor }}>
                {getTraditionLabel(manuscript.tradition)}
              </span>
              <span className="siglum">{manuscript.siglum}</span>
              <span className="font-mono" style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                {manuscript.dateDisplay} · ~{manuscript.ageYears2026.toLocaleString()} yrs old
              </span>
            </div>
            <h2
              className="font-serif"
              style={{ margin: '6px 0 0', fontSize: 'clamp(1.65rem, 2.5vw, 2.15rem)', fontWeight: 600, lineHeight: 1.15 }}
            >
              {manuscript.name}
            </h2>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
            <button
              type="button"
              className="cbs-slim-btn"
              onClick={handleCopySourceLink}
              data-testid="source-copy-link-btn"
              title="Copy direct link to this manuscript"
            >
              {copiedSourceLink ? <Check size={13} /> : <Link2 size={13} />}
              <span>{copiedSourceLink ? 'Copied!' : 'Copy Link'}</span>
            </button>
            {onOpenShareCard && (
              <button
                type="button"
                className="cbs-slim-btn is-accent"
                onClick={handleShareSourceCard}
                data-testid="source-share-card-btn"
                title="Export a 16:9 slide or 4:5 social card for this manuscript"
              >
                <Share2 size={13} />
                <span>Share Card</span>
              </button>
            )}
            <button
              type="button"
              className="icon-btn"
              onClick={onClose}
              aria-label="Close manuscript viewer"
            >
              <X size={17} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div
          style={{
            marginTop: 22,
            display: 'grid',
            gridTemplateColumns: isZoomed ? '1fr' : 'repeat(auto-fit, minmax(290px, 1fr))',
            gap: 24,
            alignItems: 'start',
          }}
        >
          {/* Archival Plate Frame */}
          <div>
            <div
              style={{
                padding: 10,
                background: 'var(--bg-linen)',
                border: '1px solid var(--rule-hairline)',
                borderRadius: 'var(--radius-md)',
              }}
            >
              {hasDisplayableImage ? (
                <div
                  style={{
                    position: 'relative',
                    overflow: isZoomed ? 'auto' : 'hidden',
                    maxHeight: isZoomed ? '64vh' : 420,
                    borderRadius: 'var(--radius-sm)',
                    background: '#1E1B18',
                    cursor: isZoomed ? 'zoom-out' : 'zoom-in',
                  }}
                  onClick={() => setIsZoomed((prev) => !prev)}
                  title={isZoomed ? 'Click to return to fit view' : 'Click to magnify plate'}
                >
                  <img
                    src={assetUrl(manuscript.imagePath!)}
                    alt={`${manuscript.name} (${manuscript.siglum})`}
                    onError={() => setImgFailed(true)}
                    style={{
                      display: 'block',
                      width: isZoomed ? '185%' : '100%',
                      maxWidth: 'none',
                      height: isZoomed ? 'auto' : '100%',
                      maxHeight: isZoomed ? 'none' : 420,
                      objectFit: isZoomed ? 'initial' : 'contain',
                      margin: '0 auto',
                      transition: 'width 200ms ease',
                    }}
                  />
                </div>
              ) : (
                <div
                  className="manuscript-thumb-placeholder"
                  style={{
                    minHeight: 280,
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--rule-hairline)',
                    gap: 8,
                  }}
                >
                  <span className="eyebrow" style={{ color: traditionColor }}>
                    {getTraditionLabel(manuscript.tradition)}
                  </span>
                  <span
                    className="font-mono"
                    style={{ fontSize: '1.55rem', fontWeight: 500, color: 'var(--ink-primary)' }}
                  >
                    {manuscript.siglum}
                  </span>
                  <div style={{ fontSize: '0.86rem', maxWidth: 260 }}>
                    {manuscript.script} · {manuscript.dateDisplay}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', maxWidth: 280 }}>
                    Local archival plate unavailable; consult the official repository below.
                  </div>
                </div>
              )}
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 10,
                marginTop: 9,
                flexWrap: 'wrap',
              }}
            >
              <span style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                Credit: {manuscript.imageCredit}
              </span>
              {hasDisplayableImage && (
                <button
                  type="button"
                  className="btn-archival"
                  style={{ padding: '4px 10px', fontSize: '0.78rem' }}
                  onClick={() => setIsZoomed((prev) => !prev)}
                >
                  {isZoomed ? (
                    <>
                      <ZoomOut size={13} /> <Minimize2 size={12} />
                      <span>Fit Plate</span>
                    </>
                  ) : (
                    <>
                      <ZoomIn size={13} /> <Maximize2 size={12} />
                      <span>Magnify Script</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Archival Catalogue Record */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <p style={{ margin: 0, fontSize: '0.96rem', lineHeight: 1.6 }}>
              {manuscript.summary}
            </p>

            <div
              style={{
                padding: '12px 14px',
                borderLeft: `3px solid ${traditionColor}`,
                background: 'var(--bg-parchment)',
                borderRadius: '0 var(--radius-sm) var(--radius-sm) 0',
                fontSize: '0.88rem',
              }}
            >
              <strong>Textual Significance:</strong> {manuscript.significance}
            </div>

            <dl
              style={{
                margin: 0,
                padding: '14px 16px',
                background: 'var(--bg-parchment)',
                border: '1px solid var(--rule-hairline)',
                borderRadius: 'var(--radius-md)',
                display: 'grid',
                gridTemplateColumns: '110px 1fr',
                gap: '7px 12px',
                fontSize: '0.84rem',
              }}
            >
              <dt style={{ color: 'var(--ink-secondary)', fontWeight: 500 }}>Language</dt>
              <dd style={{ margin: 0 }}>{manuscript.language}</dd>

              <dt style={{ color: 'var(--ink-secondary)', fontWeight: 500 }}>Script</dt>
              <dd style={{ margin: 0 }}>{manuscript.script}</dd>

              <dt style={{ color: 'var(--ink-secondary)', fontWeight: 500 }}>Date Range</dt>
              <dd style={{ margin: 0 }} className="font-mono">
                {manuscript.dateDisplay} (mid: {manuscript.dateMidYear < 0 ? `${Math.abs(manuscript.dateMidYear)} BCE` : `${manuscript.dateMidYear} CE`})
              </dd>

              <dt style={{ color: 'var(--ink-secondary)', fontWeight: 500 }}>Discovery</dt>
              <dd style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <MapPin size={13} style={{ color: 'var(--ink-muted)', flexShrink: 0 }} />
                <span>{manuscript.discoveryLocation}</span>
              </dd>

              <dt style={{ color: 'var(--ink-secondary)', fontWeight: 500 }}>Repository</dt>
              <dd style={{ margin: 0 }}>{manuscript.repository}</dd>
            </dl>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              {manuscript.sourceUrl && (
                <a
                  href={manuscript.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-archival btn-archival-primary"
                  style={{ textDecoration: 'none' }}
                >
                  <span>Inspect Official Digital Archive</span>
                  <ExternalLink size={14} />
                </a>
              )}
              {onOpenSpixDrawer &&
                (() => {
                  const matchingSpix = findSpixDatasetsForManuscript(
                    manuscript.id,
                    spixDatasets && spixDatasets.length > 0 ? spixDatasets : SPIX_DATASETS,
                  );
                  if (!matchingSpix.length) return null;
                  return (
                    <button
                      type="button"
                      className="btn-archival"
                      data-testid="modal-open-spix-btn"
                      onClick={() => {
                        onClose();
                        onOpenSpixDrawer(matchingSpix[0].id);
                      }}
                    >
                      <Layers size={14} />
                      <span>Word Ink Polygons ({matchingSpix.map((d) => d.bookName).join(', ')})</span>
                    </button>
                  );
                })()}
            </div>
          </div>
        </div>

        {/* Biblical Coverage Pills */}
        <div
          style={{
            marginTop: 24,
            paddingTop: 18,
            borderTop: '1px solid var(--rule-hairline)',
          }}
        >
          <div className="eyebrow" style={{ marginBottom: 10 }}>
            Biblical Coverage ({manuscript.coverage.length}{' '}
            {manuscript.coverage.length === 1 ? 'book' : 'books'}) — Click to jump to book analysis
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))',
              gap: 8,
            }}
          >
            {manuscript.coverage.map((cov) => {
              const book = booksById[cov.bookId];
              return (
                <button
                  key={`${cov.bookId}-${cov.verseRanges.join(',')}`}
                  type="button"
                  onClick={() => {
                    if (book) {
                      onSelectBook(book.id);
                      onClose();
                    }
                  }}
                  style={{
                    textAlign: 'left',
                    padding: '9px 11px',
                    background: 'var(--bg-parchment)',
                    border: '1px solid var(--rule-hairline)',
                    borderRadius: 'var(--radius-sm)',
                    cursor: book ? 'pointer' : 'default',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 3,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 600, fontSize: '0.86rem' }}>
                      <BookOpen size={13} style={{ color: traditionColor }} />
                      {book ? book.name : cov.bookId}
                    </span>
                    <span className="eyebrow" style={{ fontSize: '0.62rem' }}>
                      {COMPLETENESS_LABELS[cov.completeness]}
                    </span>
                  </div>
                  <div className="font-mono" style={{ fontSize: '0.75rem', color: 'var(--ink-secondary)' }}>
                    {cov.verseRanges.join(', ')}
                  </div>
                  {cov.sampleVerses.length > 0 && (
                    <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                      Notable: {cov.sampleVerses.slice(0, 2).join(', ')}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};
