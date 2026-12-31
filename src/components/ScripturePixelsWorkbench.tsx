import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Flag,
  Layers,
  Loader2,
  Maximize2,
  Plus,
  RotateCcw,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  SpixDatasetDescriptor,
  SpixDocument,
  SpixFlagReason,
  SpixRegion,
  SpixSurface,
  SpixWord,
} from '../types/spix';
import {
  SPIX_FLAG_REASONS,
  SPIX_JUDGE_VERDICT_LABELS,
  SPIX_RELATIONS,
  SPIX_REPO_URL,
  SPIX_SCRIBE_HANDS,
  SPIX_STATUS_LABELS,
  SPIX_TIER_LABELS,
  buildSpixPrPatch,
  clearSpixDocumentEdits,
  computeSpixBBox,
  createStarterSpixRegion,
  getSpixCleanLinePeers,
  getSpixSurfaceById,
  getSpixSurfaces,
  getSpixWordSurfaceId,
  isSpixExceptionWord,
  isSpixRtlDocument,
  loadSpixDocument,
  parseSpixVerseRef,
  resolveSpixSurfaceImageUrl,
  saveSpixWordEdits,
  usfmBookToBookId,
} from '../utils/spixStore';
import {
  downloadExport,
  exportScriptureBurrito,
  exportTeiXml,
  exportW3CWebAnnotation,
} from '../utils/spixExporters';
import '../styles/scripturePixels.css';
import { useLanguage } from '../i18n';
import { localizeBookName } from '../i18n/bibleBooks';

export interface ScripturePixelsWorkbenchProps {
  mode: 'verse' | 'drawer';
  datasets: SpixDatasetDescriptor[];
  activeDatasetId: string;
  onChangeDataset?: (datasetId: string) => void;
  filterChapter?: number | null;
  filterVerse?: number | null;
  initialChapter?: number | null;
  initialVerse?: number | null;
  onOpenVerseInStudy?: (
    bookId: string,
    chapter: number,
    verse: number,
    manuscriptId: string,
    wordParam?: string,
  ) => void;
  onOpenFullDrawer?: (datasetId: string, chapter?: number, verse?: number) => void;
  onOpenManuscriptRecord?: (manuscriptId: string) => void;
}

type OverlayScope = 'verse' | 'folio' | 'off';
type QueueFilter = 'all' | 'exceptions';
type EditMode = 'inspect' | 'edit' | 'flag';
type ExportFormat = 'w3c' | 'burrito' | 'tei' | 'patch';

interface CameraState {
  x: number;
  y: number;
  scale: number;
}

interface DragState {
  kind: 'pan' | 'vertex' | 'move';
  startClientX: number;
  startClientY: number;
  startCamX: number;
  startCamY: number;
  moved: boolean;
  regionIdx?: number;
  vertexIdx?: number;
  origPoly?: Array<[number, number]>;
}

