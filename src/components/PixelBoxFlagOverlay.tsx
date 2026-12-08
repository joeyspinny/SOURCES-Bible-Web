import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Flag,
  Layers,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import {
  getWordEntryBoxes,
  type ChapterPixelMap,
  type PixelWitnessEntry,
} from '../hooks/usePixelLookup';
import {
  MIN_BOX_PCT_SIZE,
  clampBoxPct,
  downloadBoxFlagJson,
  submitBoxFlag,
  type BoxFlagPayload,
  type BoxFlagSubmitResult,
  type BoxPct,
} from '../utils/boxFlagsApi';
import '../styles/pixelBoxFlag.css';

export interface AffectedBandPreview {
  bandTop: number;
  bandBottom: number;
  bandLeft: number;
  bandRight: number;
  affectedCount: number;
  neighborBoxes: Array<{
    key: string;
    label: string;
    pct: BoxPct;
  }>;
}

type DragHandle = 'move' | 'nw' | 'ne' | 'sw' | 'se';

interface DragSession {
  handle: DragHandle;
  startClientX: number;
  startClientY: number;
  startBox: BoxPct;
  rectWidth: number;
  rectHeight: number;
}

export function computeAffectedBandNeighbors(
  chapterData: ChapterPixelMap | null,
  witness: PixelWitnessEntry,
  activeVerse: number,
  activeWordIndex: number,
  oldBoxPct: BoxPct,
  proposedBoxPct: BoxPct,
): AffectedBandPreview {
  const unionTop = Math.min(oldBoxPct.y, proposedBoxPct.y);
  const unionBottom = Math.max(oldBoxPct.y + oldBoxPct.h, proposedBoxPct.y + proposedBoxPct.h);
  const bandTop = Math.max(0, unionTop - 6);
  const bandBottom = Math.min(100, unionBottom + 6);

  // Determine column horizontal bounds on the same folio
  const colLeftCandidates: number[] = [oldBoxPct.x, proposedBoxPct.x];
  const colRightCandidates: number[] = [
    oldBoxPct.x + oldBoxPct.w,
    proposedBoxPct.x + proposedBoxPct.w,
  ];

  const matchingEntries: Array<{ verseNum: number; entry: PixelWitnessEntry }> = [];
  if (chapterData?.verses) {
    for (const [vStr, entries] of Object.entries(chapterData.verses)) {
      const vNum = Number(vStr);
      if (!Array.isArray(entries)) continue;
      for (const entry of entries) {
        if (
          entry.manuscriptId === witness.manuscriptId &&
          entry.imagePath === witness.imagePath &&
          (witness.column == null || entry.column == null || entry.column === witness.column)
        ) {
          matchingEntries.push({ verseNum: vNum, entry });
          if (entry.verseBoxPct && entry.verseBoxPct.w > 0) {
            colLeftCandidates.push(entry.verseBoxPct.x);
            colRightCandidates.push(entry.verseBoxPct.x + entry.verseBoxPct.w);
          }
        }
      }
    }
  }

  if (matchingEntries.length === 0) {
    matchingEntries.push({ verseNum: activeVerse, entry: witness });
    if (witness.verseBoxPct && witness.verseBoxPct.w > 0) {
      colLeftCandidates.push(witness.verseBoxPct.x);
      colRightCandidates.push(witness.verseBoxPct.x + witness.verseBoxPct.w);
    }
  }

  const bandLeft = Math.max(0, Math.min(...colLeftCandidates) - 2);
  const bandRight = Math.min(100, Math.max(...colRightCandidates) + 2);

  const neighborBoxes: AffectedBandPreview['neighborBoxes'] = [];
  const countedWords = new Set<string>();

  for (const { verseNum, entry } of matchingEntries) {
    for (let wIdx = 0; wIdx < entry.words.length; wIdx += 1) {
      if (verseNum === activeVerse && wIdx === activeWordIndex) continue;
      const wd = entry.words[wIdx];
      const segs = getWordEntryBoxes(wd);
      let wordInBand = false;

      for (let sIdx = 0; sIdx < segs.length; sIdx += 1) {
        const pct = segs[sIdx]?.pct;
        if (!pct || pct.w <= 0 || pct.h <= 0) continue;
        const vOverlap = pct.y + pct.h >= bandTop && pct.y <= bandBottom;
        const hOverlap = pct.x + pct.w >= bandLeft && pct.x <= bandRight;
        if (vOverlap && hOverlap) {
          wordInBand = true;
          neighborBoxes.push({
            key: `${verseNum}-${entry.column}-${wIdx}-${sIdx}`,
            label: `${wd.orig} (${wd.gloss})`,
            pct,
          });
        }
      }

      if (wordInBand) {
        countedWords.add(`${verseNum}:${entry.column}:${wd.idx ?? wIdx}`);
      }
    }
  }

  return {
    bandTop,
    bandBottom,
    bandLeft,
    bandRight,
    affectedCount: countedWords.size,
    neighborBoxes,
  };
}

