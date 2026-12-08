import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Eye,
  EyeOff,
  ScrollText,
  Sparkles,
} from 'lucide-react';
import {
  STORY_MANUSCRIPT_EXAMPLES,
  type StoryWitnessPlate,
} from '../data/storyManuscriptExamples';
import { assetUrl } from '../utils/assetUrl';

export interface StoryManuscriptExamplesProps {
  initialExampleId?: string | null;
  onOpenLiveFolio: (
    bookId: string,
    chapter: number,
    verse: number,
    manuscriptId: string,
    wordParam?: string,
  ) => void;
}

function computePlateCrop(witness: StoryWitnessPlate): {
  cropX: number;
  cropY: number;
  cropW: number;
  cropH: number;
  aspectRatio: number;
} {
  const vb = witness.verseBoxPct;
  const padX = Math.max(vb.w * 0.28, 7);
  const padY = Math.max(vb.h * 0.65, 5);
  const cropX = Math.max(0, vb.x - padX);
  const cropY = Math.max(0, vb.y - padY);
  const right = Math.min(100, vb.x + vb.w + padX);
  const bottom = Math.min(100, vb.y + vb.h + padY);
  const cropW = Math.max(18, right - cropX);
  const cropH = Math.max(12, bottom - cropY);
  const imgAspect = witness.imageWidth / Math.max(1, witness.imageHeight);
  const rawAspect = (cropW / cropH) * imgAspect;
  const aspectRatio = Math.max(1.15, Math.min(2.6, rawAspect));
  return { cropX, cropY, cropW, cropH, aspectRatio };
}

