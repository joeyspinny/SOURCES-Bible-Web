import React from 'react';
import { ArrowRight, Compass, HelpCircle } from 'lucide-react';
import {
  NARRATIVE_ESSAY_CHAPTERS,
  NARRATIVE_ESSAY_HEADER,
} from '../data/narrativeIntro';
import '../styles/webOrientation.css';

export interface NarrativeHistoryViewProps {
  onStartExploring: () => void;
  onOpenHowTo?: () => void;
  onSelectBook?: (bookId: string) => void;
  onOpenVariantTrails?: () => void;
}

export function NarrativeHistoryView({
  onStartExploring,
  onOpenHowTo,
  onSelectBook,
  onOpenVariantTrails,
}: NarrativeHistoryViewProps): React.ReactElement {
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
                <span>Chapter {chapter.roman}</span>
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

      <footer className="nh-essay-footer" aria-label="Next steps">
        <p className="nh-essay-footer-note">
          Ready to trace these manuscripts inside the Bible itself?
        </p>

        <div className="nh-essay-actions">
          <button
            type="button"
            className="wo-nav-btn wo-nav-btn--primary"
            data-testid="story-explore-btn"
            onClick={onStartExploring}
          >
            <span>Explore the Bible</span>
            <ArrowRight size={14} />
          </button>

          {onOpenVariantTrails && (
            <button
              type="button"
              className="wo-nav-btn"
              data-testid="story-variant-trails-btn"
              onClick={onOpenVariantTrails}
            >
              <Compass size={14} />
              <span>Manuscript Detective Trails</span>
            </button>
          )}

          {onOpenHowTo && (
            <button
              type="button"
              className="wo-nav-btn"
              data-testid="story-howto-btn"
              onClick={onOpenHowTo}
            >
              <HelpCircle size={14} />
              <span>How to Use</span>
            </button>
          )}

          {onSelectBook && (
            <button
              type="button"
              className="nh-essay-link-btn"
              onClick={() => onSelectBook('isaiah')}
            >
              Read Isaiah
            </button>
          )}
        </div>
      </footer>
    </article>
  );
}

export default NarrativeHistoryView;
