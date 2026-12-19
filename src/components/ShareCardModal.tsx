import React, { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../i18n';
import { createPortal } from 'react-dom';
import { Check, Copy, Download, Image as ImageIcon, Link2, Presentation, Smartphone, X } from 'lucide-react';
import {
  renderShareCardToCanvas,
  type ShareCardFormat,
  type ShareCardPayload,
} from '../utils/shareCardGenerator';
import { copyTextToClipboard } from '../utils/deepLink';
import { localizeBookName } from '../i18n/bibleBooks';

export interface ShareCardModalProps {
  payload: ShareCardPayload | null;
  onClose: () => void;
}

export const ShareCardModal: React.FC<ShareCardModalProps> = ({ payload, onClose }) => {
  const { t, lang } = useLanguage();
  const [format, setFormat] = useState<ShareCardFormat>('slide');
  const [rendering, setRendering] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedImg, setCopiedImg] = useState(false);
  const [copyImgNote, setCopyImgNote] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!payload) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [payload, onClose]);

  useEffect(() => {
    if (!payload || !canvasRef.current) return;
    let cancelled = false;
    setRendering(true);
    setCopyImgNote(null);
    renderShareCardToCanvas(canvasRef.current, payload, format)
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setRendering(false);
      });
    return () => {
      cancelled = true;
    };
  }, [payload, format]);

  if (!payload) return null;

  const filenameBase =
    payload.kind === 'verse'
      ? `SOURCES-Bible-${payload.bookId}-${payload.chapter}-${payload.verse}-${format}`
      : `SOURCES-Bible-${payload.manuscriptId}-${format}`;

  const handleCopyLink = async () => {
    const ok = await copyTextToClipboard(payload.shareUrl);
    if (ok) {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    }
  };

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `${filenameBase}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const handleCopyImage = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
      setCopyImgNote(t('share.errNoClipboard'));
      return;
    }
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png')
      );
      if (!blob) throw new Error('Image export failed');
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setCopiedImg(true);
      setCopyImgNote(null);
      window.setTimeout(() => setCopiedImg(false), 2400);
    } catch {
      setCopyImgNote(t('share.errBlocked'));
    }
  };

  const modalTitle =
    payload.kind === 'verse'
      ? t('share.titleVerse', {
          bookName: localizeBookName(payload.bookId || payload.bookName, lang),
          chapter: payload.chapter,
          verse: payload.verse,
        })
      : t('share.titleMs', { name: payload.name });

  const content = (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={modalTitle}
      data-testid="share-card-modal"
      onClick={onClose}
    >
      <div
        className="modal-panel share-card-modal-panel"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="share-card-header">
          <div>
            <div className="eyebrow">{t('share.eyebrow')}</div>
            <h3 className="font-serif" style={{ margin: '3px 0 0', fontSize: '1.45rem', fontWeight: 600 }}>
              {modalTitle}
            </h3>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label={t('share.close')}
          >
            <X size={17} />
          </button>
        </div>

        {/* Direct Deep-Link Row */}
        <div className="share-link-bar">
          <Link2 size={15} className="share-link-icon" aria-hidden="true" />
          <input
            type="text"
            readOnly
            value={payload.shareUrl}
            className="share-link-input"
            aria-label={t('share.linkAria')}
            onFocus={(e) => e.currentTarget.select()}
          />
          <button
            type="button"
            className="btn-archival is-primary"
            onClick={handleCopyLink}
            data-testid="share-copy-link-btn"
          >
            {copiedLink ? <Check size={14} /> : <Copy size={14} />}
            <span>{copiedLink ? t('share.copiedLink') : t('share.copyLink')}</span>
          </button>
        </div>

        {/* Format Toggle + Action Row */}
        <div className="share-format-row">
          <div className="share-format-tabs" role="tablist" aria-label={t('share.aspectAria')}>
            <button
              type="button"
              role="tab"
              aria-selected={format === 'slide'}
              className={`share-format-btn ${format === 'slide' ? 'is-active' : ''}`}
              onClick={() => setFormat('slide')}
              data-testid="share-format-slide"
            >
              <Presentation size={14} />
              <span>{t('share.slide169')}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={format === 'social'}
              className={`share-format-btn ${format === 'social' ? 'is-active' : ''}`}
              onClick={() => setFormat('social')}
              data-testid="share-format-social"
            >
              <Smartphone size={14} />
              <span>{t('share.social45')}</span>
            </button>
          </div>

          <div className="share-export-actions">
            <button
              type="button"
              className="btn-archival"
              onClick={handleCopyImage}
              disabled={rendering}
              data-testid="share-copy-image-btn"
            >
              {copiedImg ? <Check size={14} /> : <ImageIcon size={14} />}
              <span>{copiedImg ? t('share.imageCopied') : t('share.copyImage')}</span>
            </button>
            <button
              type="button"
              className="btn-archival is-primary"
              onClick={handleDownloadPng}
              disabled={rendering}
              data-testid="share-download-png-btn"
            >
              <Download size={14} />
              <span>{t('share.downloadPng')}</span>
            </button>
          </div>
        </div>

        {copyImgNote && <p className="share-note-line">{copyImgNote}</p>}

        {/* Live High-DPI Canvas Preview */}
        <div className={`share-canvas-stage is-${format}`}>
          <canvas
            ref={canvasRef}
            className="share-preview-canvas"
            aria-label={t('share.previewAria', { title: modalTitle, format })}
          />
          {rendering && <div className="share-rendering-pill">{t('share.rendering')}</div>}
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
};