export const StoryManuscriptExamples: React.FC<StoryManuscriptExamplesProps> = ({
  initialExampleId = null,
  onOpenLiveFolio,
}) => {
  const initialIdx = useMemo(() => {
    if (!initialExampleId) return 0;
    const found = STORY_MANUSCRIPT_EXAMPLES.findIndex(
      (ex) => ex.id === initialExampleId.toLowerCase() || ex.bookId === initialExampleId.toLowerCase(),
    );
    return found >= 0 ? found : 0;
  }, [initialExampleId]);

  const [activeIdx, setActiveIdx] = useState<number>(initialIdx);
  const [quietReading, setQuietReading] = useState<boolean>(false);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (initialExampleId) {
      setActiveIdx(initialIdx);
    }
  }, [initialExampleId, initialIdx]);

  const example = STORY_MANUSCRIPT_EXAMPLES[activeIdx] ?? STORY_MANUSCRIPT_EXAMPLES[0];
  const isRevealed = !quietReading || Boolean(revealedIds[example.id]);
  const primaryWitness = example.witnesses[0];

  const handleToggleReveal = () => {
    setRevealedIds((prev) => ({
      ...prev,
      [example.id]: !prev[example.id],
    }));
  };

  return (
    <section
      id="story-manuscript-examples"
      className="sme-section"
      aria-labelledby="sme-heading"
      data-testid="story-manuscript-examples"
    >
      <div className="sme-header">
        <div>
          <span className="nh-essay-eyebrow">Real Archival Plates · Six Primary Witnesses</span>
          <h3 id="sme-heading" className="sme-title">
            Inspect the Physical Manuscripts Yourself
          </h3>
          <p className="sme-intro">
            Step through six pivotal passages on high-resolution photographs of the surviving scrolls,
            papyri, and uncial codices — then open any plate directly in the live verse reader.
          </p>
        </div>

        <button
          type="button"
          className={`sme-quiet-toggle ${quietReading ? 'is-active' : ''}`}
          onClick={() => setQuietReading((prev) => !prev)}
          data-testid="sme-quiet-toggle"
          title="Toggle Quiet Reading mode (hide highlight boxes and commentary until tapped)"
        >
          {quietReading ? <EyeOff size={13} /> : <Eye size={13} />}
          <span>{quietReading ? 'Quiet Reading: On' : 'Quiet Reading: Off'}</span>
        </button>
      </div>

      <div className="sme-tabs-bar" role="tablist" aria-label="Manuscript Examples">
        {STORY_MANUSCRIPT_EXAMPLES.map((item, idx) => {
          const active = idx === activeIdx;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`sme-tab-btn ${active ? 'is-active' : ''}`}
              onClick={() => setActiveIdx(idx)}
              data-testid={`sme-tab-${item.id}`}
            >
              <span className="sme-tab-num">{idx + 1}.</span>
              <span>{item.reference}</span>
            </button>
          );
        })}
      </div>

      <div className="sme-exhibit-card" data-testid={`sme-card-${example.id}`}>
        <div className="sme-exhibit-head">
          <div>
            <div className="sme-exhibit-eyebrow">{example.eyebrow}</div>
            <h4 className="sme-exhibit-title">
              {example.reference} — {example.title}
            </h4>
            <p className="sme-exhibit-question">{example.question}</p>
          </div>
          <div className="sme-exhibit-step-counter font-mono">
            Plate {activeIdx + 1} of {STORY_MANUSCRIPT_EXAMPLES.length}
          </div>
        </div>

        <div
          className={`sme-plates-grid ${
            example.witnesses.length === 1 ? 'is-single' : 'is-dual'
          }`}
        >
          {example.witnesses.map((witness) => {
            const crop = computePlateCrop(witness);
            const targetChapter = witness.openChapter ?? example.chapter;
            const targetVerse = witness.openVerse ?? example.verse;
            return (
              <figure key={`${example.id}-${witness.manuscriptId}`} className="sme-plate">
                <div
                  className="sme-plate-viewport"
                  style={{ aspectRatio: `${crop.aspectRatio}` }}
                >
                  <div
                    className="sme-plate-stage"
                    style={{
                      width: `${(100 / crop.cropW) * 100}%`,
                      height: `${(100 / crop.cropH) * 100}%`,
                      left: `${-(crop.cropX / crop.cropW) * 100}%`,
                      top: `${-(crop.cropY / crop.cropH) * 100}%`,
                    }}
                  >
                    <img
                      src={assetUrl(witness.imagePath)}
                      alt={`${witness.label} — ${example.reference}`}
                      className="sme-plate-img"
                      loading="lazy"
                      draggable={false}
                    />
                    {isRevealed && (
                      <>
                        <div
                          className="sme-verse-box"
                          style={{
                            left: `${witness.verseBoxPct.x}%`,
                            top: `${witness.verseBoxPct.y}%`,
                            width: `${witness.verseBoxPct.w}%`,
                            height: `${witness.verseBoxPct.h}%`,
                          }}
                        />
                        <div
                          className="sme-target-box"
                          style={{
                            left: `${witness.targetBoxPct.x}%`,
                            top: `${witness.targetBoxPct.y}%`,
                            width: `${witness.targetBoxPct.w}%`,
                            height: `${witness.targetBoxPct.h}%`,
                          }}
                        >
                          <span className="sme-target-tag">{witness.targetLetters}</span>
                        </div>
                      </>
                    )}
                  </div>
                  <span className="sme-plate-badge font-mono">
                    {witness.era}
                  </span>
                </div>

                <figcaption className="sme-plate-caption">
                  <div className="sme-plate-cap-top">
                    <strong>{witness.label}</strong>
                    <button
                      type="button"
                      className="sme-plate-open-link"
                      onClick={() =>
                        onOpenLiveFolio(
                          example.bookId,
                          targetChapter,
                          targetVerse,
                          witness.manuscriptId,
                          witness.wordParam,
                        )
                      }
                    >
                      <span>Open in Reader</span>
                      <ArrowRight size={12} />
                    </button>
                  </div>
                  {isRevealed && <p className="sme-plate-note">{witness.targetNote}</p>}
                </figcaption>
              </figure>
            );
          })}
        </div>

        {quietReading && !isRevealed ? (
          <div className="sme-reveal-bar">
            <button
              type="button"
              className="sme-reveal-btn"
              onClick={handleToggleReveal}
              data-testid="sme-reveal-insight-btn"
            >
              <Sparkles size={13} />
              <span>Reveal Ink Box &amp; Textual Clue</span>
            </button>
          </div>
        ) : (
          <div className="sme-insight-box" data-testid="sme-insight-box">
            <div className="sme-insight-label">
              <ScrollText size={13} />
              <span>What the Ink Shows</span>
            </div>
            <p className="sme-insight-text">{example.insightSummary}</p>
          </div>
        )}

        <div className="sme-exhibit-footer">
          <div className="sme-step-nav">
            <button
              type="button"
              className="wo-nav-btn"
              disabled={activeIdx <= 0}
              onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
              data-testid="sme-prev-btn"
            >
              <ArrowLeft size={14} />
              <span>Previous</span>
            </button>
            <button
              type="button"
              className="wo-nav-btn"
              disabled={activeIdx >= STORY_MANUSCRIPT_EXAMPLES.length - 1}
              onClick={() =>
                setActiveIdx((i) => Math.min(STORY_MANUSCRIPT_EXAMPLES.length - 1, i + 1))
              }
              data-testid="sme-next-btn"
            >
              <span>Next</span>
              <ArrowRight size={14} />
            </button>
          </div>

          <button
            type="button"
            className="wo-nav-btn wo-nav-btn--primary"
            data-testid="sme-open-live-folio-btn"
            onClick={() =>
              onOpenLiveFolio(
                example.bookId,
                primaryWitness.openChapter ?? example.chapter,
                primaryWitness.openVerse ?? example.verse,
                primaryWitness.manuscriptId,
                primaryWitness.wordParam,
              )
            }
          >
            <BookOpen size={14} />
            <span>Open Live Folio in Reader</span>
            <ArrowRight size={14} />
          </button>
        </div>
      </div>
    </section>
  );
};

export default StoryManuscriptExamples;
