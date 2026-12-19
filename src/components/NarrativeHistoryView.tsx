import React from 'react';
import { useLanguage } from '../i18n';
import { ArrowRight, Compass } from 'lucide-react';
import { useLocalizedNarrativeIntro } from '../i18n/localizedData';
import { StoryManuscriptExamples } from './StoryManuscriptExamples';
import '../styles/webOrientation.css';

export interface NarrativeHistoryViewProps {
  onStartExploring: () => void;
  onStartTour?: () => void;
  onSelectBook?: (bookId: string) => void;
  initialExampleId?: string | null;
  onOpenLiveFolio?: (
    bookId: string,
    chapter: number,
    verse: number,
    manuscriptId: string,
    wordParam?: string,
  ) => void;
}

export function NarrativeHistoryView({
  onStartExploring,
  onStartTour,
  onSelectBook,
  initialExampleId = null,
  onOpenLiveFolio,
}: NarrativeHistoryViewProps): React.ReactElement {
  const { t } = useLanguage();
  const { header: NARRATIVE_ESSAY_HEADER, chapters: NARRATIVE_ESSAY_CHAPTERS } =
    useLocalizedNarrativeIntro();
  return (
    <article className="nh-essay-shell" aria-labelledby="nh-essay-title">
      <header className="nh-essay-header">
        <span className="nh-essay-eyebrow">{NARRATIVE_ESSAY_HEADER.eyebrow}</span>
        <h2 id="nh-essay-title" className="nh-essay-h1">
          {NARRATIVE_ESSAY_HEADER.title}
        </h2>
        <p className="nh-essay-subtitle">{NARRATIVE_ESSAY_HEADER.subtitle}</p>
      </header>

      <div className="nh-essay-body">
        {NARRATIVE_ESSAY_CHAPTERS.map((chapter, idx) => (
          <React.Fragment key={chapter.id}>
            <section
              className={`nh-essay-chapter${idx === 0 ? ' nh-essay-chapter--first' : ''}`}
              aria-labelledby={`nh-ch-${chapter.id}`}
            >
              <div className="nh-essay-chapter-meta">
                <span>{t('nh.chapter', { roman: chapter.roman })}</span>
                <span aria-hidden="true">·</span>
                <span className="nh-essay-chapter-era">{chapter.era}</span>
              </div>

              <h3 id={`nh-ch-${chapter.id}`} className="nh-essay-chapter-title">
                {chapter.title}
              </h3>

              <div className="nh-essay-chapter-prose">
                {chapter.paragraphs.map((paragraph, pIdx) => (
                  <p key={pIdx}>{paragraph}</p>
                ))}
              </div>
            </section>

            {idx < NARRATIVE_ESSAY_CHAPTERS.length - 1 && (
              <div className="nh-essay-divider" aria-hidden="true">
                ✦
              </div>
            )}
          </React.Fragment>
        ))}
      </div>

      {onOpenLiveFolio && (
        <>
          <div className="nh-essay-divider" aria-hidden="true">
            ✦
          </div>
          <StoryManuscriptExamples
            initialExampleId={initialExampleId}
            onOpenLiveFolio={onOpenLiveFolio}
          />
        </>
      )}

      <footer className="nh-essay-footer" aria-label={t('nh.nextSteps')}>
        <p className="nh-essay-footer-note">
          {t('nh.ready')}
        </p>

        <div className="nh-essay-actions">
          <button
            type="button"
            className="wo-nav-btn wo-nav-btn--primary"
            data-testid="story-explore-btn"
            onClick={onStartExploring}
          >
            <span>{t('nh.explore')}</span>
            <ArrowRight size={14} />
          </button>

          {onStartTour && (
            <button
              type="button"
              className="wo-nav-btn"
              data-testid="story-tour-btn"
              onClick={onStartTour}
            >
              <Compass size={14} />
              <span>{t('nh.tour')}</span>
            </button>
          )}

          {onSelectBook && (
            <button
              type="button"
              className="nh-essay-link-btn"
              onClick={() => onSelectBook('isaiah')}
            >
              {t('nh.readIsaiah')}
            </button>
          )}
        </div>
      </footer>
    </article>
  );
}

export default NarrativeHistoryView;