export const ScripturePixelsWorkbench: React.FC<ScripturePixelsWorkbenchProps> = ({
  mode,
  datasets,
  activeDatasetId,
  onChangeDataset,
  filterChapter = null,
  filterVerse = null,
  initialChapter = null,
  initialVerse = null,
  onOpenVerseInStudy,
  onOpenFullDrawer,
  onOpenManuscriptRecord,
}) => {
  const { t, lang } = useLanguage();
  const lbl = (group: string, value: string, fallback: string) => {
    const k = `spix.${group}.${value}`;
    const r = t(k);
    return r === k ? fallback : r;
  };
  const activeDescriptor = useMemo(
    () => datasets.find((d) => d.id === activeDatasetId) ?? datasets[0] ?? null,
    [datasets, activeDatasetId],
  );

  const [originalDoc, setOriginalDoc] = useState<SpixDocument | null>(null);
  const [workingDoc, setWorkingDoc] = useState<SpixDocument | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeSurfaceId, setActiveSurfaceId] = useState<string>('');
  const [selectedWordId, setSelectedWordId] = useState<string>('');
  const [hoveredWordId, setHoveredWordId] = useState<string | null>(null);

  const [overlayScope, setOverlayScope] = useState<OverlayScope>(
    mode === 'verse' ? 'verse' : 'folio',
  );
  const [queueFilter, setQueueFilter] = useState<QueueFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [editMode, setEditMode] = useState<EditMode>('inspect');
  const [editDraft, setEditDraft] = useState<SpixWord | null>(null);
  const [activeRegionIdx, setActiveRegionIdx] = useState<number>(0);

  const [flagReason, setFlagReason] = useState<SpixFlagReason>('lacuna');
  const [flagNote, setFlagNote] = useState<string>('');

  const [toast, setToast] = useState<{
    message: string;
    undoItems?: Array<{ id: string; provenance: SpixWord['provenance'] }>;
  } | null>(null);

  const [exportOpen, setExportOpen] = useState<boolean>(false);
  const [exportFormat, setExportFormat] = useState<ExportFormat>('w3c');
  const [copiedExport, setCopiedExport] = useState<boolean>(false);

  const [cam, setCam] = useState<CameraState>({ x: 0, y: 0, scale: 1 });
  const [isPanning, setIsPanning] = useState<boolean>(false);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const readingScrollRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (
      message: string,
      undoItems?: Array<{ id: string; provenance: SpixWord['provenance'] }>,
    ) => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ message, undoItems });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 5000);
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Load .spix.json dataset whenever activeDescriptor changes
  useEffect(() => {
    if (!activeDescriptor) return;
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    setEditMode('inspect');
    setEditDraft(null);
    setQueueFilter('all');
    setSearchQuery('');

    loadSpixDocument(activeDescriptor)
      .then(({ originalDoc: orig, workingDoc: work }) => {
        if (cancelled) return;
        setOriginalDoc(orig);
        setWorkingDoc(work);

        const targetCh = mode === 'verse' ? filterChapter : initialChapter;
        const targetV = mode === 'verse' ? filterVerse : initialVerse;

        let initialWord: SpixWord | undefined;
        if (targetCh != null) {
          initialWord = work.words.find((w) => {
            const p = parseSpixVerseRef(w.verse_ref);
            if (p.chapter !== targetCh) return false;
            return targetV != null ? p.verse === targetV : true;
          });
        }
        if (!initialWord) {
          initialWord = work.words[0];
        }
        const initSurf = initialWord
          ? getSpixWordSurfaceId(work, initialWord)
          : work.surface.surface_id;
        setActiveSurfaceId(initSurf || work.surface.surface_id);
        setSelectedWordId(initialWord?.id ?? '');
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : t('spix.loadFailed'));
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeDescriptor, mode, filterChapter, filterVerse, initialChapter, initialVerse]);

  // Keep selected word synced when verse changes within the same loaded book (e.g. 1 John 1:1 -> 1:2)
  useEffect(() => {
    if (!workingDoc || mode !== 'verse' || filterChapter == null || filterVerse == null) return;
    const verseWords = workingDoc.words.filter((w) => {
      const p = parseSpixVerseRef(w.verse_ref);
      return p.chapter === filterChapter && p.verse === filterVerse;
    });
    if (!verseWords.length) return;
    const alreadyInVerse = verseWords.some((w) => w.id === selectedWordId);
    if (!alreadyInVerse) {
      const first = verseWords[0];
      setSelectedWordId(first.id);
      const sid = getSpixWordSurfaceId(workingDoc, first);
      if (sid) setActiveSurfaceId(sid);
      setEditMode('inspect');
      setEditDraft(null);
    }
  }, [workingDoc, mode, filterChapter, filterVerse, selectedWordId]);

  const activeSurface: SpixSurface | null = useMemo(() => {
    if (!workingDoc) return null;
    return getSpixSurfaceById(workingDoc, activeSurfaceId);
  }, [workingDoc, activeSurfaceId]);

  const surfaces: SpixSurface[] = useMemo(
    () => (workingDoc ? getSpixSurfaces(workingDoc) : []),
    [workingDoc],
  );

  const isRtl = useMemo(
    () => (workingDoc ? isSpixRtlDocument(workingDoc) : false),
    [workingDoc],
  );

  const visibleWords: SpixWord[] = useMemo(() => {
    if (!workingDoc) return [];
    let base = workingDoc.words;

    if (mode === 'verse' && filterChapter != null && filterVerse != null) {
      const inVerse = base.filter((w) => {
        const p = parseSpixVerseRef(w.verse_ref);
        return p.chapter === filterChapter && p.verse === filterVerse;
      });
      if (inVerse.length > 0) base = inVerse;
    }

    if (queueFilter === 'exceptions') {
      base = base.filter(isSpixExceptionWord);
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      base = base.filter((w) =>
        [
          w.diplomatic_text,
          w.normalized_text,
          w.gloss_en,
          w.lemma,
          w.verse_ref,
          w.strongs,
          w.id,
          ...(w.canonical_word_ids || []),
        ].some((val) => val && String(val).toLowerCase().includes(q)),
      );
    }

    return base;
  }, [workingDoc, mode, filterChapter, filterVerse, queueFilter, searchQuery]);

  const exceptionWords = useMemo(
    () => (workingDoc ? workingDoc.words.filter(isSpixExceptionWord) : []),
    [workingDoc],
  );

  const chaptersInDoc = useMemo(() => {
    if (!workingDoc) return [];
    const seen = new Map<number, { chapter: number; firstWordId: string }>();
    for (const w of workingDoc.words) {
      const p = parseSpixVerseRef(w.verse_ref);
      if (p.chapter != null && !seen.has(p.chapter)) {
        seen.set(p.chapter, { chapter: p.chapter, firstWordId: w.id });
      }
    }
    return Array.from(seen.values());
  }, [workingDoc]);

  const activeWord: SpixWord | null = useMemo(() => {
    if (!workingDoc) return null;
    if (editMode === 'edit' && editDraft) return editDraft;
    return workingDoc.words.find((w) => w.id === selectedWordId) ?? visibleWords[0] ?? null;
  }, [workingDoc, editMode, editDraft, selectedWordId, visibleWords]);

  const activeWordVerseRef = activeWord?.verse_ref ?? '';

  const prPatch = useMemo(() => {
    if (!workingDoc || !originalDoc) return null;
    return buildSpixPrPatch(workingDoc, originalDoc);
  }, [workingDoc, originalDoc]);

  // Camera fit & focus helpers
  const fitToCanvas = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp || !activeSurface) return;
    const vw = vp.clientWidth;
    const vh = vp.clientHeight;
    const W = activeSurface.image_width || 1000;
    const H = activeSurface.image_height || 1000;
    if (vw <= 0 || vh <= 0) return;
    const scale = Math.min(vw / W, vh / H) * 0.96;
    const x = (vw - W * scale) / 2;
    const y = (vh - H * scale) / 2;
    setCam({ x, y, scale });
  }, [activeSurface]);

  const focusRegions = useCallback(
    (regions: SpixRegion[], minPadding = 0.08) => {
      const vp = viewportRef.current;
      if (!vp || !activeSurface || !regions.length) {
        fitToCanvas();
        return;
      }
      const vw = vp.clientWidth;
      const vh = vp.clientHeight;
      const W = activeSurface.image_width || 1000;
      const H = activeSurface.image_height || 1000;
      if (vw <= 0 || vh <= 0) return;

      let minX = 1;
      let minY = 1;
      let maxX = 0;
      let maxY = 0;
      for (const r of regions) {
        const b = r.bbox || computeSpixBBox(r.polygon);
        minX = Math.min(minX, b[0]);
        minY = Math.min(minY, b[1]);
        maxX = Math.max(maxX, b[0] + b[2]);
        maxY = Math.max(maxY, b[1] + b[3]);
      }

      const bw = Math.max(0.005, maxX - minX);
      const bh = Math.max(0.005, maxY - minY);
      const padX = Math.max(minPadding, bw * 1.15);
      const padY = Math.max(minPadding * 0.65, bh * 2.2);

      const boxWpx = Math.min(1, bw + padX * 2) * W;
      const boxHpx = Math.min(1, bh + padY * 2) * H;
      const fitScale = Math.min(vw / W, vh / H) * 0.96;
      const targetScale = Math.min(Math.max(fitScale * 1.4, Math.min(vw / boxWpx, vh / boxHpx)), fitScale * 6.5);

      const cxPx = ((minX + maxX) / 2) * W;
      const cyPx = ((minY + maxY) / 2) * H;
      const x = vw / 2 - cxPx * targetScale;
      const y = vh / 2 - cyPx * targetScale;
      setCam({ x, y, scale: targetScale });
    },
    [activeSurface, fitToCanvas],
  );

  // Focus active verse (in verse mode) or active word on load / surface swap
  useEffect(() => {
    if (!activeSurface || !workingDoc) return;
    const primarySid = workingDoc.surface?.surface_id ?? '';
    const timer = window.requestAnimationFrame(() => {
      if (mode === 'verse' && filterChapter != null && filterVerse != null) {
        const verseRegions = visibleWords.flatMap((w) =>
          (w.regions || []).filter((r) => (r.surface_id || primarySid) === activeSurface.surface_id),
        );
        if (verseRegions.length > 0) {
          focusRegions(verseRegions, 0.03);
          return;
        }
      }
      if (activeWord) {
        const wordRegions = (activeWord.regions || []).filter(
          (r) => (r.surface_id || primarySid) === activeSurface.surface_id,
        );
        if (wordRegions.length > 0) {
          focusRegions(wordRegions, 0.09);
          return;
        }
      }
      fitToCanvas();
    });
    return () => window.cancelAnimationFrame(timer);
    // Intentionally focus on surface/verse/doc change, not every hover/drag
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSurface?.surface_id, workingDoc?.document_id, mode, filterChapter, filterVerse]);

  // Layered Escape dismissal (Export Modal -> Edit/Flag Mode)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (exportOpen) {
        e.preventDefault();
        e.stopPropagation();
        setExportOpen(false);
        return;
      }
      if (editMode !== 'inspect') {
        e.preventDefault();
        e.stopPropagation();
        setEditMode('inspect');
        setEditDraft(null);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [exportOpen, editMode]);

  const selectWord = useCallback(
    (word: SpixWord, opts?: { focus?: boolean; instantScroll?: boolean }) => {
      if (!workingDoc) return;
      setEditMode('inspect');
      setEditDraft(null);
      setSelectedWordId(word.id);

      const sid = getSpixWordSurfaceId(workingDoc, word);
      if (sid && sid !== activeSurfaceId) {
        setActiveSurfaceId(sid);
      }

      if (opts?.focus && word.regions?.length) {
        const targetSid = sid || activeSurfaceId;
        const regs = word.regions.filter(
          (r) => (r.surface_id || workingDoc.surface.surface_id) === targetSid,
        );
        if (regs.length) {
          focusRegions(regs, 0.08);
        }
      }

      if (readingScrollRef.current) {
        const btn = readingScrollRef.current.querySelector(
          `[data-spix-word-id="${CSS.escape(word.id)}"]`,
        );
        if (btn && typeof (btn as HTMLElement).scrollIntoView === 'function') {
          (btn as HTMLElement).scrollIntoView({
            block: 'nearest',
            behavior: opts?.instantScroll ? 'auto' : 'smooth',
          });
        }
      }
    },
    [workingDoc, activeSurfaceId, focusRegions],
  );

  const handleJumpChapter = (chapterNum: number) => {
    if (!workingDoc) return;
    const chWords = workingDoc.words.filter(
      (w) => parseSpixVerseRef(w.verse_ref).chapter === chapterNum,
    );
    if (!chWords.length) return;
    const target =
      (queueFilter === 'exceptions' ? chWords.find(isSpixExceptionWord) : null) ?? chWords[0];
    if (queueFilter === 'exceptions' && !isSpixExceptionWord(target)) {
      setQueueFilter('all');
    }
    selectWord(target, { focus: true, instantScroll: true });
  };

  const handleJumpFolio = (surfaceId: string) => {
    if (!workingDoc) return;
    const primarySid = workingDoc.surface?.surface_id ?? '';
    const surfWords = workingDoc.words.filter(
      (w) =>
        w.surface_id === surfaceId ||
        (w.regions || []).some((r) => (r.surface_id || primarySid) === surfaceId),
    );
    setActiveSurfaceId(surfaceId);
    if (surfWords.length > 0) {
      const target =
        (queueFilter === 'exceptions' ? surfWords.find(isSpixExceptionWord) : null) ?? surfWords[0];
      selectWord(target, { focus: true, instantScroll: true });
    }
  };

  const handleStepException = (delta: number) => {
    if (!exceptionWords.length) return;
    const curIdx = activeWord
      ? exceptionWords.findIndex((w) => w.id === activeWord.id)
      : -1;
    const nextIdx =
      curIdx >= 0
        ? (curIdx + delta + exceptionWords.length) % exceptionWords.length
        : delta > 0
          ? 0
          : exceptionWords.length - 1;
    selectWord(exceptionWords[nextIdx], { focus: true, instantScroll: true });
  };

  // Mutate workingDoc words & persist
  const applyWordUpdates = useCallback(
    (updatedWords: SpixWord[]) => {
      if (!workingDoc) return;
      const byId = new Map(updatedWords.map((w) => [w.id, w]));
      const nextWords = workingDoc.words.map((w) => byId.get(w.id) ?? w);
      setWorkingDoc({ ...workingDoc, words: nextWords });
      saveSpixWordEdits(workingDoc.document_id, updatedWords);
    },
    [workingDoc],
  );

  // 1-Click Approve Clean Line
  const cleanLinePeers = useMemo(() => {
    if (!workingDoc || !activeWord) return [];
    return getSpixCleanLinePeers(workingDoc, activeWord);
  }, [workingDoc, activeWord]);

  const handleApproveCleanLine = () => {
    if (!workingDoc || !cleanLinePeers.length) return;
    const undoSnapshot = cleanLinePeers.map((p) => ({
      id: p.id,
      provenance: JSON.parse(JSON.stringify(p.provenance)) as SpixWord['provenance'],
    }));
    const now = new Date().toISOString();
    const updated = cleanLinePeers.map((p) => ({
      ...p,
      provenance: {
        ...p.provenance,
        method: 'human_verified',
        confidence: 1.0,
        status: 'human_verified' as const,
        flag_reason: null,
        reviewer: 'sources-contributor',
        updated_at: now,
      },
    }));
    applyWordUpdates(updated);
    const r0 = activeWord?.regions?.[0];
    const lineTag = r0 ? t('spix.colLine', { c: (r0.column_index ?? 0) + 1, l: (r0.line_index ?? 0) + 1 }) : t('spix.line');
    showToast(
      t(updated.length === 1 ? 'spix.toast.approvedOne' : 'spix.toast.approvedMany', { n: updated.length, line: lineTag }),
      undoSnapshot,
    );
  };

  const handleUndoApprove = () => {
    if (!workingDoc || !toast?.undoItems?.length) return;
    const byId = new Map(workingDoc.words.map((w) => [w.id, w]));
    const restored: SpixWord[] = [];
    for (const item of toast.undoItems) {
      const w = byId.get(item.id);
      if (w) {
        restored.push({ ...w, provenance: item.provenance });
      }
    }
    if (restored.length) {
      applyWordUpdates(restored);
      setToast({ message: t('spix.toast.restored', { n: restored.length }) });
    }
  };

  // Polygon Edit Mode
  const handleEnterEdit = () => {
    if (!activeWord || !workingDoc) return;
    const draft = JSON.parse(JSON.stringify(activeWord)) as SpixWord;
    if (!draft.regions || draft.regions.length === 0) {
      draft.regions = [createStarterSpixRegion(0.5, 0.5, activeSurfaceId)];
    }
    setEditDraft(draft);
    setActiveRegionIdx(0);
    setEditMode('edit');
    focusRegions(draft.regions, 0.07);
  };

  const handleAddSplitRegion = () => {
    if (editMode !== 'edit' || !editDraft) return;
    const regs = [...editDraft.regions];
    const last = regs[regs.length - 1];
    let cx = 0.5;
    let cy = 0.5;
    let lineIdx = 0;
    let colIdx = 0;
    let sid = activeSurfaceId;
    if (last) {
      const b = last.bbox || computeSpixBBox(last.polygon);
      cx = Math.min(0.95, Math.max(0.05, b[0] + b[2] / 2));
      cy = Math.min(0.95, Math.max(0.05, b[1] + b[3] + 0.028));
      lineIdx = (last.line_index ?? 0) + 1;
      colIdx = last.column_index ?? 0;
      if (last.surface_id) sid = last.surface_id;
    }
    const nr = createStarterSpixRegion(cx, cy, sid);
    nr.line_index = lineIdx;
    nr.column_index = colIdx;
    nr.part_index = regs.length;
    regs.push(nr);
    setEditDraft({ ...editDraft, regions: regs });
    setActiveRegionIdx(regs.length - 1);
  };

  const handleRemoveRegion = (idx: number) => {
    if (editMode !== 'edit' || !editDraft || editDraft.regions.length <= 1) return;
    const nextRegs = editDraft.regions
      .filter((_, i) => i !== idx)
      .map((r, i) => ({ ...r, part_index: i }));
    setEditDraft({ ...editDraft, regions: nextRegs });
    setActiveRegionIdx(Math.max(0, Math.min(activeRegionIdx, nextRegs.length - 1)));
  };

  const handleConfirmVerified = () => {
    if (!editDraft || !workingDoc) return;
    const finalizedRegions = editDraft.regions.map((r, idx) => ({
      ...r,
      bbox: computeSpixBBox(r.polygon),
      ...(editDraft.regions.length > 1 ? { part_index: idx } : {}),
    }));
    const finalized: SpixWord = {
      ...editDraft,
      regions: finalizedRegions,
      provenance: {
        ...editDraft.provenance,
        method: 'human_verified',
        confidence: 1.0,
        status: 'human_verified',
        flag_reason: null,
        reviewer: 'sources-contributor',
        updated_at: new Date().toISOString(),
      },
    };
    applyWordUpdates([finalized]);
    setEditMode('inspect');
    setEditDraft(null);
    showToast(t('spix.toast.verified', { w: finalized.diplomatic_text || finalized.id }));
  };

  // Can't Match / Flag Escape Hatch (UX P7)
  const handleEnterFlag = () => {
    if (!activeWord) return;
    setFlagReason((activeWord.provenance.flag_reason as SpixFlagReason) || 'lacuna');
    setFlagNote(activeWord.notes || '');
    setEditMode('flag');
  };

  const handleSubmitFlag = () => {
    if (!activeWord) return;
    const flagged: SpixWord = {
      ...activeWord,
      notes: flagNote.trim() || activeWord.notes || null,
      provenance: {
        ...activeWord.provenance,
        status: 'flagged_unmatchable',
        flag_reason: flagReason,
        reviewer: 'sources-contributor',
        updated_at: new Date().toISOString(),
      },
    };
    applyWordUpdates([flagged]);
    setEditMode('inspect');
    showToast(t('spix.toast.flagged', { w: flagged.diplomatic_text || flagged.id, reason: flagReason }));
  };

  const handleResetEdits = () => {
    if (!originalDoc) return;
    clearSpixDocumentEdits(originalDoc.document_id);
    setWorkingDoc(JSON.parse(JSON.stringify(originalDoc)) as SpixDocument);
    setEditMode('inspect');
    setEditDraft(null);
    showToast(t('spix.toast.reset'));
  };

  // Viewport Pan & Vertex Dragging
  const clientToNormalized = useCallback(
    (clientX: number, clientY: number): [number, number] => {
      const vp = viewportRef.current;
      if (!vp || !activeSurface) return [0.5, 0.5];
      const rect = vp.getBoundingClientRect();
      const W = activeSurface.image_width || 1000;
      const H = activeSurface.image_height || 1000;
      const imgX = (clientX - rect.left - cam.x) / cam.scale;
      const imgY = (clientY - rect.top - cam.y) / cam.scale;
      const nx = Math.max(0, Math.min(1, Math.round((imgX / W) * 10000) / 10000));
      const ny = Math.max(0, Math.min(1, Math.round((imgY / H) * 10000) / 10000));
      return [nx, ny];
    },
    [activeSurface, cam],
  );

  const handleViewportPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;

    // 1. Editing vertex handle
    if (editMode === 'edit' && target.classList.contains('spix-edit-vertex')) {
      e.preventDefault();
      e.stopPropagation();
      const rIdx = Number(target.getAttribute('data-region-idx'));
      const vIdx = Number(target.getAttribute('data-vertex-idx'));
      setActiveRegionIdx(rIdx);
      dragRef.current = {
        kind: 'vertex',
        startClientX: e.clientX,
        startClientY: e.clientY,
        startCamX: cam.x,
        startCamY: cam.y,
        moved: false,
        regionIdx: rIdx,
        vertexIdx: vIdx,
      };
      return;
    }

    // 2. Editing midpoint -> insert vertex
    if (editMode === 'edit' && target.classList.contains('spix-edit-midpoint') && editDraft) {
      e.preventDefault();
      e.stopPropagation();
      const rIdx = Number(target.getAttribute('data-region-idx'));
      const insertIdx = Number(target.getAttribute('data-insert-idx'));
      const pt = clientToNormalized(e.clientX, e.clientY);
      const nextRegs = editDraft.regions.map((r, i) => {
        if (i !== rIdx) return r;
        const poly = [...r.polygon];
        poly.splice(insertIdx, 0, pt);
        return { ...r, polygon: poly, bbox: computeSpixBBox(poly) };
      });
      setEditDraft({ ...editDraft, regions: nextRegs });
      setActiveRegionIdx(rIdx);
      return;
    }

    // 3. Editing polygon interior -> move entire polygon
    if (
      editMode === 'edit' &&
      target.classList.contains('spix-poly') &&
      target.getAttribute('data-word-id') === editDraft?.id
    ) {
      e.preventDefault();
      e.stopPropagation();
      const rIdx = Number(target.getAttribute('data-region-idx') || 0);
      const region = editDraft?.regions[rIdx];
      if (!region) return;
      setActiveRegionIdx(rIdx);
      dragRef.current = {
        kind: 'move',
        startClientX: e.clientX,
        startClientY: e.clientY,
        startCamX: cam.x,
        startCamY: cam.y,
        moved: false,
        regionIdx: rIdx,
        origPoly: region.polygon.map((p) => [p[0], p[1]]),
      };
      return;
    }

    // 4. Otherwise pan viewport
    setIsPanning(true);
    dragRef.current = {
      kind: 'pan',
      startClientX: e.clientX,
      startClientY: e.clientY,
      startCamX: cam.x,
      startCamY: cam.y,
      moved: false,
    };
  };

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const dx = e.clientX - d.startClientX;
      const dy = e.clientY - d.startClientY;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
        d.moved = true;
      }

      if (d.kind === 'pan') {
        setCam((prev) => ({ ...prev, x: d.startCamX + dx, y: d.startCamY + dy }));
        return;
      }

      if (d.kind === 'vertex' && d.regionIdx !== undefined && d.vertexIdx !== undefined) {
        const [nx, ny] = clientToNormalized(e.clientX, e.clientY);
        setEditDraft((prev) => {
          if (!prev) return prev;
          const nextRegs = prev.regions.map((r, i) => {
            if (i !== d.regionIdx) return r;
            const poly = r.polygon.map((pt, vi) => (vi === d.vertexIdx ? [nx, ny] as [number, number] : pt));
            return { ...r, polygon: poly, bbox: computeSpixBBox(poly) };
          });
          return { ...prev, regions: nextRegs };
        });
        return;
      }

      if (d.kind === 'move' && d.regionIdx !== undefined && d.origPoly && activeSurface) {
        const W = activeSurface.image_width || 1000;
        const H = activeSurface.image_height || 1000;
        const dnx = dx / (cam.scale * W);
        const dny = dy / (cam.scale * H);
        const targetRegionIdx = d.regionIdx;
        const origPoly = d.origPoly;
        setEditDraft((prev) => {
          if (!prev) return prev;
          const nextRegs = prev.regions.map((r, i) => {
            if (i !== targetRegionIdx) return r;
            const poly = origPoly.map(([px, py]) => [
              Math.max(0, Math.min(1, Math.round((px + dnx) * 10000) / 10000)),
              Math.max(0, Math.min(1, Math.round((py + dny) * 10000) / 10000)),
            ] as [number, number]);
            return { ...r, polygon: poly, bbox: computeSpixBBox(poly) };
          });
          return { ...prev, regions: nextRegs };
        });
      }
    };

    const onPointerUp = () => {
      if (dragRef.current) {
        setIsPanning(false);
        window.setTimeout(() => {
          dragRef.current = null;
        }, 0);
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [activeSurface, cam.scale, clientToNormalized]);

  const handleZoomStep = (factor: number) => {
    const vp = viewportRef.current;
    if (!vp) return;
    const cx = vp.clientWidth / 2;
    const cy = vp.clientHeight / 2;
    setCam((prev) => {
      const nextScale = Math.max(0.15, Math.min(8, prev.scale * factor));
      const ratio = nextScale / prev.scale;
      return {
        scale: nextScale,
        x: cx - (cx - prev.x) * ratio,
        y: cy - (cy - prev.y) * ratio,
      };
    });
  };

  // Export generation
  const exportOutput = useMemo(() => {
    if (!exportOpen || !workingDoc) {
      return { text: '', filename: 'export.json', note: '', mime: 'application/json' };
    }
    if (exportFormat === 'w3c') {
      const data = exportW3CWebAnnotation(workingDoc);
      return {
        text: JSON.stringify(data, null, 2),
        filename: `${workingDoc.document_id}.w3c.jsonld`,
        note: t('spix.exportNote.w3c'),
        mime: 'application/ld+json',
      };
    }
    if (exportFormat === 'burrito') {
      const data = exportScriptureBurrito(workingDoc);
      return {
        text: JSON.stringify(data, null, 2),
        filename: `${workingDoc.document_id}.burrito-alignment.json`,
        note: t('spix.exportNote.burrito'),
        mime: 'application/json',
      };
    }
    if (exportFormat === 'tei') {
      const tei = exportTeiXml(workingDoc);
      return {
        text: tei,
        filename: `${workingDoc.document_id}.tei.xml`,
        note: t('spix.exportNote.tei'),
        mime: 'application/xml',
      };
    }
    const patch = prPatch ?? (originalDoc ? buildSpixPrPatch(workingDoc, originalDoc) : null);
    const editsCount = patch?.edits_count ?? 0;
    return {
      text: JSON.stringify(patch, null, 2),
      filename: `${workingDoc.document_id}.pr-patch.json`,
      note: editsCount
        ? t(editsCount === 1 ? 'spix.exportNote.patchOne' : 'spix.exportNote.patchMany', { n: editsCount })
        : t('spix.exportNote.patchEmpty'),
      mime: 'application/json',
    };
  }, [exportOpen, exportFormat, workingDoc, originalDoc, prPatch, t]);

  // Group visible words by verse_ref for reading strip
  const groupedVerses = useMemo(() => {
    const groups: Array<{ verseRef: string; words: SpixWord[] }> = [];
    const map = new Map<string, SpixWord[]>();
    for (const w of visibleWords) {
      let arr = map.get(w.verse_ref);
      if (!arr) {
        arr = [];
        map.set(w.verse_ref, arr);
        groups.push({ verseRef: w.verse_ref, words: arr });
      }
      arr.push(w);
    }
    return groups;
  }, [visibleWords]);

  // Surface polygons to render
  const surfaceWords = useMemo(() => {
    if (!workingDoc || !activeSurface) return [];
    const primarySid = workingDoc.surface?.surface_id ?? '';
    const list: Array<{ word: SpixWord; regions: SpixRegion[] }> = [];

    for (const rawWord of workingDoc.words) {
      const word = editMode === 'edit' && editDraft?.id === rawWord.id ? editDraft : rawWord;
      const regs = (word.regions || []).filter(
        (r) => (r.surface_id || primarySid) === activeSurface.surface_id,
      );
      if (regs.length) {
        list.push({ word, regions: regs });
      }
    }

    // Selected word drawn last so its stroke sits on top
    list.sort((a, b) => {
      if (a.word.id === activeWord?.id) return 1;
      if (b.word.id === activeWord?.id) return -1;
      return 0;
    });
    return list;
  }, [workingDoc, activeSurface, editMode, editDraft, activeWord?.id]);

  if (loading) {
    return (
      <div className="spix-loading-box" data-testid="spix-loading">
        <Loader2 size={16} className="bbox-spin" />
        <span>{t('spix.loading')}</span>
      </div>
    );
  }

  if (loadError || !workingDoc || !activeSurface) {
    return (
      <div className="spix-error-box" data-testid="spix-error">
        <AlertTriangle size={16} />
        <span>{loadError || t('spix.unavailable')}</span>
      </div>
    );
  }

  const imageUrl = resolveSpixSurfaceImageUrl(activeSurface);
  const W = activeSurface.image_width || 1000;
  const H = activeSurface.image_height || 1000;
  const editsCount = prPatch?.edits_count ?? 0;
  const activeStatus = activeWord?.provenance.status ?? 'auto_aligned';
  const activeExperts = activeWord?.provenance.experts;
  const activeParsedRef = activeWord ? parseSpixVerseRef(activeWord.verse_ref) : null;
  const activeBookId = activeParsedRef?.usfmBook ? usfmBookToBookId(activeParsedRef.usfmBook) : null;

  return (
    <div className="spix-workbench" data-testid="spix-workbench">
      {/* Top Strip: Witness Metadata + Primary Actions */}
      <div className="spix-top-strip">
        <div className="spix-top-meta">
          <span className="spix-witness-badge">
            <Sparkles size={11} aria-hidden="true" />
            <span>Scripture Pixels · v{workingDoc.schema_version}</span>
          </span>
          <strong className="spix-witness-name">{workingDoc.witness.name}</strong>
          <span className="spix-witness-sub" title={workingDoc.witness.shelfmark}>
            {activeSurface.folio} · {workingDoc.witness.date_range}
          </span>
        </div>

        <div className="spix-top-actions">
          {mode === 'drawer' && datasets.length > 1 && onChangeDataset && (
            <select
              className="select-archival"
              value={activeDatasetId}
              onChange={(e) => onChangeDataset(e.target.value)}
              aria-label={t('spix.selectWitness')}
              data-testid="spix-dataset-select"
            >
              {datasets.map((ds) => (
                <option key={ds.id} value={ds.id}>
                  {ds.witnessLabel} — {ds.scopeLabel}
                </option>
              ))}
            </select>
          )}

          {mode === 'verse' && onOpenFullDrawer && activeDescriptor && (
            <button
              type="button"
              className="btn-archival"
              data-testid="spix-open-full-drawer-btn"
              onClick={() =>
                onOpenFullDrawer(
                  activeDescriptor.id,
                  filterChapter ?? undefined,
                  filterVerse ?? undefined,
                )
              }
            >
              <Layers size={13} />
              <span>
                {activeDescriptor.isCompleteBook
                  ? t('spix.browseFull', {
                      book: localizeBookName(
                        activeDescriptor.bookId || activeDescriptor.bookName,
                        lang,
                      ),
                    })
                  : t('spix.openFolioExplorer')}
              </span>
            </button>
          )}

          <button
            type="button"
            className="btn-archival"
            data-testid="spix-open-export-btn"
            onClick={() => setExportOpen(true)}
          >
            <Download size={13} />
            <span>{t('spix.exportPatch')}</span>
            {editsCount > 0 && <span className="spix-edit-dot" title={t('spix.localEdits', { n: editsCount })} />}
          </button>
        </div>
      </div>

      {/* Main Two-Column Stage */}
      <div className={`spix-grid ${mode === 'drawer' ? 'is-drawer-mode' : ''}`}>
        {/* Left: Real Manuscript Scan + SVG Polygon Overlay */}
        <div className="spix-canvas-card">
          <div className="spix-canvas-toolbar">
            <div className="spix-seg-group" role="group" aria-label={t('spix.overlayVisibility')}>
              <button
                type="button"
                className={`spix-seg-btn ${overlayScope === 'verse' ? 'is-active' : ''}`}
                onClick={() => setOverlayScope('verse')}
                data-testid="spix-overlay-verse"
              >
                {t('spix.verse')}
              </button>
              <button
                type="button"
                className={`spix-seg-btn ${overlayScope === 'folio' ? 'is-active' : ''}`}
                onClick={() => setOverlayScope('folio')}
                data-testid="spix-overlay-folio"
              >
                {t('spix.allFolio')}
              </button>
              <button
                type="button"
                className={`spix-seg-btn ${overlayScope === 'off' ? 'is-active' : ''}`}
                onClick={() => setOverlayScope('off')}
                data-testid="spix-overlay-off"
              >
                {t('spix.hide')}
              </button>
            </div>

            <div className="spix-seg-group" role="group" aria-label={t('spix.canvasZoom')}>
              <button
                type="button"
                className="spix-seg-btn"
                onClick={() => handleZoomStep(0.8)}
                aria-label={t('spix.zoomOut')}
                title={t('spix.zoomOut')}
              >
                <ZoomOut size={13} />
              </button>
              <button
                type="button"
                className="spix-seg-btn"
                onClick={fitToCanvas}
                title={t('spix.fitTitle')}
              >
                <Maximize2 size={12} />
                <span>{t('spix.fit')}</span>
              </button>
              <button
                type="button"
                className="spix-seg-btn"
                onClick={() => activeWord?.regions?.length && focusRegions(activeWord.regions, 0.08)}
                disabled={!activeWord?.regions?.length}
                title={t('spix.focusTitle')}
              >
                <span>{t('spix.focus')}</span>
              </button>
              <button
                type="button"
                className="spix-seg-btn"
                onClick={() => handleZoomStep(1.25)}
                aria-label={t('spix.zoomIn')}
                title={t('spix.zoomIn')}
              >
                <ZoomIn size={13} />
              </button>
            </div>
          </div>

          <div
            ref={viewportRef}
            className={`spix-viewport${isPanning ? ' is-panning' : ''}${editMode === 'edit' ? ' is-editing' : ''}`}
            data-testid="spix-canvas-viewport"
            onPointerDown={handleViewportPointerDown}
            onWheel={(e) => {
              e.preventDefault();
              handleZoomStep(e.deltaY < 0 ? 1.12 : 0.89);
            }}
          >
            <div
              className="spix-transform-layer"
              style={{
                width: `${W}px`,
                height: `${H}px`,
                transform: `translate3d(${cam.x}px, ${cam.y}px, 0) scale(${cam.scale})`,
              }}
            >
              <div className="spix-manuscript-frame" style={{ width: `${W}px`, height: `${H}px` }}>
                <img
                  src={imageUrl}
                  alt={`${workingDoc.witness.name} — ${activeSurface.folio}`}
                  className="spix-manuscript-img"
                  draggable={false}
                />
                <svg
                  className="spix-polygon-svg"
                  viewBox={`0 0 ${W} ${H}`}
                  data-testid="spix-polygon-svg"
                >
                  {surfaceWords.map(({ word, regions }) => {
                    const isSelected = word.id === activeWord?.id;
                    const isHovered = word.id === hoveredWordId;
                    const status = word.provenance.status;
                    const isEditingThis = editMode === 'edit' && isSelected;

                    let visibilityClass = '';
                    if (overlayScope === 'off' && !isEditingThis) {
                      visibilityClass = 'is-hidden';
                    } else if (
                      overlayScope === 'verse' &&
                      activeWordVerseRef &&
                      word.verse_ref !== activeWordVerseRef &&
                      !isSelected
                    ) {
                      visibilityClass = 'is-dimmed';
                    } else if (
                      queueFilter === 'exceptions' &&
                      !isSpixExceptionWord(word) &&
                      !isSelected &&
                      !isHovered
                    ) {
                      visibilityClass = 'is-dimmed';
                    }

                    return (
                      <React.Fragment key={word.id}>
                        {regions.length > 1 && (isSelected || isHovered) &&
                          regions.slice(0, -1).map((r1, i) => {
                            const r2 = regions[i + 1];
                            const b1 = r1.bbox || computeSpixBBox(r1.polygon);
                            const b2 = r2.bbox || computeSpixBBox(r2.polygon);
                            const x1 = (b1[0] + b1[2] / 2) * W;
                            const y1 = (b1[1] + b1[3] / 2) * H;
                            const x2 = (b2[0] + b2[2] / 2) * W;
                            const y2 = (b2[1] + b2[3] / 2) * H;
                            const cx = (x1 + x2) / 2;
                            const cy = Math.min(y1, y2) - 18;
                            return (
                              <path
                                key={`conn-${word.id}-${i}`}
                                d={`M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`}
                                className="spix-split-connector"
                              />
                            );
                          })}

                        {regions.map((region, rIdx) => {
                          if (!region.polygon || region.polygon.length < 3) return null;
                          const pts = region.polygon
                            .map(([px, py]) => `${(px * W).toFixed(1)},${(py * H).toFixed(1)}`)
                            .join(' ');
                          const cls = [
                            'spix-poly',
                            visibilityClass,
                            isHovered ? 'is-hovered' : '',
                            isSelected ? 'is-selected' : '',
                            isEditingThis ? 'is-editing' : '',
                          ]
                            .filter(Boolean)
                            .join(' ');

                          return (
                            <polygon
                              key={`${word.id}-r${rIdx}`}
                              points={pts}
                              className={cls}
                              data-word-id={word.id}
                              data-region-idx={rIdx}
                              data-status={status}
                              data-testid={
                                isSelected && rIdx === 0 ? 'spix-active-polygon' : undefined
                              }
                              onMouseEnter={() => setHoveredWordId(word.id)}
                              onMouseLeave={() =>
                                setHoveredWordId((prev) => (prev === word.id ? null : prev))
                              }
                              onClick={(e) => {
                                if (dragRef.current?.moved) return;
                                e.stopPropagation();
                                selectWord(word, { focus: false });
                              }}
                            />
                          );
                        })}
                      </React.Fragment>
                    );
                  })}

                  {/* Vertex & Edge Midpoint Handles when editing active word */}
                  {editMode === 'edit' &&
                    editDraft?.regions.map((region, rIdx) => {
                      if (
                        (region.surface_id || workingDoc.surface.surface_id) !==
                        activeSurface.surface_id
                      ) {
                        return null;
                      }
                      const poly = region.polygon || [];
                      if (poly.length < 3) return null;
                      const vRadius = Math.max(4.5, 6 / Math.max(0.5, cam.scale));
                      const mRadius = Math.max(3, 4 / Math.max(0.5, cam.scale));
                      return (
                        <React.Fragment key={`handles-${rIdx}`}>
                          {poly.map((p1, i) => {
                            const p2 = poly[(i + 1) % poly.length];
                            const mx = ((p1[0] + p2[0]) / 2) * W;
                            const my = ((p1[1] + p2[1]) / 2) * H;
                            return (
                              <circle
                                key={`mid-${rIdx}-${i}`}
                                cx={mx}
                                cy={my}
                                r={mRadius}
                                className="spix-edit-midpoint"
                                data-region-idx={rIdx}
                                data-insert-idx={i + 1}
                              >
                                <title>{t('spix.addVertex')}</title>
                              </circle>
                            );
                          })}
                          {poly.map((pt, vIdx) => (
                            <circle
                              key={`vtx-${rIdx}-${vIdx}`}
                              cx={pt[0] * W}
                              cy={pt[1] * H}
                              r={vRadius}
                              className="spix-edit-vertex"
                              data-region-idx={rIdx}
                              data-vertex-idx={vIdx}
                            />
                          ))}
                        </React.Fragment>
                      );
                    })}
                </svg>
              </div>
            </div>

            <div className="spix-canvas-hud">
              <span className="spix-hud-pill">
                {activeSurface.folio} · {t('spix.inkTokens', { n: surfaceWords.length })}
              </span>
              <span className="spix-hud-pill">
                {Math.round(cam.scale * 100)}%
              </span>
            </div>
          </div>

          {editMode === 'edit' && (
            <div className="spix-edit-banner" data-testid="spix-edit-banner">
              <span>
                {t('spix.dragHint')}{' '}
                <strong>{activeWord?.diplomatic_text}</strong>.
              </span>
              <button
                type="button"
                className="btn-archival"
                style={{ padding: '4px 9px', fontSize: '0.75rem' }}
                onClick={handleAddSplitRegion}
              >
                <Plus size={12} />
                <span>{t('spix.splitRegion')}</span>
              </button>
            </div>
          )}

          <div className="spix-caption-row">
            <span>{activeSurface.copyright_note}</span>
            {activeDescriptor && onOpenManuscriptRecord && (
              <button
                type="button"
                className="vsf-inline-text-btn"
                onClick={() => onOpenManuscriptRecord(activeDescriptor.sourcesManuscriptId)}
              >
                {t('spix.msRecord')}
              </button>
            )}
          </div>
        </div>

        {/* Right: Navigation (in drawer), Word Tokens Strip & Word Inspector */}
        <div className="spix-inspector-col">
          {/* Reading Tokens & (for Drawer) Book Chapter / Folio / Exceptions Queue */}
          <div className="spix-panel">
            {mode === 'drawer' && (chaptersInDoc.length > 1 || surfaces.length > 1) && (
              <div className="spix-book-nav">
                <div className="spix-book-nav-row">
                  {chaptersInDoc.length > 1 && (
                    <div className="spix-chapter-pills" role="group" aria-label={t('spix.bookChapters')}>
                      {chaptersInDoc.map((ch) => {
                        const isCur = activeParsedRef?.chapter === ch.chapter;
                        return (
                          <button
                            key={ch.chapter}
                            type="button"
                            className={`spix-ch-pill ${isCur ? 'is-active' : ''}`}
                            data-testid={`spix-drawer-ch-${ch.chapter}`}
                            onClick={() => handleJumpChapter(ch.chapter)}
                          >
                            {t('spix.ch', { n: ch.chapter })}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {surfaces.length > 1 && (
                    <select
                      className="spix-folio-select"
                      value={activeSurfaceId}
                      onChange={(e) => handleJumpFolio(e.target.value)}
                      aria-label={t('spix.selectFolio')}
                      data-testid="spix-folio-select"
                    >
                      {surfaces.map((s) => {
                        const concise = s.folio.replace(/\s*\(canvas\s+([^)]+)\)/i, ' · $1');
                        return (
                          <option key={s.surface_id} value={s.surface_id}>
                            {concise}
                          </option>
                        );
                      })}
                    </select>
                  )}
                </div>

                <div className="spix-queue-bar">
                  <div className="spix-seg-group" role="group" aria-label={t('spix.queueFilter')}>
                    <button
                      type="button"
                      className={`spix-seg-btn ${queueFilter === 'all' ? 'is-active' : ''}`}
                      onClick={() => setQueueFilter('all')}
                    >
                      {t('spix.all', { n: workingDoc.words.length })}
                    </button>
                    <button
                      type="button"
                      className={`spix-seg-btn ${queueFilter === 'exceptions' ? 'is-active' : ''}`}
                      onClick={() => setQueueFilter('exceptions')}
                      data-testid="spix-filter-exceptions"
                    >
                      {t('spix.exceptions', { n: exceptionWords.length })}
                    </button>
                  </div>

                  <input
                    type="search"
                    className="spix-search-input"
                    placeholder={t('spix.filterPlaceholder')}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    aria-label={t('spix.filterAria')}
                  />

                  {exceptionWords.length > 0 && (
                    <div style={{ display: 'inline-flex', gap: 4 }}>
                      <button
                        type="button"
                        className="btn-archival"
                        style={{ padding: '4px 7px', fontSize: '0.73rem' }}
                        onClick={() => handleStepException(-1)}
                        title={t('spix.prevException')}
                        aria-label={t('spix.prevException')}
                      >
                        <ChevronLeft size={13} />
                      </button>
                      <button
                        type="button"
                        className="btn-archival"
                        style={{ padding: '4px 7px', fontSize: '0.73rem' }}
                        onClick={() => handleStepException(1)}
                        title={t('spix.nextException')}
                        aria-label={t('spix.nextException')}
                        data-testid="spix-next-exception-btn"
                      >
                        <ChevronRight size={13} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div
              ref={readingScrollRef}
              className={`spix-reading-scroll ${mode === 'drawer' ? 'is-drawer-tall' : ''}`}
              data-testid="spix-reading-tokens"
            >
              {groupedVerses.length === 0 ? (
                <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)', padding: '8px 0' }}>
                  {t('spix.noTokens')}
                </div>
              ) : (
                groupedVerses.map((group) => (
                  <div key={group.verseRef} className="spix-verse-group">
                    <div className="spix-verse-ref-label">{group.verseRef}</div>
                    <div className="spix-tokens-flow" dir={isRtl ? 'rtl' : 'ltr'}>
                      {group.words.map((w) => {
                        const isSelected = w.id === activeWord?.id;
                        const isHovered = w.id === hoveredWordId;
                        return (
                          <button
                            key={w.id}
                            type="button"
                            data-spix-word-id={w.id}
                            data-testid={isSelected ? 'spix-selected-token' : undefined}
                            className={`spix-token-btn${isSelected ? ' is-selected' : ''}${isHovered ? ' is-hovered' : ''}`}
                            onMouseEnter={() => setHoveredWordId(w.id)}
                            onMouseLeave={() =>
                              setHoveredWordId((prev) => (prev === w.id ? null : prev))
                            }
                            onClick={() => selectWord(w, { focus: true })}
                            title={`${w.verse_ref} · ${lbl('status', w.provenance.status, SPIX_STATUS_LABELS[w.provenance.status] || w.provenance.status)}`}
                          >
                            <span className="spix-status-dot" data-status={w.provenance.status} />
                            <span className={`spix-token-script ${isRtl ? 'is-hebrew' : 'is-greek'}`}>
                              {w.diplomatic_text || w.normalized_text || '—'}
                            </span>
                            {w.gloss_en && <span className="spix-token-gloss">{w.gloss_en}</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Active Word Inspector + Verification Flywheel */}
          {activeWord && (
            <div className="spix-panel" data-testid="spix-word-inspector">
              <div className="spix-word-head">
                <div>
                  <div className="eyebrow" style={{ fontSize: '0.67rem' }}>
                    {activeWord.verse_ref} · {t('spix.token', { id: activeWord.id })}
                  </div>
                  <div className={`spix-word-diplomatic ${isRtl ? 'is-hebrew' : 'is-greek'}`}>
                    {activeWord.diplomatic_text || t('spix.lacunaOmitted')}
                  </div>
                </div>
                <span className="spix-status-pill" data-status={activeStatus} data-testid="spix-word-status">
                  <span className="spix-status-dot" data-status={activeStatus} />
                  <span>{lbl('status', activeStatus, SPIX_STATUS_LABELS[activeStatus] || activeStatus)}</span>
                </span>
              </div>

              <div className="spix-meta-grid">
                <div className="spix-meta-item">
                  <span className="spix-meta-label">{t('spix.normGloss')}</span>
                  <span className="spix-meta-val" title={`${activeWord.normalized_text} — ${activeWord.gloss_en || ''}`}>
                    {activeWord.normalized_text || '—'}
                    {activeWord.gloss_en ? ` · “${activeWord.gloss_en}”` : ''}
                  </span>
                </div>
                <div className="spix-meta-item">
                  <span className="spix-meta-label">MACULA ID</span>
                  <span className="spix-meta-val is-mono" data-testid="spix-macula-id">
                    {activeWord.canonical_word_ids.length
                      ? activeWord.canonical_word_ids.join(', ')
                      : t('spix.witnessOnly')}
                  </span>
                </div>
                <div className="spix-meta-item">
                  <span className="spix-meta-label">{t('spix.strongsLemma')}</span>
                  <span className="spix-meta-val is-mono">
                    {[activeWord.strongs, activeWord.lemma].filter(Boolean).join(' · ') || '—'}
                  </span>
                </div>
                <div className="spix-meta-item">
                  <span className="spix-meta-label">{t('spix.relationHand')}</span>
                  <span className="spix-meta-val">
                    {activeWord.relation} · {activeWord.scribe_hand}
                  </span>
                </div>
              </div>

              {activeWord.textual_criticism && (
                <div
                  data-testid="spix-tc-apparatus"
                  style={{
                    margin: '6px 0',
                    padding: '8px 10px',
                    borderRadius: 6,
                    border: '1px solid var(--border-subtle, rgba(120,90,45,0.28))',
                    background: 'var(--bg-elevated, rgba(190,150,70,0.08))',
                    fontSize: '0.76rem',
                    lineHeight: 1.45,
                  }}
                >
                  <div style={{ fontWeight: 600, marginBottom: 3, color: 'var(--ink-primary)' }}>
                    {t('spix.tcApparatus')} ·{' '}
                    {activeWord.textual_criticism.apparatus_category?.replace(/_/g, ' ') || t('spix.witnessNote')}
                  </div>
                  {activeWord.textual_criticism.critical_base && (
                    <div>
                      <strong>{t('spix.criticalBase')}</strong> {activeWord.textual_criticism.critical_base}
                      {' · '}
                      <strong>{t('spix.witnessB')}</strong>{' '}
                      {activeWord.textual_criticism.witness_firsthand || t('spix.omitted')}
                    </div>
                  )}
                  {activeWord.textual_criticism.corrector_readings &&
                    activeWord.textual_criticism.corrector_readings.length > 0 && (
                      <div>
                        <strong>{t('spix.corrector')}</strong>{' '}
                        {activeWord.textual_criticism.corrector_readings
                          .map((c) => `${c.hand} → ${c.text}`)
                          .join(' · ')}
                      </div>
                    )}
                  {activeWord.textual_criticism.scholarly_note && (
                    <div style={{ marginTop: 3, color: 'var(--ink-secondary)' }}>
                      {activeWord.textual_criticism.scholarly_note}
                    </div>
                  )}
                  {activeWord.textual_criticism.source && (
                    <div style={{ marginTop: 2, fontSize: '0.68rem', opacity: 0.78 }}>
                      {t('spix.source', { s: activeWord.textual_criticism.source })}
                    </div>
                  )}
                </div>
              )}

              {activeWord.notes &&
                activeWord.notes !== activeWord.textual_criticism?.scholarly_note && (
                  <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
                    {activeWord.notes}
                  </p>
                )}

              {/* Collapsible MoE Expert Audit (collapsed by default per UX P4) */}
              {activeExperts && (
                <details className="spix-moe-details" data-testid="spix-moe-audit">
                  <summary className="spix-moe-summary">
                    <span>{t('spix.moeAudit')}</span>
                    {activeExperts.consensus_tier && (
                      <span className="spix-moe-tier">
                        {lbl('tier', activeExperts.consensus_tier, SPIX_TIER_LABELS[activeExperts.consensus_tier] ||
                          activeExperts.consensus_tier)}
                      </span>
                    )}
                  </summary>
                  <div className="spix-moe-body">
                    <dl className="spix-moe-dl">
                      {activeExperts.layout_snr !== undefined && (
                        <>
                          <dt>{t('spix.expert1')}</dt>
                          <dd>
                            {activeExperts.layout_snr <= 1
                              ? `${Math.round(activeExperts.layout_snr * 100)}% ${t('spix.inkSnr')}`
                              : `${activeExperts.layout_snr.toFixed(1)} ${t('spix.inkSnr')}`}
                          </dd>
                        </>
                      )}
                      {(activeExperts.aligner_method || activeExperts.aligner_score !== undefined) && (
                        <>
                          <dt>{t('spix.expert2')}</dt>
                          <dd className="font-mono" style={{ fontSize: '0.72rem' }}>
                            {activeExperts.aligner_method || activeWord.provenance.method} (
                            {Math.round(
                              (activeExperts.aligner_score ?? activeWord.provenance.confidence) *
                                100,
                            )}
                            %)
                          </dd>
                        </>
                      )}
                      {activeExperts.vlm_blind_text !== undefined && (
                        <>
                          <dt>{t('spix.expert3')}</dt>
                          <dd>
                            {activeExperts.vlm_blind_text || '—'}
                            {activeExperts.vlm_edit_distance != null
                              ? ` · ${t('spix.dist', { n: activeExperts.vlm_edit_distance })}`
                              : ''}
                            {activeExperts.vlm_damage_flag ? ` · ${t('spix.damageFlag')}` : ''}
                          </dd>
                        </>
                      )}
                      {activeExperts.judge_verdict && (
                        <>
                          <dt>{t('spix.expert4')}</dt>
                          <dd>
                            <strong>
                              {lbl('verdict', activeExperts.judge_verdict, SPIX_JUDGE_VERDICT_LABELS[activeExperts.judge_verdict] ||
                                activeExperts.judge_verdict)}
                            </strong>
                          </dd>
                        </>
                      )}
                      {activeExperts.paleography_resolution && (
                        <>
                          <dt>{t('spix.paleoTc')}</dt>
                          <dd>
                            <strong>{activeExperts.paleography_resolution.replace(/_/g, ' ')}</strong>
                          </dd>
                        </>
                      )}
                    </dl>
                    {activeExperts.judge_rationale && (
                      <div className="spix-moe-rationale">{activeExperts.judge_rationale}</div>
                    )}
                  </div>
                </details>
              )}

              {/* Verification Flywheel Controls */}
              {editMode === 'inspect' && (
                <div className="spix-actions-row">
                  {cleanLinePeers.length > 0 && (
                    <button
                      type="button"
                      className="btn-archival spix-btn-approve"
                      data-testid="spix-approve-line-btn"
                      onClick={handleApproveCleanLine}
                    >
                      <CheckCircle2 size={13} />
                      <span>{t('spix.approveLine', { n: cleanLinePeers.length })}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    className="btn-archival"
                    data-testid="spix-verify-adjust-btn"
                    onClick={handleEnterEdit}
                  >
                    <Edit3 size={13} />
                    <span>{t('spix.verifyAdjust')}</span>
                  </button>

                  <button
                    type="button"
                    className="btn-archival spix-btn-flag"
                    data-testid="spix-flag-btn"
                    onClick={handleEnterFlag}
                  >
                    <Flag size={13} />
                    <span>{t('spix.cantMatch')}</span>
                  </button>

                  {mode === 'drawer' &&
                    onOpenVerseInStudy &&
                    activeBookId &&
                    activeParsedRef?.chapter != null &&
                    activeParsedRef?.verse != null &&
                    activeDescriptor && (
                      <button
                        type="button"
                        className="btn-archival"
                        style={{ marginLeft: 'auto' }}
                        data-testid="spix-open-in-study-btn"
                        onClick={() =>
                          onOpenVerseInStudy(
                            activeBookId,
                            activeParsedRef.chapter!,
                            activeParsedRef.verse!,
                            activeDescriptor.sourcesManuscriptId,
                            activeWord.strongs || activeWord.diplomatic_text,
                          )
                        }
                      >
                        <span>{t('spix.openStudy')}</span>
                        <ArrowUpRight size={13} />
                      </button>
                    )}
                </div>
              )}

              {/* Edit Polygon Sub-Panel */}
              {editMode === 'edit' && editDraft && (
                <div className="spix-form-panel" data-testid="spix-edit-form">
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {editDraft.regions.map((r, idx) => (
                      <div
                        key={`reg-row-${idx}`}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          fontSize: '0.73rem',
                          fontFamily: 'var(--font-mono)',
                          color: idx === activeRegionIdx ? '#6b4c12' : 'var(--ink-secondary)',
                        }}
                      >
                        <span>
                          {t('spix.region', { n: idx + 1, l: (r.line_index ?? 0) + 1 })} [
                          {(r.bbox || computeSpixBBox(r.polygon)).map((n) => n.toFixed(3)).join(', ')}]
                        </span>
                        {editDraft.regions.length > 1 && (
                          <button
                            type="button"
                            className="vsf-inline-text-btn"
                            onClick={() => handleRemoveRegion(idx)}
                          >
                            {t('spix.remove')}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="spix-form-grid">
                    <label className="spix-field">
                      <span>{t('spix.scribeHand')}</span>
                      <select
                        value={editDraft.scribe_hand}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, scribe_hand: e.target.value })
                        }
                      >
                        {SPIX_SCRIBE_HANDS.map((h) => (
                          <option key={h.value} value={h.value}>
                            {lbl('hand', h.value, h.label)}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="spix-field">
                      <span>{t('spix.relation')}</span>
                      <select
                        value={editDraft.relation}
                        onChange={(e) => setEditDraft({ ...editDraft, relation: e.target.value })}
                      >
                        {SPIX_RELATIONS.map((rel) => (
                          <option key={rel.value} value={rel.value}>
                            {lbl('relation', rel.value, rel.label)}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="spix-field is-full">
                      <span>{t('spix.reviewerNote')}</span>
                      <input
                        type="text"
                        value={editDraft.notes || ''}
                        onChange={(e) => setEditDraft({ ...editDraft, notes: e.target.value })}
                        placeholder={t('spix.reviewerPlaceholder')}
                      />
                    </label>
                  </div>

                  <div className="spix-actions-row">
                    <button
                      type="button"
                      className="btn-archival btn-archival-primary"
                      data-testid="spix-confirm-verified-btn"
                      onClick={handleConfirmVerified}
                    >
                      <Check size={13} />
                      <span>{t('spix.confirmVerified')}</span>
                    </button>
                    <button
                      type="button"
                      className="btn-archival"
                      onClick={() => {
                        setEditMode('inspect');
                        setEditDraft(null);
                      }}
                    >
                      {t('spix.cancel')}
                    </button>
                  </div>
                </div>
              )}

              {/* Flag Escape Hatch Sub-Panel */}
              {editMode === 'flag' && (
                <div className="spix-form-panel" data-testid="spix-flag-form">
                  <div className="spix-form-grid">
                    <label className="spix-field is-full">
                      <span>{t('spix.whyCant')}</span>
                      <select
                        value={flagReason}
                        onChange={(e) => setFlagReason(e.target.value as SpixFlagReason)}
                        data-testid="spix-flag-reason-select"
                      >
                        {SPIX_FLAG_REASONS.map((fr) => (
                          <option key={fr.value} value={fr.value}>
                            {lbl('flag', fr.value, fr.label)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="spix-field is-full">
                      <span>{t('spix.paleoNote')}</span>
                      <input
                        type="text"
                        value={flagNote}
                        onChange={(e) => setFlagNote(e.target.value)}
                        placeholder={t('spix.paleoPlaceholder')}
                      />
                    </label>
                  </div>
                  <div className="spix-actions-row">
                    <button
                      type="button"
                      className="btn-archival spix-btn-flag"
                      data-testid="spix-submit-flag-btn"
                      onClick={handleSubmitFlag}
                    >
                      <Flag size={13} />
                      <span>{t('spix.submitFlag')}</span>
                    </button>
                    <button
                      type="button"
                      className="btn-archival"
                      onClick={() => setEditMode('inspect')}
                    >
                      {t('spix.cancel')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {toast && (
            <div className="spix-toast" role="status" data-testid="spix-toast">
              <span>{toast.message}</span>
              {toast.undoItems && (
                <button
                  type="button"
                  className="spix-toast-undo"
                  data-testid="spix-toast-undo-btn"
                  onClick={handleUndoApprove}
                >
                  {t('spix.undo')}
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Export & PR Patch Modal (Portaled to document.body per UX P5) */}
      {exportOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="spix-export-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={t('spix.exportDialog')}
            data-testid="spix-export-modal"
            onClick={(e) => {
              if (e.target === e.currentTarget) setExportOpen(false);
            }}
          >
            <div className="spix-export-panel" onClick={(e) => e.stopPropagation()}>
              <div className="spix-drawer-header">
                <div>
                  <div className="eyebrow">{t('spix.exportEyebrow')}</div>
                  <h3 className="font-serif" style={{ margin: '2px 0 0', fontSize: '1.35rem', fontWeight: 600 }}>
                    {t('spix.exportTitle', { name: workingDoc.witness.name })}
                  </h3>
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setExportOpen(false)}
                  aria-label={t('spix.closeExport')}
                  data-testid="spix-export-close-btn"
                >
                  <X size={17} />
                </button>
              </div>

              <div className="spix-export-body">
                <div className="spix-seg-group" role="tablist" aria-label={t('spix.exportFormat')}>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={exportFormat === 'w3c'}
                    className={`spix-seg-btn ${exportFormat === 'w3c' ? 'is-active' : ''}`}
                    onClick={() => setExportFormat('w3c')}
                    data-testid="spix-export-tab-w3c"
                  >
                    W3C JSON-LD
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={exportFormat === 'burrito'}
                    className={`spix-seg-btn ${exportFormat === 'burrito' ? 'is-active' : ''}`}
                    onClick={() => setExportFormat('burrito')}
                    data-testid="spix-export-tab-burrito"
                  >
                    Scripture Burrito
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={exportFormat === 'tei'}
                    className={`spix-seg-btn ${exportFormat === 'tei' ? 'is-active' : ''}`}
                    onClick={() => setExportFormat('tei')}
                    data-testid="spix-export-tab-tei"
                  >
                    TEI P5 XML
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={exportFormat === 'patch'}
                    className={`spix-seg-btn ${exportFormat === 'patch' ? 'is-active' : ''}`}
                    onClick={() => setExportFormat('patch')}
                    data-testid="spix-export-tab-patch"
                  >
                    {t('spix.ghPatch', { n: editsCount })}
                  </button>
                </div>

                <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                  {exportOutput.note}
                </div>

                <pre className="spix-export-code" data-testid="spix-export-code">
                  {exportOutput.text.slice(0, 12000)}
                  {exportOutput.text.length > 12000
                    ? `\n\n… (${(exportOutput.text.length / 1024).toFixed(1)} KB ${t('spix.truncNote')})`
                    : ''}
                </pre>

                <div className="spix-actions-row">
                  <button
                    type="button"
                    className="btn-archival"
                    data-testid="spix-export-copy-btn"
                    onClick={() => {
                      navigator.clipboard?.writeText(exportOutput.text).then(() => {
                        setCopiedExport(true);
                        window.setTimeout(() => setCopiedExport(false), 1800);
                      });
                    }}
                  >
                    {copiedExport ? <Check size={13} /> : <Copy size={13} />}
                    <span>{copiedExport ? t('spix.copied') : t('spix.copy')}</span>
                  </button>

                  <button
                    type="button"
                    className="btn-archival btn-archival-primary"
                    data-testid="spix-export-download-btn"
                    onClick={() =>
                      downloadExport(exportOutput.filename, exportOutput.text, exportOutput.mime)
                    }
                  >
                    <Download size={13} />
                    <span>{t('spix.download', { f: exportOutput.filename })}</span>
                  </button>

                  <a
                    href={`${SPIX_REPO_URL}/pulls`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-archival"
                    style={{ textDecoration: 'none' }}
                    data-testid="spix-contribute-pr-link"
                  >
                    <span>{t('spix.contributePr')}</span>
                    <ExternalLink size={13} />
                  </a>

                  {editsCount > 0 && (
                    <button
                      type="button"
                      className="btn-archival"
                      style={{ marginLeft: 'auto' }}
                      onClick={handleResetEdits}
                    >
                      <RotateCcw size={13} />
                      <span>{t('spix.resetEdits')}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
};
