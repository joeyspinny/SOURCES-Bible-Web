import React, { useEffect } from 'react';
import { useLanguage } from '../i18n';
import { createPortal } from 'react-dom';
import { ExternalLink, X } from 'lucide-react';
import type { SpixDatasetDescriptor } from '../types/spix';
import { SPIX_REPO_URL } from '../utils/spixStore';
import { ScripturePixelsWorkbench } from './ScripturePixelsWorkbench';

export interface ScripturePixelsDrawerProps {
  isOpen: boolean;
  datasets: SpixDatasetDescriptor[];
  activeDatasetId: string;
  initialChapter?: number | null;
  initialVerse?: number | null;
  onChangeDataset: (datasetId: string) => void;
  onClose: () => void;
  onOpenVerseInStudy: (
    bookId: string,
    chapter: number,
    verse: number,
    manuscriptId: string,
    wordParam?: string,
  ) => void;
  onOpenManuscriptRecord: (manuscriptId: string) => void;
}

export const ScripturePixelsDrawer: React.FC<ScripturePixelsDrawerProps> = ({
  isOpen,
  datasets,
  activeDatasetId,
  initialChapter = null,
  initialVerse = null,
  onChangeDataset,
  onClose,
  onOpenVerseInStudy,
  onOpenManuscriptRecord,
}) => {
  const { t } = useLanguage();
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="spix-drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t('spixd.aria')}
      data-testid="spix-folio-drawer"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="spix-drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="spix-drawer-header">
          <div>
            <div className="eyebrow">{t('spixd.eyebrow')}</div>
            <h2
              className="font-serif"
              style={{ margin: '2px 0 0', fontSize: '1.45rem', fontWeight: 600 }}
            >
              {t('spixd.title')}
            </h2>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <a
              href={SPIX_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="btn-archival"
              style={{ textDecoration: 'none', padding: '5px 10px', fontSize: '0.78rem' }}
            >
              <span>joeyspinny/scripture-pixels</span>
              <ExternalLink size={12} />
            </a>
            <button
              type="button"
              className="icon-btn"
              onClick={onClose}
              aria-label={t('spixd.close')}
              data-testid="spix-drawer-close-btn"
            >
              <X size={17} />
            </button>
          </div>
        </div>

        <div className="spix-drawer-body">
          <ScripturePixelsWorkbench
            mode="drawer"
            datasets={datasets}
            activeDatasetId={activeDatasetId}
            onChangeDataset={onChangeDataset}
            initialChapter={initialChapter}
            initialVerse={initialVerse}
            onOpenVerseInStudy={(bookId, ch, v, msId, wParam) => {
              onClose();
              onOpenVerseInStudy(bookId, ch, v, msId, wParam);
            }}
            onOpenManuscriptRecord={(msId) => {
              onClose();
              onOpenManuscriptRecord(msId);
            }}
          />
        </div>
      </div>
    </div>,
    document.body,
  );
};
