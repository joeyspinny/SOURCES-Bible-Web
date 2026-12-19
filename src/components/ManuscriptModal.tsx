import React, { useEffect, useState } from 'react';
import { useLanguage } from '../i18n';
import { createPortal } from 'react-dom';
import { ArrowRight, BookOpen, Check, ExternalLink, Layers, Link2, MapPin, Maximize2, Minimize2, Share2, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { BookAnalysis, Manuscript } from '../types/bible';
import type { SpixDatasetDescriptor } from '../types/spix';
import { getTraditionColor } from '../constants/traditions';
import { localizeTradition } from '../i18n/bibleBooks';
import { assetUrl } from '../utils/assetUrl';
import { buildDeepLinkUrl, copyTextToClipboard } from '../utils/deepLink';
import { SPIX_DATASETS, findSpixDatasetsForManuscript } from '../utils/spixStore';
import type { SourceShareCardPayload } from '../utils/shareCardGenerator';
import {
  getLastReadCodexFolio,
  type SupportedCodexId,
} from '../hooks/useCodexFolioData';

const CODEX_READER_META: Record<SupportedCodexId, { subtitle: string }> = {
  'codex-vaticanus': {
    subtitle: '284 NT folios · Matt–Heb 9:14',
  },
  'leningrad-codex': {
    subtitle: '920 OT folios · Gen–Neh',
  },
  'codex-sinaiticus': {
    subtitle: '266 NT folios · Complete NT (Matt–Rev)',
  },
};

function isSupportedCodexId(id: string): id is SupportedCodexId {
  return (
    id === 'codex-vaticanus' ||
    id === 'leningrad-codex' ||
    id === 'codex-sinaiticus'
  );
}

export interface ManuscriptModalProps {
  manuscript: Manuscript | null;
  booksById: Record<string, BookAnalysis>;
  spixDatasets?: SpixDatasetDescriptor[];
  onOpenSpixDrawer?: (datasetId: string) => void;
  onClose: () => void;
  onSelectBook: (bookId: string) => void;
  onOpenShareCard?: (payload: SourceShareCardPayload) => void;
  onOpenCodexReader?: (
    codexId: SupportedCodexId,
    initialFolio?: string | null,
    originLabel?: string,
  ) => void;
  codexReaderOpen?: boolean;
}

export const ManuscriptModal: React.FC<ManuscriptModalProps> = ({
  manuscript,
  booksById,
  spixDatasets,
  onOpenSpixDrawer,
  onClose,
  onSelectBook,
  onOpenShareCard,
  onOpenCodexReader,
  codexReaderOpen = false,
}) => {
  const [isZoomed, setIsZoomed] = useState(false);
  const { t, lang } = useLanguage();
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
        if (
          codexReaderOpen ||
          e.defaultPrevented ||
          document.querySelector('.codex-reader-overlay')
        ) {
          return;
        }
        if (isZoomed) {
          setIsZoomed(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [codexReaderOpen, isZoomed, manuscript, onClose]);

  if (!manuscript) return null;

  const traditionColor = getTraditionColor(manuscript.tradition);
  const hasDisplayableImage = Boolean(manuscript.imagePath) && !imgFailed;
  const sourceDeepLink = buildDeepLinkUrl({ source: manuscript.id });
  const codexOriginLabel =
    (manuscript as Manuscript & { shortName?: string }).shortName || manuscript.name;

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
      traditionLabel: localizeTradition(manuscript.tradition, lang),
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
      aria-label={t('msm.plateAria', { name: manuscript.name })}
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
                {localizeTradition(manuscript.tradition, lang)}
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
              title={t('msm.copyTitle')}
            >
              {copiedSourceLink ? <Check size={13} /> : <Link2 size={13} />}
              <span>{copiedSourceLink ? t('msm.copied') : t('msm.copyLink')}</span>
            </button>
            {onOpenShareCard && (
              <button
                type="button"
                className="cbs-slim-btn is-accent"
                onClick={handleShareSourceCard}
                data-testid="source-share-card-btn"
                title={t('msm.shareTitle')}
              >
                <Share2 size={13} />
                <span>{t('msm.shareCard')}</span>
              </button>
            )}
            <button
              type="button"
              className="icon-btn"
              onClick={onClose}
              aria-label={t('msm.closeAria')}
            >
              <X size={17} />
            </button>
          </div>
        </div>

        {/* Primary Source-First Codex Reader CTA Bar (Journey B) */}
        {isSupportedCodexId(manuscript.id) &&
          onOpenCodexReader &&
          (() => {
            const codexId = manuscript.id;
            const codexMeta = CODEX_READER_META[codexId];
            const savedFolio = getLastReadCodexFolio(codexId);
            return (
              <div className="codex-modal-cta-bar" data-testid="source-codex-cta-bar">
                <button
                  type="button"
                  className="codex-modal-open-btn"
                  data-testid="source-open-codex-btn"
                  onClick={() => onOpenCodexReader(codexId, null, codexOriginLabel)}
                >
                  <span className="codex-modal-open-icon" aria-hidden="true">
                    <BookOpen size={17} />
                  </span>
                  <span className="codex-modal-open-copy">
                    <span className="codex-modal-open-title">Open &amp; Read Codex</span>
                    <span className="codex-modal-open-sub">{codexMeta.subtitle}</span>
                  </span>
                  <ArrowRight size={16} className="codex-modal-open-arrow" aria-hidden="true" />
                </button>

                {savedFolio && (
                  <button
                    type="button"
                    className="codex-modal-resume-btn"
                    data-testid="source-resume-codex-btn"
                    onClick={() => onOpenCodexReader(codexId, savedFolio, codexOriginLabel)}
                    aria-label={`Resume reading at ${savedFolio}`}
                  >
                    <span>Resume {savedFolio}</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </button>
                )}
              </div>
            );
          })()}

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
                  title={isZoomed ? t('msm.fitHint') : t('msm.zoomHint')}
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
                    {localizeTradition(manuscript.tradition, lang)}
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
                    {t('msm.plateUnavail')}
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
                {t('msm.credit', { credit: manuscript.imageCredit })}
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
                      <span>{t('msm.fitPlate')}</span>
                    </>
                  ) : (
                    <>
                      <ZoomIn size={13} /> <Maximize2 size={12} />
                      <span>{t('msm.magnify')}</span>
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
              <strong>{t('msm.significance')}</strong> {manuscript.significance}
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
              <dt style={{ color: 'var(--ink-secondary)', fontWeight: 500 }}>{t('msm.language')}</dt>
              <dd style={{ margin: 0 }}>{manuscript.language}</dd>

              <dt style={{ color: 'var(--ink-secondary)', fontWeight: 500 }}>{t('msm.script')}</dt>
              <dd style={{ margin: 0 }}>{manuscript.script}</dd>

              <dt style={{ color: 'var(--ink-secondary)', fontWeight: 500 }}>{t('msm.dateRange')}</dt>
              <dd style={{ margin: 0 }} className="font-mono">
                {manuscript.dateDisplay} (med.: {manuscript.dateMidYear < 0 ? t('msm.bce', { y: Math.abs(manuscript.dateMidYear) }) : t('msm.ce', { y: manuscript.dateMidYear })})
              </dd>

              <dt style={{ color: 'var(--ink-secondary)', fontWeight: 500 }}>{t('msm.discovery')}</dt>
              <dd style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <MapPin size={13} style={{ color: 'var(--ink-muted)', flexShrink: 0 }} />
                <span>{manuscript.discoveryLocation}</span>
              </dd>

              <dt style={{ color: 'var(--ink-secondary)', fontWeight: 500 }}>{t('msm.repository')}</dt>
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
                  <span>{t('msm.inspectArchive')}</span>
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
                      <span>{t('msm.wordPolygons', { books: matchingSpix.map((d) => d.bookName).join(', ') })}</span>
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
            {t('msm.coverage', { count: manuscript.coverage.length, unit: manuscript.coverage.length === 1 ? t('msm.bookOne') : t('msm.bookMany') })}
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
                      {t(`msm.comp.${cov.completeness}`)}
                    </span>
                  </div>
                  <div className="font-mono" style={{ fontSize: '0.75rem', color: 'var(--ink-secondary)' }}>
                    {cov.verseRanges.join(', ')}
                  </div>
                  {cov.sampleVerses.length > 0 && (
                    <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                      {t('msm.notable', { verses: cov.sampleVerses.slice(0, 2).join(', ') })}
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