export interface PixelBoxFlagCanvasOverlayProps {
  stageRef: React.RefObject<HTMLDivElement>;
  oldBoxPct: BoxPct;
  proposedBoxPct: BoxPct;
  preview: AffectedBandPreview;
  onChangeProposedBox: (next: BoxPct) => void;
}

export const PixelBoxFlagCanvasOverlay: React.FC<PixelBoxFlagCanvasOverlayProps> = ({
  stageRef,
  oldBoxPct,
  proposedBoxPct,
  preview,
  onChangeProposedBox,
}) => {
  const dragSessionRef = useRef<DragSession | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const applyPointerDelta = useCallback(
    (clientX: number, clientY: number) => {
      const sess = dragSessionRef.current;
      if (!sess) return;

      const dxPct = ((clientX - sess.startClientX) / sess.rectWidth) * 100;
      const dyPct = ((clientY - sess.startClientY) / sess.rectHeight) * 100;
      const s = sess.startBox;

      if (sess.handle === 'move') {
        const nextX = Math.max(0, Math.min(100 - s.w, s.x + dxPct));
        const nextY = Math.max(0, Math.min(100 - s.h, s.y + dyPct));
        onChangeProposedBox(
          clampBoxPct({
            x: nextX,
            y: nextY,
            w: s.w,
            h: s.h,
          }),
        );
        return;
      }

      let left = s.x;
      let top = s.y;
      let right = s.x + s.w;
      let bottom = s.y + s.h;

      if (sess.handle === 'nw' || sess.handle === 'sw') {
        left = Math.max(0, Math.min(right - MIN_BOX_PCT_SIZE, s.x + dxPct));
      }
      if (sess.handle === 'ne' || sess.handle === 'se') {
        right = Math.min(100, Math.max(left + MIN_BOX_PCT_SIZE, s.x + s.w + dxPct));
      }
      if (sess.handle === 'nw' || sess.handle === 'ne') {
        top = Math.max(0, Math.min(bottom - MIN_BOX_PCT_SIZE, s.y + dyPct));
      }
      if (sess.handle === 'sw' || sess.handle === 'se') {
        bottom = Math.min(100, Math.max(top + MIN_BOX_PCT_SIZE, s.y + s.h + dyPct));
      }

      onChangeProposedBox(
        clampBoxPct({
          x: left,
          y: top,
          w: right - left,
          h: bottom - top,
        }),
      );
    },
    [onChangeProposedBox],
  );

  useEffect(() => {
    if (!isDragging) return;
    const onWinMove = (e: PointerEvent) => {
      if (!dragSessionRef.current) return;
      e.preventDefault();
      applyPointerDelta(e.clientX, e.clientY);
    };
    const onWinUp = () => {
      dragSessionRef.current = null;
      setIsDragging(false);
    };
    window.addEventListener('pointermove', onWinMove, { passive: false });
    window.addEventListener('pointerup', onWinUp);
    window.addEventListener('pointercancel', onWinUp);
    return () => {
      window.removeEventListener('pointermove', onWinMove);
      window.removeEventListener('pointerup', onWinUp);
      window.removeEventListener('pointercancel', onWinUp);
    };
  }, [isDragging, applyPointerDelta]);

  const beginDrag = (handle: DragHandle, e: React.PointerEvent<HTMLElement>) => {
    e.stopPropagation();
    e.preventDefault();
    const stageEl = stageRef.current;
    if (!stageEl) return;
    const rect = stageEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    dragSessionRef.current = {
      handle,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startBox: { ...proposedBoxPct },
      rectWidth: rect.width,
      rectHeight: rect.height,
    };
    setIsDragging(true);
  };

  return (
    <div
      className="pbf-canvas-layer"
      data-testid="pbf-canvas-layer"
    >
      {/* Affected vertical / column band preview (±6% Y) */}
      <div
        className="pbf-band-preview"
        aria-hidden="true"
        style={{
          left: `${preview.bandLeft}%`,
          top: `${preview.bandTop}%`,
          width: `${Math.max(1, preview.bandRight - preview.bandLeft)}%`,
          height: `${Math.max(1, preview.bandBottom - preview.bandTop)}%`,
        }}
      />

      {/* Neighboring words inside affected column band */}
      {preview.neighborBoxes.map((nb) => (
        <div
          key={nb.key}
          className="pbf-neighbor-box"
          title={`Affected neighbor: ${nb.label}`}
          style={{
            left: `${nb.pct.x}%`,
            top: `${nb.pct.y}%`,
            width: `${nb.pct.w}%`,
            height: `${nb.pct.h}%`,
          }}
        />
      ))}

      {/* Faint dashed Original box */}
      <div
        className="pbf-original-box"
        data-testid="pbf-original-box"
        style={{
          left: `${oldBoxPct.x}%`,
          top: `${oldBoxPct.y}%`,
          width: `${oldBoxPct.w}%`,
          height: `${oldBoxPct.h}%`,
        }}
      >
        <span className="pbf-box-tag pbf-original-tag">Original</span>
      </div>

      {/* Interactive draggable + 4-corner resizable Proposed box */}
      <div
        className={`pbf-proposed-box ${isDragging ? 'is-dragging' : ''}`}
        data-testid="pbf-proposed-box"
        role="application"
        aria-label="Draggable and resizable proposed pixel box"
        style={{
          left: `${proposedBoxPct.x}%`,
          top: `${proposedBoxPct.y}%`,
          width: `${proposedBoxPct.w}%`,
          height: `${proposedBoxPct.h}%`,
        }}
        onPointerDown={(e) => beginDrag('move', e)}
      >
        <span className="pbf-box-tag pbf-proposed-tag">Proposed</span>

        {(['nw', 'ne', 'sw', 'se'] as const).map((corner) => (
          <button
            key={corner}
            type="button"
            className={`pbf-handle is-${corner}`}
            data-testid={`pbf-handle-${corner}`}
            aria-label={`Resize ${corner.toUpperCase()} corner`}
            onPointerDown={(e) => beginDrag(corner, e)}
          />
        ))}
      </div>
    </div>
  );
};

