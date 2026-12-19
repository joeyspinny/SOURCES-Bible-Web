import React from 'react';
import { useLanguage } from '../i18n';
import { ExternalLink } from 'lucide-react';
import { assetUrl } from '../utils/assetUrl';
import { TRADITION_META, getTraditionColor } from '../constants/traditions';
import { localizeTradition } from '../i18n/bibleBooks';
import type { VerseScrollWitness } from '../types/bible';

export type PreservationBadgeKind = 'intact' | 'fragmentary' | 'lacuna' | 'variant';

export const PRESERVATION_BADGE_TEXT: Record<PreservationBadgeKind, string> = {
  intact: 'Intact',
  fragmentary: 'Fragmentary',
  lacuna: 'Lacuna / Missing',
  variant: 'Notable Variant',
};

export interface DisplayWitness {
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
  verseSpecificNote: string | null;
  genericSummary: string | null;
  notes: string;
}

export interface Stage1WitnessCardProps {
  witness: DisplayWitness;
  canOpen: boolean;
  showThumb: boolean;
  isExpanded: boolean;
  detailsId: string;
  onImageError: () => void;
  onToggleDetails: () => void;
  onInspect: () => void;
}

export const Stage1WitnessCard: React.FC<Stage1WitnessCardProps> = ({
  witness,
  canOpen,
  showThumb,
  isExpanded,
  detailsId,
  onImageError,
  onToggleDetails,
  onInspect,
}) => {
  const traditionColor = getTraditionColor(witness.tradition);
  const { t, lang } = useLanguage();
  const traditionShort =
    lang === 'es'
      ? localizeTradition(witness.tradition, 'es')
      : (TRADITION_META[witness.tradition]?.shortLabel ?? witness.tradition);
  const hasDetails = Boolean(
    witness.originalLanguage || witness.script || witness.genericSummary
  );

  return (
    <article
      className="vpv-scroll-card"
      style={{ borderTop: `3px solid ${traditionColor}` }}
      data-manuscript-id={witness.manuscriptId ?? undefined}
    >
      <div className="vpv-scroll-top">
        {showThumb && witness.imagePath && (
          <img
            src={assetUrl(witness.imagePath)}
            alt={witness.label}
            className="vpv-scroll-thumb"
            onError={onImageError}
          />
        )}
        <div className="vpv-scroll-title-block">
          <div className="vpv-scroll-head-row">
            <span className="vpv-scroll-name">{witness.label}</span>
            <span className="siglum vpv-scroll-siglum">{witness.siglum}</span>
          </div>
          <div className="vpv-scroll-meta">
            <span className="font-mono">{witness.dateDisplay}</span> ·{' '}
            <span style={{ color: traditionColor, fontWeight: 600 }}>
              {traditionShort}
            </span>
          </div>
        </div>
      </div>

      <div className="vpv-status-row">
        <span className={`vpv-status-badge is-${witness.badgeKind}`}>
          {witness.badgeLabel === PRESERVATION_BADGE_TEXT[witness.badgeKind]
            ? t(`s1w.badge.${witness.badgeKind}`)
            : witness.badgeLabel}
        </span>
        {witness.alignmentNote && (
          <span className="vpv-coverage-text">{witness.alignmentNote}</span>
        )}
      </div>

      {witness.readingOriginal && (
        <div className="vpv-original-reading" dir="auto">
          {witness.readingOriginal}
        </div>
      )}

      {witness.readingEnglish && (
        <div className="vpv-reading-gloss">“{witness.readingEnglish}”</div>
      )}

      {witness.verseSpecificNote && (
        <div className="vpv-verse-note">{witness.verseSpecificNote}</div>
      )}

      {isExpanded && hasDetails && (
        <div id={detailsId} className="vpv-scroll-details">
          <div className="vpv-scroll-details-meta">
            <span>{t('s1w.yrs', { n: Math.round(witness.ageYears2026).toLocaleString() })}</span>
            {witness.originalLanguage && (
              <>
                {' · '}
                <span>{witness.originalLanguage}</span>
              </>
            )}
            {witness.script && (
              <>
                {' · '}
                <span>{witness.script}</span>
              </>
            )}
          </div>
          {witness.genericSummary && (
            <p className="vpv-scroll-details-summary">{witness.genericSummary}</p>
          )}
        </div>
      )}

      {(hasDetails || canOpen) && (
        <div className="vpv-scroll-footer">
          {hasDetails ? (
            <button
              type="button"
              className="vpv-details-toggle"
              aria-expanded={isExpanded}
              aria-controls={detailsId}
              onClick={(e) => {
                e.stopPropagation();
                onToggleDetails();
              }}
            >
              {isExpanded ? t('s1w.hide') : t('s1w.details')}
            </button>
          ) : (
            <span />
          )}

          {canOpen && (
            <button
              type="button"
              className="vpv-inspect-btn"
              onClick={onInspect}
              aria-label={t('s1w.inspectAria', { label: witness.label, siglum: witness.siglum })}
            >
              <span>{t('s1w.inspect')}</span>
              <ExternalLink size={11} aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </article>
  );
};