export interface PixelBoxFlagControlBarProps {
  manuscriptId: string;
  bookId: string;
  bookName: string;
  chapter: number;
  verse: number;
  wordIndex: number;
  wordText: string;
  folioImage: string;
  oldBoxPct: BoxPct;
  proposedBoxPct: BoxPct;
  affectedCount: number;
  onReset: () => void;
  onCancel: () => void;
}

export const PixelBoxFlagControlBar: React.FC<PixelBoxFlagControlBarProps> = ({
  manuscriptId,
  bookId,
  bookName,
  chapter,
  verse,
  wordIndex,
  wordText,
  folioImage,
  oldBoxPct,
  proposedBoxPct,
  affectedCount,
  onReset,
  onCancel,
}) => {
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<BoxFlagSubmitResult | null>(null);

  const currentPayload: BoxFlagPayload = useMemo(
    () => ({
      manuscriptId,
      book: bookId,
      chapter,
      verse,
      wordIndex,
      wordText,
      folioImage,
      oldBoxPct: clampBoxPct(oldBoxPct),
      proposedBoxPct: clampBoxPct(proposedBoxPct),
      affectedCount,
      note: note.trim(),
      app: 'web',
    }),
    [
      manuscriptId,
      bookId,
      chapter,
      verse,
      wordIndex,
      wordText,
      folioImage,
      oldBoxPct,
      proposedBoxPct,
      affectedCount,
      note,
    ],
  );

  const handleSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await submitBoxFlag(currentPayload);
      setSubmitResult(res);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pbf-editor-panel" data-testid="pbf-editor-panel" role="region" aria-label="Pixel box adjustment editor">
      <div className="pbf-editor-head">
        <span className="pbf-editor-title">
          <Flag size={14} aria-hidden="true" />
          <span>
            Drag or resize the golden <strong>Proposed</strong> box for{' '}
            <span className="font-mono">{wordText}</span> ({bookName} {chapter}:{verse})
          </span>
        </span>
        <span className="pbf-coord-pill" data-testid="pbf-coord-readout">
          x:{proposedBoxPct.x.toFixed(1)}% · y:{proposedBoxPct.y.toFixed(1)}% ·{' '}
          {proposedBoxPct.w.toFixed(1)}×{proposedBoxPct.h.toFixed(1)}%
        </span>
      </div>

      <div className="pbf-affected-pill" data-testid="pbf-affected-pill">
        <Layers size={14} aria-hidden="true" />
        <span>
          Re-check will also inspect <strong>~{affectedCount}</strong> neighboring{' '}
          {affectedCount === 1 ? 'word' : 'words'} in this column band via Gemini batch script.
        </span>
      </div>

      <div className="pbf-note-row">
        <input
          type="text"
          className="pbf-note-input"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Optional note (e.g., box shifted slightly right onto adjacent word)..."
          aria-label="Optional note about box placement"
          data-testid="pbf-note-input"
        />
      </div>

      <div className="pbf-actions-row">
        <div className="pbf-actions-left">
          <button
            type="button"
            className="btn-archival btn-archival-primary"
            onClick={handleSubmit}
            disabled={submitting}
            data-testid="pbf-submit-btn"
          >
            <Send size={13} aria-hidden="true" />
            <span>{submitting ? 'Submitting…' : 'Submit Box Fix'}</span>
          </button>

          <button
            type="button"
            className="btn-archival"
            onClick={() => {
              setSubmitResult(null);
              onReset();
            }}
            data-testid="pbf-reset-btn"
          >
            <RotateCcw size={13} aria-hidden="true" />
            <span>Reset</span>
          </button>

          <button
            type="button"
            className="btn-archival"
            onClick={onCancel}
            data-testid="pbf-cancel-btn"
          >
            <X size={13} aria-hidden="true" />
            <span>Cancel</span>
          </button>
        </div>

        <div className="pbf-actions-right">
          <button
            type="button"
            className="btn-archival"
            onClick={() => downloadBoxFlagJson(submitResult?.payload ?? currentPayload)}
            data-testid="pbf-download-btn"
            title="Download JSON compatible with scripts/recheck_pixel_box_region.py --flag-file"
          >
            <Download size={13} aria-hidden="true" />
            <span>Download Flag JSON</span>
          </button>
        </div>
      </div>

      {submitResult && (
        <div
          className={`pbf-status-banner ${
            submitResult.mode === 'remote' ? 'is-remote' : 'is-offline'
          }`}
          data-testid="pbf-status-banner"
        >
          <span className="pbf-status-text">
            <CheckCircle2 size={15} aria-hidden="true" />
            <span>
              {submitResult.mode === 'remote' ? (
                <>
                  Submitted to Ops queue (<strong>{submitResult.id}</strong> · status:{' '}
                  {submitResult.status}
                  {submitResult.dispatchSent ? ' · batch re-check dispatched' : ''}).
                </>
              ) : (
                <>
                  {submitResult.errorMessage ||
                    'No Ops server configured — saved offline to browser storage.'}{' '}
                  Use <strong>Download Flag JSON</strong> with{' '}
                  <code>--flag-file</code>.
                </>
              )}
            </span>
          </span>
        </div>
      )}
    </div>
  );
};
