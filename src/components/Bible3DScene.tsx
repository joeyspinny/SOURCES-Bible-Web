import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLanguage } from '../i18n';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { ArrowDown, ArrowRight, ChevronDown, Compass, RotateCcw, Table2, X } from 'lucide-react';
import type { BookAnalysis, Manuscript, ManuscriptTradition } from '../types/bible';
import {
  TRADITION_GUIDES,
  TRADITION_META,
  getCollectionById,
  getCollectionsForTradition,
  getTraditionColor,
} from '../constants/traditions';
import { localizeTestament, localizeTradition } from '../i18n/bibleBooks';
import { getBookBindingPalette } from '../constants/bookBindings';
import { getOrCreateBookGoldTextures } from '../utils/bookBindingTextures';
import '../styles/bible3d.css';
import '../styles/traditionGuide.css';

export interface Bible3DSceneProps {
  books: BookAnalysis[];
  manuscripts: Manuscript[];
  selectedBookId: string | null;
  hoveredBookId: string | null;
  testamentFilter: 'ALL' | 'OT' | 'NT';
  searchQuery: string;
  onSelectBook: (bookId: string | null) => void;
  onHoverBook: (bookId: string | null) => void;
  onEnterBook: (bookId: string) => void;
  selectedTradition?: ManuscriptTradition | null;
  onSelectTradition?: (tradition: ManuscriptTradition | null) => void;
  selectedCollectionId?: string | null;
  onSelectCollection?: (collectionId: string | null) => void;
  onZoomIntoBook?: (bookId: string) => void;
  isDivingIntoBook?: boolean;
  exploreMode?: 'visual' | 'table';
  onChangeExploreMode?: (mode: 'visual' | 'table') => void;
  paused?: boolean;
  tourHighlightBookId?: string | null;
  heatmapCounts?: Record<string, number> | null;
  heatmapLabel?: string | null;
  heatmapMode?: string | null;
  onClearHeatmap?: () => void;
  onOpenXRayBook?: (bookId: string) => void;
}

type LayoutMode = 'canonical' | 'chronological';
type ColorMode = 'primary_tradition' | 'median_age';
type MonolithArchetype = 'scroll' | 'twin_scroll' | 'silver_amulet' | 'codex' | 'papyrus_codex';

interface MonolithDef {
  tradition: ManuscriptTradition;
  label: string;
  shortLabel: string;
  era: string;
  archetype: MonolithArchetype;
  position: THREE.Vector3;
  baseRotY: number;
}

interface BookVisualEntry {
  book: BookAnalysis;
  group: THREE.Group;
  spineMesh: THREE.Mesh;
  pagesMesh: THREE.Mesh;
  inlayMesh: THREE.Mesh;
  plinthMesh: THREE.Mesh;
  spineMat: THREE.MeshStandardMaterial;
  ribMat: THREE.MeshStandardMaterial;
  headbandMat: THREE.MeshStandardMaterial;
  pageMat: THREE.MeshStandardMaterial;
  inlayMat: THREE.MeshStandardMaterial;
  spineGoldMat: THREE.MeshStandardMaterial;
  coverGoldMat: THREE.MeshStandardMaterial;
  plinthMat: THREE.MeshBasicMaterial;
  goldLoaded: boolean;
  width: number;
  height: number;
  depth: number;
  currentPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  currentRotY: number;
  targetRotY: number;
  currentLift: number;
  currentScaleX: number;
  currentScaleY: number;
  currentScaleZ: number;
  currentColor: THREE.Color;
  targetColor: THREE.Color;
  currentOpacity: number;
  targetOpacity: number;
  targetEmissive: number;
  isFilteredOut: boolean;
}

interface FlowArcEntry {
  tubeMesh: THREE.Mesh;
  beadMesh: THREE.Mesh;
  curve: THREE.CatmullRomCurve3;
  speed: number;
  phase: number;
  baseOpacity: number;
}

interface TooltipState {
  bookId: string;
  x: number;
  y: number;
}

interface TraditionTooltipState {
  tradition: ManuscriptTradition;
  x: number;
  y: number;
}

const ARC_CENTER_Z = 4.5;
const CANONICAL_RADIUS = 14.8;
const CHRONO_CENTER_Z = 7.5;
const CHRONO_RADIUS = 18.0;
const MONOLITH_RADIUS = 19.8;

const DEFAULT_CAMERA_POS = new THREE.Vector3(0, 10.6, 19.8);
const DEFAULT_CAMERA_TARGET = new THREE.Vector3(0, 2.1, -4.5);

const MONOLITH_DEFS: Array<{
  tradition: ManuscriptTradition;
  label: string;
  shortLabel: string;
  era: string;
  archetype: MonolithArchetype;
}> = [
  {
    tradition: 'pre_dss_hebrew',
    label: 'Pre-DSS Hebrew',
    shortLabel: 'Pre-DSS',
    era: 'c. 600–150 BCE',
    archetype: 'silver_amulet',
  },
  {
    tradition: 'dead_sea_scrolls',
    label: 'Dead Sea Scrolls',
    shortLabel: 'DSS',
    era: '3rd c. BCE–1st c. CE',
    archetype: 'scroll',
  },
  {
    tradition: 'samaritan_pentateuch',
    label: 'Samaritan Pentateuch',
    shortLabel: 'SP',
    era: 'Paleo-Hebrew',
    archetype: 'twin_scroll',
  },
  {
    tradition: 'septuagint',
    label: 'Septuagint (LXX)',
    shortLabel: 'LXX',
    era: '3rd c. BCE–4th c. CE',
    archetype: 'scroll',
  },
  {
    tradition: 'masoretic',
    label: 'Masoretic Text',
    shortLabel: 'MT',
    era: '9th–11th c. CE',
    archetype: 'codex',
  },
  {
    tradition: 'syriac_peshitta',
    label: 'Syriac Peshitta',
    shortLabel: 'Syriac',
    era: '464 CE–7th c.',
    archetype: 'codex',
  },
  {
    tradition: 'latin_vulgate',
    label: 'Latin Vulgate',
    shortLabel: 'Vulgate',
    era: '4th–8th c. CE',
    archetype: 'codex',
  },
  {
    tradition: 'nt_papyri',
    label: 'Early NT Papyri',
    shortLabel: 'Papyri',
    era: '2nd–4th c. CE',
    archetype: 'papyrus_codex',
  },
  {
    tradition: 'alexandrian_uncials',
    label: 'Alexandrian Uncials',
    shortLabel: 'Uncials',
    era: '4th–5th c. CE',
    archetype: 'codex',
  },
  {
    tradition: 'byzantine_western',
    label: 'Byzantine & Western',
    shortLabel: 'Byz/West',
    era: '5th–15th c. CE',
    archetype: 'codex',
  },
];

const MONOLITHS: MonolithDef[] = MONOLITH_DEFS.map((def, idx) => {
  const angle = -0.88 + (idx / (MONOLITH_DEFS.length - 1)) * 1.76;
  const x = MONOLITH_RADIUS * Math.sin(angle);
  const z = ARC_CENTER_Z - MONOLITH_RADIUS * Math.cos(angle);
  const y = 6.05 + (idx % 2 === 0 ? 0.38 : -0.24);
  const baseRotY = Math.atan2(-x, ARC_CENTER_Z - z);
  return {
    ...def,
    position: new THREE.Vector3(x, y, z),
    baseRotY,
  };
});

const MONOLITH_BY_TRADITION = new Map<ManuscriptTradition, MonolithDef>(
  MONOLITHS.map((m) => [m.tradition, m])
);

function getDominantTradition(book: BookAnalysis): ManuscriptTradition | undefined {
  const nonAssumption = book.sourcePercentages.find(
    (s) => s.tradition !== 'editorial_assumption'
  );
  const candidate = nonAssumption?.tradition ?? book.sourcePercentages[0]?.tradition;
  if (candidate && candidate !== 'editorial_assumption') {
    return candidate;
  }
  return book.witnessCoveragePercentages[0]?.tradition;
}

function getBookTraditionConnection(
  book: BookAnalysis,
  tradition: ManuscriptTradition,
  manuscriptsById: Record<string, Manuscript>,
  allowedMsIds?: Set<string> | null
): { connected: boolean; weight: number; isSecondary: boolean } {
  if (allowedMsIds) {
    const intersectsCollection = book.manuscriptIds.some((id) => allowedMsIds.has(id));
    if (!intersectsCollection) {
      return { connected: false, weight: 0, isSecondary: false };
    }
  }
  const sourceItem = book.sourcePercentages.find(
    (s) => s.tradition === tradition && s.percentage > 0
  );
  if (sourceItem) {
    return { connected: true, weight: sourceItem.percentage, isSecondary: false };
  }
  const witnessItem = book.witnessCoveragePercentages.find(
    (w) => w.tradition === tradition && w.percentage > 0
  );
  if (witnessItem) {
    return { connected: true, weight: witnessItem.percentage * 0.4, isSecondary: true };
  }
  if (
    (tradition === 'pre_dss_hebrew' || Boolean(allowedMsIds)) &&
    book.manuscriptIds.some((id) => manuscriptsById[id]?.tradition === tradition)
  ) {
    return { connected: true, weight: 28, isSecondary: true };
  }
  return { connected: false, weight: 0, isSecondary: false };
}

function computeCanonicalPlacement(book: BookAnalysis): { pos: THREE.Vector3; rotY: number } {
  let angle: number;
  if (book.testament === 'OT') {
    const t = THREE.MathUtils.clamp((book.order - 1) / 38, 0, 1);
    angle = -1.24 + t * 1.12; // -1.24 .. -0.12
  } else {
    const t = THREE.MathUtils.clamp((book.order - 40) / 26, 0, 1);
    angle = 0.12 + t * 0.88; // +0.12 .. +1.00
  }
  const x = CANONICAL_RADIUS * Math.sin(angle);
  const z = ARC_CENTER_Z - CANONICAL_RADIUS * Math.cos(angle);
  return {
    pos: new THREE.Vector3(x, 0, z),
    rotY: -angle,
  };
}

function computeChronologicalPlacement(
  rankIndex: number,
  totalCount: number
): { pos: THREE.Vector3; rotY: number } {
  const halfSpan = 0.88 * Math.min(1, Math.max(0.26, (totalCount - 1) / 65));
  const t = totalCount <= 1 ? 0.5 : rankIndex / (totalCount - 1);
  const angle = -halfSpan + t * (halfSpan * 2);
  const x = CHRONO_RADIUS * Math.sin(angle);
  const z = CHRONO_CENTER_Z - CHRONO_RADIUS * Math.cos(angle);
  return {
    pos: new THREE.Vector3(x, 0, z),
    rotY: -angle,
  };
}

function normalizeSearchText(value: string): string {
  return value
    .replace(/\u{1D513}/gu, 'p')
    .replace(/ᵠ/g, 'q')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function matchesFilters(
  book: BookAnalysis,
  testamentFilter: 'ALL' | 'OT' | 'NT',
  normalizedQuery: string,
  manuscriptsById: Record<string, Manuscript>
): boolean {
  if (testamentFilter !== 'ALL' && book.testament !== testamentFilter) {
    return false;
  }
  if (!normalizedQuery) return true;
  if (
    normalizeSearchText(book.name).includes(normalizedQuery) ||
    normalizeSearchText(book.abbreviation).includes(normalizedQuery) ||
    normalizeSearchText(book.category).includes(normalizedQuery)
  ) {
    return true;
  }
  return book.manuscriptIds.some((msId) => {
    const ms = manuscriptsById[msId];
    if (!ms) return false;
    return (
      normalizeSearchText(ms.id).includes(normalizedQuery) ||
      normalizeSearchText(ms.name).includes(normalizedQuery) ||
      normalizeSearchText(ms.siglum).includes(normalizedQuery)
    );
  });
}

function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
      obj.geometry.dispose();
      const mat = obj.material;
      if (Array.isArray(mat)) {
        for (const m of mat) m.dispose();
      } else {
        mat.dispose();
      }
    }
  });
}

export const Bible3DScene: React.FC<Bible3DSceneProps> = ({
  books,
  manuscripts,
  selectedBookId,
  hoveredBookId,
  testamentFilter,
  searchQuery,
  onSelectBook,
  onHoverBook,
  onEnterBook,
  selectedTradition = null,
  onSelectTradition,
  selectedCollectionId,
  onSelectCollection,
  onZoomIntoBook,
  isDivingIntoBook = false,
  exploreMode = 'visual',
  onChangeExploreMode,
  paused = false,
  tourHighlightBookId = null,
  heatmapCounts = null,
  heatmapLabel = null,
  heatmapMode = null,
  onClearHeatmap,
  onOpenXRayBook,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { t, lang } = useLanguage();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [layoutMode] = useState<LayoutMode>('canonical');
  const [colorMode] = useState<ColorMode>('primary_tradition');
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const [traditionTooltip, setTraditionTooltip] = useState<TraditionTooltipState | null>(null);
  const [hoveredTradition, setHoveredTradition] = useState<ManuscriptTradition | null>(null);
  const [expandedTradition, setExpandedTradition] = useState<ManuscriptTradition | null>(null);
  const [zoomThroughProgress, setZoomThroughProgress] = useState(0);
  const [internalCollectionId, setInternalCollectionId] = useState<string | null>(null);

  const hoverClearTimerRef = useRef<number | null>(null);

  const cancelClearHoveredTradition = () => {
    if (hoverClearTimerRef.current !== null) {
      window.clearTimeout(hoverClearTimerRef.current);
      hoverClearTimerRef.current = null;
    }
  };

  const setHoveredTraditionNow = (tradition: ManuscriptTradition | null) => {
    cancelClearHoveredTradition();
    setHoveredTradition(tradition);
  };

  const scheduleClearHoveredTradition = () => {
    cancelClearHoveredTradition();
    hoverClearTimerRef.current = window.setTimeout(() => {
      hoverClearTimerRef.current = null;
      setHoveredTradition(null);
    }, 350);
  };

  useEffect(() => {
    return () => cancelClearHoveredTradition();
  }, []);

  const isCollectionControlled = selectedCollectionId !== undefined;
  const effectiveSelectedCollectionId = isCollectionControlled
    ? selectedCollectionId ?? null
    : internalCollectionId;

  useEffect(() => {
    if (!isCollectionControlled) {
      setInternalCollectionId(null);
    }
  }, [selectedTradition, isCollectionControlled]);

  const handleSelectCollection = (nextCollectionId: string | null) => {
    if (!isCollectionControlled) {
      setInternalCollectionId(nextCollectionId);
    }
    onSelectCollection?.(nextCollectionId);
  };

  const handleTraditionMonumentClick = (tradition: ManuscriptTradition) => {
    const cols = getCollectionsForTradition(tradition);
    if (cols.length > 0) {
      // Expand / collapse sub-categories directly in the 3D scene without popping open the right-hand pane
      cancelClearHoveredTradition();
      setTraditionTooltip(null);
      if (expandedTradition === tradition) {
        setExpandedTradition(null);
        setHoveredTradition(null);
        handleSelectCollection(null);
      } else {
        onSelectBook(null);
        setExpandedTradition(tradition);
        handleSelectCollection(null);
      }
      return;
    }
    setExpandedTradition(null);
    handleSelectCollection(null);
    onSelectTradition?.(tradition);
  };

  const monolithLabelRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const sectionLabelRefs = useRef<[HTMLDivElement | null, HTMLDivElement | null]>([null, null]);
  const tourBeaconRef = useRef<HTMLButtonElement | null>(null);
  const heatmapBadgeRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const callbacksRef = useRef({
    onSelectBook,
    onHoverBook,
    onEnterBook,
    onSelectTradition,
    onZoomIntoBook,
    onOpenXRayBook,
    onTraditionMonumentClick: handleTraditionMonumentClick,
    setHoveredTraditionNow,
    scheduleClearHoveredTradition,
    clearExpandedTradition: () => {
      setExpandedTradition(null);
      handleSelectCollection(null);
    },
  });
  callbacksRef.current = {
    onSelectBook,
    onHoverBook,
    onEnterBook,
    onSelectTradition,
    onZoomIntoBook,
    onOpenXRayBook,
    onTraditionMonumentClick: handleTraditionMonumentClick,
    setHoveredTraditionNow,
    scheduleClearHoveredTradition,
    clearExpandedTradition: () => {
      setExpandedTradition(null);
      handleSelectCollection(null);
    },
  };

  const booksById = useMemo(() => {
    const map: Record<string, BookAnalysis> = {};
    for (const b of books) map[b.id] = b;
    return map;
  }, [books]);

  const manuscriptsById = useMemo(() => {
    const map: Record<string, Manuscript> = {};
    for (const m of manuscripts) map[m.id] = m;
    return map;
  }, [manuscripts]);

  const ageBounds = useMemo(() => {
    let minAge = 1650;
    let maxAge = 2300;
    for (const b of books) {
      if (b.medianOldestSourceAgeYears < minAge) minAge = b.medianOldestSourceAgeYears;
      if (b.medianOldestSourceAgeYears > maxAge) maxAge = b.medianOldestSourceAgeYears;
    }
    return { minAge, maxAge };
  }, [books]);

  const chronologicalRanks = useMemo(() => {
    const sorted = [...books].sort(
      (a, b) =>
        b.medianOldestSourceAgeYears - a.medianOldestSourceAgeYears || a.order - b.order
    );
    const ranks: Record<string, number> = {};
    sorted.forEach((b, idx) => {
      ranks[b.id] = idx;
    });
    return ranks;
  }, [books]);

  const activeFocusTradition: ManuscriptTradition | null =
    hoveredTradition ?? (!hoveredBookId ? expandedTradition ?? selectedTradition ?? null : null);
  const activeFocusBookId: string | null = activeFocusTradition
    ? null
    : (hoveredBookId ?? selectedBookId);
  const activeFocusBook = activeFocusBookId ? booksById[activeFocusBookId] ?? null : null;

  const activeCollection = useMemo(() => {
    if (!effectiveSelectedCollectionId) return null;
    const col = getCollectionById(effectiveSelectedCollectionId);
    if (!col || col.tradition !== activeFocusTradition) return null;
    return col;
  }, [effectiveSelectedCollectionId, activeFocusTradition]);

  const activeCollectionMsIds = useMemo(() => {
    if (!activeCollection) return null;
    return new Set(activeCollection.manuscriptIds);
  }, [activeCollection]);

  const drilldownCollections = useMemo(
    () => (activeFocusTradition ? getCollectionsForTradition(activeFocusTradition) : []),
    [activeFocusTradition]
  );

  const traditionBookCounts = useMemo(() => {
    const counts = new Map<ManuscriptTradition, number>();
    for (const m of MONOLITHS) {
      const allowedIds =
        activeCollection && activeCollection.tradition === m.tradition
          ? activeCollectionMsIds
          : null;
      let count = 0;
      for (const b of books) {
        if (getBookTraditionConnection(b, m.tradition, manuscriptsById, allowedIds).connected) {
          count += 1;
        }
      }
      counts.set(m.tradition, count);
    }
    return counts;
  }, [books, manuscriptsById, activeCollection, activeCollectionMsIds]);

  const activeTraditionWeights = useMemo(() => {
    const weights = new Map<ManuscriptTradition, number>();
    if (!activeFocusBook) return weights;
    for (const item of activeFocusBook.sourcePercentages) {
      if (item.tradition !== 'editorial_assumption' && item.percentage > 0) {
        weights.set(item.tradition, item.percentage);
      }
    }
    return weights;
  }, [activeFocusBook]);

  const activeSecondaryTraditions = useMemo(() => {
    const set = new Set<ManuscriptTradition>();
    if (!activeFocusBook) return set;
    for (const cov of activeFocusBook.witnessCoveragePercentages) {
      if (cov.percentage > 0 && !activeTraditionWeights.has(cov.tradition)) {
        set.add(cov.tradition);
      }
    }
    for (const msId of activeFocusBook.manuscriptIds) {
      const ms = manuscriptsById[msId];
      if (ms?.tradition === 'pre_dss_hebrew' && !activeTraditionWeights.has('pre_dss_hebrew')) {
        set.add('pre_dss_hebrew');
      }
    }
    return set;
  }, [activeFocusBook, activeTraditionWeights, manuscriptsById]);

  const heatmapStats = useMemo(() => {
    if (!heatmapCounts) return null;
    let maxCount = 0;
    let totalHits = 0;
    let bookCount = 0;
    for (const val of Object.values(heatmapCounts)) {
      if (val > 0) {
        bookCount += 1;
        totalHits += val;
        if (val > maxCount) maxCount = val;
      }
    }
    return {
      maxCount: Math.max(1, maxCount),
      totalHits,
      bookCount,
    };
  }, [heatmapCounts]);

  // Shared mutable scene state synced from React props/state into the Three.js loop
  const stateRef = useRef({
    books,
    booksById,
    manuscriptsById,
    chronologicalRanks,
    ageBounds,
    layoutMode,
    colorMode,
    selectedBookId,
    hoveredBookId,
    selectedTradition,
    hoveredTradition,
    activeFocusTradition,
    activeFocusBookId,
    activeCollectionMsIds,
    testamentFilter,
    searchQuery,
    isDivingIntoBook,
    paused,
    tourHighlightBookId,
    heatmapCounts,
    heatmapMaxCount: heatmapStats?.maxCount ?? 1,
  });

  stateRef.current = {
    books,
    booksById,
    manuscriptsById,
    chronologicalRanks,
    ageBounds,
    layoutMode,
    colorMode,
    selectedBookId,
    hoveredBookId,
    selectedTradition,
    hoveredTradition,
    activeFocusTradition,
    activeFocusBookId,
    activeCollectionMsIds,
    testamentFilter,
    searchQuery,
    isDivingIntoBook,
    paused,
    tourHighlightBookId,
    heatmapCounts,
    heatmapMaxCount: heatmapStats?.maxCount ?? 1,
  };

  // Controls / imperative triggers exposed from the Three.js effect
  const sceneActionsRef = useRef<{
    resetCamera: () => void;
    frameBook: (bookId: string) => void;
    diveIntoBook: (bookId: string) => void;
    syncTargets: () => void;
    rebuildBooks: () => void;
    rebuildFlowArcs: (bookId: string | null, tradition: ManuscriptTradition | null) => void;
  } | null>(null);

  const lastFramedBookIdRef = useRef<string | null>(null);

  // Initialize Three.js Scene once
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const gl = renderer.getContext();
    if (!gl) {
      renderer.dispose();
      setWebglUnavailable(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth, container.clientHeight, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#F7F4EE');
    scene.fog = new THREE.Fog('#F7F4EE', 36, 78);

    const camera = new THREE.PerspectiveCamera(
      42,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      140
    );
    camera.position.copy(DEFAULT_CAMERA_POS);

    const controls = new OrbitControls(camera, canvas);
    controls.target.copy(DEFAULT_CAMERA_TARGET);
    controls.enableDamping = true;
    controls.dampingFactor = 0.068;
    controls.minDistance = 5.5;
    controls.maxDistance = 32;
    controls.minPolarAngle = 0.18;
    controls.maxPolarAngle = Math.PI * 0.465; // Never clip beneath floor
    controls.enablePan = true;
    controls.panSpeed = 0.65;
    controls.rotateSpeed = 0.72;
    controls.zoomSpeed = 0.85;
    controls.update();

    // Lighting — soft museum daylight
    const hemiLight = new THREE.HemisphereLight('#FFFDF8', '#E5DDD0', 1.28);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFF6E8', 1.38);
    keyLight.position.set(14, 24, 16);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.left = -21;
    keyLight.shadow.camera.right = 21;
    keyLight.shadow.camera.top = 21;
    keyLight.shadow.camera.bottom = -21;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 65;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.radius = 3;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#EFE7DA', 0.55);
    fillLight.position.set(-16, 14, -12);
    scene.add(fillLight);

    // Archival Gallery Floor & Subtle Architectural Arcs
    const floorGroup = new THREE.Group();
    scene.add(floorGroup);

    const shadowPlaneGeo = new THREE.PlaneGeometry(140, 140);
    const shadowPlaneMat = new THREE.ShadowMaterial({
      color: new THREE.Color('#3B3126'),
      opacity: 0.09,
    });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0;
    shadowPlane.receiveShadow = true;
    floorGroup.add(shadowPlane);

    const makeArcLine = (
      radius: number,
      centerZ: number,
      startAngle: number,
      endAngle: number,
      colorHex: string,
      opacity: number
    ) => {
      const pts: THREE.Vector3[] = [];
      const segments = 64;
      for (let i = 0; i <= segments; i++) {
        const a = startAngle + (i / segments) * (endAngle - startAngle);
        pts.push(new THREE.Vector3(radius * Math.sin(a), 0.008, centerZ - radius * Math.cos(a)));
      }
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity,
      });
      return new THREE.Line(geo, mat);
    };

    // Canonical gallery plinth lines
    const canonicalLinesGroup = new THREE.Group();
    canonicalLinesGroup.add(
      makeArcLine(CANONICAL_RADIUS - 0.9, ARC_CENTER_Z, -1.28, -0.08, '#D5CCB9', 0.9),
      makeArcLine(CANONICAL_RADIUS + 0.9, ARC_CENTER_Z, -1.28, -0.08, '#D5CCB9', 0.9),
      makeArcLine(CANONICAL_RADIUS - 0.9, ARC_CENTER_Z, 0.08, 1.04, '#D5CCB9', 0.9),
      makeArcLine(CANONICAL_RADIUS + 0.9, ARC_CENTER_Z, 0.08, 1.04, '#D5CCB9', 0.9),
      makeArcLine(MONOLITH_RADIUS, ARC_CENTER_Z, -1.12, 1.12, '#DFD7C8', 0.65)
    );
    // Center OT / NT architectural pause tick
    const dividerPts = [
      new THREE.Vector3(0, 0.01, ARC_CENTER_Z - CANONICAL_RADIUS - 1.1),
      new THREE.Vector3(0, 0.01, ARC_CENTER_Z - CANONICAL_RADIUS + 1.1),
    ];
    canonicalLinesGroup.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(dividerPts),
        new THREE.LineBasicMaterial({ color: '#C6BBA8', transparent: true, opacity: 0.9 })
      )
    );
    floorGroup.add(canonicalLinesGroup);

    const chronoLinesGroup = new THREE.Group();
    chronoLinesGroup.add(
      makeArcLine(CHRONO_RADIUS - 0.9, CHRONO_CENTER_Z, -0.94, 0.94, '#D5CCB9', 0.9),
      makeArcLine(CHRONO_RADIUS + 0.9, CHRONO_CENTER_Z, -0.94, 0.94, '#D5CCB9', 0.9),
      makeArcLine(MONOLITH_RADIUS, ARC_CENTER_Z, -1.12, 1.12, '#DFD7C8', 0.65)
    );
    chronoLinesGroup.visible = false;
    floorGroup.add(chronoLinesGroup);

    // Monoliths Group — Tactile Archival Scroll & Codex Monuments
    const monolithGroup = new THREE.Group();
    scene.add(monolithGroup);

    const pedestalBaseGeo = new THREE.CylinderGeometry(0.56, 0.65, 0.14, 18);
    const pedestalStepGeo = new THREE.CylinderGeometry(0.45, 0.51, 0.09, 18);
    const monolithHaloGeo = new THREE.RingGeometry(0.68, 0.86, 32);
    const monolithHitGeo = new THREE.CylinderGeometry(0.68, 0.72, 1.9, 10);

    // Scroll geometries
    const scrollBodyGeo = new THREE.CylinderGeometry(0.28, 0.28, 1.18, 22);
    const scrollCoreGeo = new THREE.CylinderGeometry(0.20, 0.20, 1.20, 16);
    const scrollRodGeo = new THREE.CylinderGeometry(0.052, 0.052, 1.66, 12);
    const scrollKnobGeo = new THREE.SphereGeometry(0.092, 12, 10);
    const scrollBandGeo = new THREE.CylinderGeometry(0.296, 0.296, 0.18, 22);
    const scrollFlapGeo = new THREE.BoxGeometry(0.42, 0.92, 0.042);

    // Twin-roller Torah scroll geometries (Samaritan Pentateuch)
    const twinRollGeo = new THREE.CylinderGeometry(0.175, 0.175, 1.16, 18);
    const twinRodGeo = new THREE.CylinderGeometry(0.044, 0.044, 1.64, 10);
    const twinKnobGeo = new THREE.SphereGeometry(0.078, 10, 10);
    const twinMantleGeo = new THREE.BoxGeometry(0.56, 0.26, 0.39);

    // Codex geometries
    const codexBoardGeo = new THREE.BoxGeometry(0.72, 1.24, 0.065);
    const codexSpineGeo = new THREE.BoxGeometry(0.13, 1.24, 0.41);
    const codexPagesGeo = new THREE.BoxGeometry(0.64, 1.15, 0.28);
    const codexRibGeo = new THREE.BoxGeometry(0.145, 0.055, 0.43);
    const codexClaspGeo = new THREE.BoxGeometry(0.055, 0.085, 0.34);
    const codexMedallionGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.032, 18);

    // Early Papyrus Codex leaf-stack geometries (Chester Beatty & Bodmer quire)
    const papyrusWrapBackGeo = new THREE.BoxGeometry(0.70, 1.14, 0.036);
    const papyrusWrapSpineGeo = new THREE.BoxGeometry(0.09, 1.14, 0.32);
    const papyrusLeafGeo = new THREE.BoxGeometry(0.68, 1.07, 0.032);
    const papyrusCordGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.34, 8);
    const papyrusInkLineGeo = new THREE.BoxGeometry(0.42, 0.032, 0.012);

    const baseStoneColor = new THREE.Color('#EAE3D5');
    const monolithRaycastTargets: THREE.Object3D[] = [];

    const monolithMeshes: Array<{
      def: MonolithDef;
      group: THREE.Group;
      visualGroup: THREE.Group;
      primaryMat: THREE.MeshStandardMaterial;
      secondaryMat: THREE.MeshStandardMaterial;
      accentMat: THREE.MeshStandardMaterial;
      pedestalMat: THREE.MeshStandardMaterial;
      haloMat: THREE.MeshBasicMaterial;
      fadeMats: THREE.Material[];
      idx: number;
    }> = [];

    MONOLITHS.forEach((def, idx) => {
      const mGroup = new THREE.Group();
      mGroup.position.copy(def.position);
      mGroup.rotation.y = def.baseRotY;

      const visualGroup = new THREE.Group();
      mGroup.add(visualGroup);

      const tradColor = new THREE.Color(getTraditionColor(def.tradition));
      const fadeMats: THREE.Material[] = [];

      const pedestalMat = new THREE.MeshStandardMaterial({
        color: '#E5DDD0',
        roughness: 0.78,
        metalness: 0.04,
        transparent: true,
        opacity: 0.94,
      });
      const brassMat = new THREE.MeshStandardMaterial({
        color: '#C2A36B',
        roughness: 0.36,
        metalness: 0.42,
        transparent: true,
        opacity: 0.95,
      });
      const accentMat = new THREE.MeshStandardMaterial({
        color: tradColor,
        emissive: tradColor,
        emissiveIntensity: 0.08,
        roughness: 0.52,
        metalness: 0.1,
        transparent: true,
        opacity: 0.96,
      });
      const haloMat = new THREE.MeshBasicMaterial({
        color: tradColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });

      fadeMats.push(pedestalMat, brassMat, accentMat);

      // Museum plinth pedestal
      const pedBase = new THREE.Mesh(pedestalBaseGeo, pedestalMat);
      pedBase.position.y = -0.85;
      pedBase.castShadow = true;
      pedBase.receiveShadow = true;
      visualGroup.add(pedBase);

      const pedStep = new THREE.Mesh(pedestalStepGeo, pedestalMat);
      pedStep.position.y = -0.74;
      pedStep.castShadow = true;
      visualGroup.add(pedStep);

      const haloRing = new THREE.Mesh(monolithHaloGeo, haloMat);
      haloRing.rotation.x = -Math.PI / 2;
      haloRing.position.y = -0.91;
      visualGroup.add(haloRing);

      let primaryMat: THREE.MeshStandardMaterial;
      let secondaryMat: THREE.MeshStandardMaterial;

      if (def.archetype === 'codex') {
        const leatherColor = baseStoneColor.clone().lerp(tradColor, 0.78);
        primaryMat = new THREE.MeshStandardMaterial({
          color: leatherColor,
          emissive: tradColor,
          emissiveIntensity: 0.05,
          roughness: 0.64,
          metalness: 0.08,
          transparent: true,
          opacity: 0.96,
        });
        secondaryMat = new THREE.MeshStandardMaterial({
          color: '#F3EDE1',
          roughness: 0.88,
          metalness: 0.0,
          transparent: true,
          opacity: 0.98,
        });
        fadeMats.push(primaryMat, secondaryMat);

        const codexPivot = new THREE.Group();
        codexPivot.position.y = -0.05;
        codexPivot.rotation.y = -0.44;
        codexPivot.rotation.x = -0.08;

        const frontBoard = new THREE.Mesh(codexBoardGeo, primaryMat);
        frontBoard.position.set(0.02, 0, 0.175);
        frontBoard.castShadow = true;
        codexPivot.add(frontBoard);

        const backBoard = new THREE.Mesh(codexBoardGeo, primaryMat);
        backBoard.position.set(0.02, 0, -0.175);
        backBoard.castShadow = true;
        codexPivot.add(backBoard);

        const spine = new THREE.Mesh(codexSpineGeo, primaryMat);
        spine.position.set(-0.31, 0, 0);
        spine.castShadow = true;
        codexPivot.add(spine);

        const pages = new THREE.Mesh(codexPagesGeo, secondaryMat);
        pages.position.set(0.04, 0, 0);
        codexPivot.add(pages);

        for (const ry of [-0.36, 0, 0.36]) {
          const rib = new THREE.Mesh(codexRibGeo, brassMat);
          rib.position.set(-0.31, ry, 0);
          codexPivot.add(rib);
        }

        for (const cy of [-0.28, 0.28]) {
          const clasp = new THREE.Mesh(codexClaspGeo, brassMat);
          clasp.position.set(0.365, cy, 0);
          codexPivot.add(clasp);
        }

        const medallion = new THREE.Mesh(codexMedallionGeo, brassMat);
        medallion.rotation.x = Math.PI / 2;
        medallion.position.set(0.03, 0.06, 0.21);
        codexPivot.add(medallion);

        visualGroup.add(codexPivot);
      } else if (def.archetype === 'papyrus_codex') {
        // Bound early papyrus codex leaf-stack (single/multi-quire booklet like Chester Beatty & Bodmer)
        primaryMat = new THREE.MeshStandardMaterial({
          color: '#E0C896',
          emissive: tradColor,
          emissiveIntensity: 0.05,
          roughness: 0.84,
          metalness: 0.02,
          transparent: true,
          opacity: 0.97,
        });
        secondaryMat = new THREE.MeshStandardMaterial({
          color: '#A57B46',
          roughness: 0.76,
          metalness: 0.04,
          transparent: true,
          opacity: 0.96,
        });
        const leafEdgeMat = new THREE.MeshStandardMaterial({
          color: '#CEB077',
          roughness: 0.86,
          metalness: 0.02,
          transparent: true,
          opacity: 0.97,
        });
        const cordMat = new THREE.MeshStandardMaterial({
          color: '#EFE7D6',
          roughness: 0.85,
          metalness: 0.0,
          transparent: true,
          opacity: 0.96,
        });
        const inkMat = new THREE.MeshStandardMaterial({
          color: '#4F3C29',
          roughness: 0.9,
          metalness: 0.0,
          transparent: true,
          opacity: 0.82,
        });
        fadeMats.push(primaryMat, secondaryMat, leafEdgeMat, cordMat, inkMat);

        const papyrusPivot = new THREE.Group();
        papyrusPivot.position.y = -0.05;
        papyrusPivot.rotation.y = -0.38;
        papyrusPivot.rotation.x = -0.1;

        // Flexible limp-leather / cartonnage wrap cover & stitched spine
        const wrapBack = new THREE.Mesh(papyrusWrapBackGeo, secondaryMat);
        wrapBack.position.set(0.01, 0, -0.14);
        wrapBack.castShadow = true;
        papyrusPivot.add(wrapBack);

        const wrapSpine = new THREE.Mesh(papyrusWrapSpineGeo, secondaryMat);
        wrapSpine.position.set(-0.31, 0, -0.01);
        wrapSpine.castShadow = true;
        papyrusPivot.add(wrapSpine);

        // Stepped stack of 5 layered reed-papyrus leaves
        const leafOffsets = [
          { z: -0.095, x: 0.03, y: -0.01, rotY: 0.0 },
          { z: -0.05, x: 0.045, y: 0.01, rotY: 0.02 },
          { z: -0.005, x: 0.035, y: -0.005, rotY: 0.04 },
          { z: 0.04, x: 0.05, y: 0.008, rotY: 0.07 },
          { z: 0.095, x: 0.06, y: 0.0, rotY: 0.16 },
        ];

        leafOffsets.forEach((leafCfg, leafIdx) => {
          const leafMesh = new THREE.Mesh(
            papyrusLeafGeo,
            leafIdx % 2 === 0 ? primaryMat : leafEdgeMat
          );
          leafMesh.position.set(leafCfg.x, leafCfg.y, leafCfg.z);
          leafMesh.rotation.y = leafCfg.rotY;
          leafMesh.castShadow = true;
          papyrusPivot.add(leafMesh);
        });

        // Subtle Greek ink columns on the slightly open top papyrus leaf
        const topLeafInkGroup = new THREE.Group();
        topLeafInkGroup.position.set(0.06, 0, 0.095);
        topLeafInkGroup.rotation.y = 0.16;
        for (const iy of [0.28, 0.14, 0.0, -0.14, -0.28]) {
          const inkLine = new THREE.Mesh(papyrusInkLineGeo, inkMat);
          inkLine.position.set(0.02, iy, 0.02);
          topLeafInkGroup.add(inkLine);
        }
        papyrusPivot.add(topLeafInkGroup);

        // 3 stitched linen tacketing cords binding the quire along the spine
        for (const cy of [-0.34, 0, 0.34]) {
          const cord = new THREE.Mesh(papyrusCordGeo, cordMat);
          cord.rotation.x = Math.PI / 2;
          cord.position.set(-0.31, cy, -0.01);
          papyrusPivot.add(cord);
        }

        // Accent archival tie band near spine
        const quireBand = new THREE.Mesh(codexRibGeo, accentMat);
        quireBand.position.set(-0.31, -0.17, -0.01);
        papyrusPivot.add(quireBand);

        visualGroup.add(papyrusPivot);
      } else if (def.archetype === 'twin_scroll') {
        primaryMat = new THREE.MeshStandardMaterial({
          color: '#E5DAC0',
          emissive: tradColor,
          emissiveIntensity: 0.04,
          roughness: 0.72,
          metalness: 0.03,
          transparent: true,
          opacity: 0.96,
        });
        secondaryMat = new THREE.MeshStandardMaterial({
          color: '#7A5E3E',
          roughness: 0.56,
          metalness: 0.14,
          transparent: true,
          opacity: 0.96,
        });
        fadeMats.push(primaryMat, secondaryMat);

        const twinPivot = new THREE.Group();
        twinPivot.position.y = -0.02;
        twinPivot.rotation.x = 0.08;

        for (const sx of [-0.18, 0.18]) {
          const roll = new THREE.Mesh(twinRollGeo, primaryMat);
          roll.position.set(sx, 0, 0);
          roll.castShadow = true;
          twinPivot.add(roll);

          const rod = new THREE.Mesh(twinRodGeo, secondaryMat);
          rod.position.set(sx, 0, 0);
          twinPivot.add(rod);

          for (const ky of [-0.82, 0.82]) {
            const knob = new THREE.Mesh(twinKnobGeo, brassMat);
            knob.position.set(sx, ky, 0);
            twinPivot.add(knob);
          }
        }

        const mantle = new THREE.Mesh(twinMantleGeo, accentMat);
        mantle.position.set(0, -0.04, 0);
        mantle.castShadow = true;
        twinPivot.add(mantle);

        visualGroup.add(twinPivot);
      } else if (def.archetype === 'silver_amulet') {
        primaryMat = new THREE.MeshStandardMaterial({
          color: '#CCC7BC',
          emissive: tradColor,
          emissiveIntensity: 0.06,
          roughness: 0.36,
          metalness: 0.52,
          transparent: true,
          opacity: 0.97,
        });
        secondaryMat = new THREE.MeshStandardMaterial({
          color: '#9C8D7B',
          roughness: 0.5,
          metalness: 0.35,
          transparent: true,
          opacity: 0.96,
        });
        fadeMats.push(primaryMat, secondaryMat);

        const amuletPivot = new THREE.Group();
        amuletPivot.position.y = -0.02;
        amuletPivot.rotation.z = -0.14;
        amuletPivot.rotation.x = 0.08;

        const mainRoll = new THREE.Mesh(scrollBodyGeo, primaryMat);
        mainRoll.castShadow = true;
        amuletPivot.add(mainRoll);

        const mainCore = new THREE.Mesh(scrollCoreGeo, secondaryMat);
        amuletPivot.add(mainCore);

        const tieBand = new THREE.Mesh(scrollBandGeo, accentMat);
        tieBand.position.y = -0.05;
        amuletPivot.add(tieBand);

        const companion = new THREE.Mesh(scrollBodyGeo, primaryMat);
        companion.scale.set(0.62, 0.72, 0.62);
        companion.position.set(0.32, -0.15, 0.08);
        companion.rotation.z = 0.22;
        companion.castShadow = true;
        amuletPivot.add(companion);

        const compBand = new THREE.Mesh(scrollBandGeo, accentMat);
        compBand.scale.set(0.62, 0.72, 0.62);
        compBand.position.set(0.32, -0.16, 0.08);
        compBand.rotation.z = 0.22;
        amuletPivot.add(compBand);

        visualGroup.add(amuletPivot);
      } else {
        // Rolled parchment or papyrus scroll with unfurled flap & wooden rollers
        const parchmentHex = def.tradition === 'septuagint' ? '#E6DCC3' : '#DFCAA4';
        primaryMat = new THREE.MeshStandardMaterial({
          color: parchmentHex,
          emissive: tradColor,
          emissiveIntensity: 0.04,
          roughness: 0.74,
          metalness: 0.02,
          transparent: true,
          opacity: 0.96,
        });
        secondaryMat = new THREE.MeshStandardMaterial({
          color: '#73563A',
          roughness: 0.58,
          metalness: 0.1,
          transparent: true,
          opacity: 0.96,
        });
        fadeMats.push(primaryMat, secondaryMat);

        const scrollPivot = new THREE.Group();
        scrollPivot.position.y = -0.02;
        scrollPivot.rotation.z = -0.15;
        scrollPivot.rotation.x = 0.08;

        const body = new THREE.Mesh(scrollBodyGeo, primaryMat);
        body.castShadow = true;
        scrollPivot.add(body);

        const core = new THREE.Mesh(scrollCoreGeo, secondaryMat);
        scrollPivot.add(core);

        const rod = new THREE.Mesh(scrollRodGeo, secondaryMat);
        scrollPivot.add(rod);

        for (const ky of [-0.83, 0.83]) {
          const knob = new THREE.Mesh(scrollKnobGeo, brassMat);
          knob.position.y = ky;
          scrollPivot.add(knob);
        }

        const flap = new THREE.Mesh(scrollFlapGeo, primaryMat);
        flap.position.set(0.22, -0.02, 0.16);
        flap.rotation.y = -0.35;
        flap.castShadow = true;
        scrollPivot.add(flap);

        const band = new THREE.Mesh(scrollBandGeo, accentMat);
        band.position.y = -0.04;
        scrollPivot.add(band);

        visualGroup.add(scrollPivot);
      }

      // Generous invisible raycast collider + tag every child mesh with tradition
      const hitMat = new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const hitMesh = new THREE.Mesh(monolithHitGeo, hitMat);
      hitMesh.position.y = -0.05;
      mGroup.add(hitMesh);

      mGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj !== haloRing) {
          obj.userData.tradition = def.tradition;
          monolithRaycastTargets.push(obj);
        }
      });

      monolithGroup.add(mGroup);
      monolithMeshes.push({
        def,
        group: mGroup,
        visualGroup,
        primaryMat,
        secondaryMat,
        accentMat,
        pedestalMat,
        haloMat,
        fadeMats,
        idx,
      });
    });

    // Books Group + Shared Book Unit Geometries
    const booksGroup = new THREE.Group();
    scene.add(booksGroup);

    const sharedUnitBox = new THREE.BoxGeometry(1, 1, 1);
    const sharedUnitPlane = new THREE.PlaneGeometry(1, 1);
    // Curved half-cylinder spine arch facing +Z for authentic rounded leather bindings
    const sharedSpineArch = new THREE.CylinderGeometry(0.5, 0.5, 1, 12, 1, false, -Math.PI / 2, Math.PI);
    const sharedPlinthRing = new THREE.RingGeometry(0.28, 0.36, 32);
    const sharedBeadGeo = new THREE.SphereGeometry(1, 10, 10);

    let bookEntries: BookVisualEntry[] = [];
    let bookEntriesById = new Map<string, BookVisualEntry>();
    let raycastTargets: THREE.Mesh[] = [];

    // Flow Arcs Group
    const flowGroup = new THREE.Group();
    scene.add(flowGroup);
    let activeFlowArcs: FlowArcEntry[] = [];
    let flowBuiltForBookId: string | null = null;
    let flowBuiltForTradition: ManuscriptTradition | null = null;
    let flowBuiltBookPos = new THREE.Vector3();
    let flowBuiltSampleEntry: BookVisualEntry | null = null;
    let flowBuiltSamplePos = new THREE.Vector3();

    const clearFlowArcs = () => {
      for (const arc of activeFlowArcs) {
        arc.tubeMesh.geometry.dispose();
        (arc.tubeMesh.material as THREE.Material).dispose();
        (arc.beadMesh.material as THREE.Material).dispose();
        flowGroup.remove(arc.tubeMesh);
        flowGroup.remove(arc.beadMesh);
      }
      activeFlowArcs = [];
      flowBuiltForBookId = null;
      flowBuiltForTradition = null;
      flowBuiltSampleEntry = null;
    };

    const rebuildFlowArcs = (
      bookId: string | null,
      tradition: ManuscriptTradition | null
    ) => {
      clearFlowArcs();
      const st = stateRef.current;

      if (tradition) {
        const monolith = MONOLITH_BY_TRADITION.get(tradition);
        if (!monolith) return;
        flowBuiltForTradition = tradition;

        const startPt = new THREE.Vector3(
          monolith.position.x,
          monolith.position.y - 0.88,
          monolith.position.z
        );
        const colorHex = getTraditionColor(tradition);
        let arcIdx = 0;

        for (const entry of bookEntries) {
          if (entry.isFilteredOut) continue;
          const conn = getBookTraditionConnection(
            entry.book,
            tradition,
            st.manuscriptsById,
            st.activeCollectionMsIds
          );
          if (!conn.connected) continue;

          if (!flowBuiltSampleEntry) {
            flowBuiltSampleEntry = entry;
            flowBuiltSamplePos.copy(entry.currentPos);
          }

          const endPt = new THREE.Vector3(
            entry.currentPos.x,
            entry.height + entry.currentLift + 0.12,
            entry.currentPos.z
          );
          const p1 = startPt.clone().lerp(endPt, 0.28);
          p1.y += 1.2;
          const p2 = startPt.clone().lerp(endPt, 0.72);
          p2.y += 1.55;

          const curve = new THREE.CatmullRomCurve3([startPt, p1, p2, endPt]);
          const normWeight = THREE.MathUtils.clamp(conn.weight / 100, 0.06, 1);
          const radius = conn.isSecondary
            ? 0.013 + normWeight * 0.016
            : 0.017 + normWeight * 0.032;
          const opacity = conn.isSecondary
            ? 0.26 + normWeight * 0.24
            : 0.38 + normWeight * 0.4;

          const tubeGeo = new THREE.TubeGeometry(curve, 24, radius, 6, false);
          const tubeMat = new THREE.MeshStandardMaterial({
            color: new THREE.Color(colorHex),
            roughness: 0.4,
            metalness: 0.08,
            transparent: true,
            opacity,
            depthWrite: false,
          });
          const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
          flowGroup.add(tubeMesh);

          const beadMat = new THREE.MeshBasicMaterial({
            color: new THREE.Color(colorHex),
            transparent: true,
            opacity: Math.min(0.95, opacity + 0.2),
          });
          const beadMesh = new THREE.Mesh(sharedBeadGeo, beadMat);
          const beadScale = radius * 1.75;
          beadMesh.scale.set(beadScale, beadScale, beadScale);
          beadMesh.position.copy(startPt);
          flowGroup.add(beadMesh);

          activeFlowArcs.push({
            tubeMesh,
            beadMesh,
            curve,
            speed: conn.isSecondary ? 0.22 : 0.29,
            phase: (arcIdx * 0.13) % 1,
            baseOpacity: opacity,
          });
          arcIdx += 1;
        }
        return;
      }

      if (!bookId) return;
      const entry = bookEntriesById.get(bookId);
      if (!entry) return;

      const { book } = entry;
      flowBuiltForBookId = bookId;
      flowBuiltBookPos.copy(entry.currentPos);

      const bookTop = new THREE.Vector3(
        entry.currentPos.x,
        entry.currentPos.y + entry.height * entry.currentScaleY + entry.currentLift + 0.06,
        entry.currentPos.z
      );

      const connections: Array<{
        tradition: ManuscriptTradition;
        weight: number;
        isSecondary: boolean;
      }> = [];

      const seenTraditions = new Set<ManuscriptTradition>();
      for (const item of book.sourcePercentages) {
        if (item.tradition !== 'editorial_assumption' && item.percentage > 0) {
          if (MONOLITH_BY_TRADITION.has(item.tradition)) {
            connections.push({
              tradition: item.tradition,
              weight: item.percentage,
              isSecondary: false,
            });
            seenTraditions.add(item.tradition);
          }
        }
      }

      for (const cov of book.witnessCoveragePercentages) {
        if (
          cov.percentage > 0 &&
          !seenTraditions.has(cov.tradition) &&
          MONOLITH_BY_TRADITION.has(cov.tradition)
        ) {
          connections.push({
            tradition: cov.tradition,
            weight: cov.percentage * 0.4,
            isSecondary: true,
          });
          seenTraditions.add(cov.tradition);
        }
      }

      if (!seenTraditions.has('pre_dss_hebrew')) {
        const hasPreDss = book.manuscriptIds.some(
          (id) => st.manuscriptsById[id]?.tradition === 'pre_dss_hebrew'
        );
        if (hasPreDss) {
          connections.push({
            tradition: 'pre_dss_hebrew',
            weight: 28,
            isSecondary: true,
          });
          seenTraditions.add('pre_dss_hebrew');
        }
      }

      connections.forEach((conn, idx) => {
        const monolith = MONOLITH_BY_TRADITION.get(conn.tradition);
        if (!monolith) return;

        const startPt = new THREE.Vector3(
          monolith.position.x,
          monolith.position.y - 0.88,
          monolith.position.z
        );
        const endPt = bookTop.clone();

        const p1 = startPt.clone().lerp(endPt, 0.28);
        p1.y += 1.05;
        const p2 = startPt.clone().lerp(endPt, 0.72);
        p2.y += 1.45;

        const curve = new THREE.CatmullRomCurve3([startPt, p1, p2, endPt]);

        const normWeight = THREE.MathUtils.clamp(conn.weight / 100, 0.04, 1);
        const radius = conn.isSecondary
          ? 0.014 + normWeight * 0.018
          : 0.022 + normWeight * 0.052;
        const opacity = conn.isSecondary
          ? 0.3 + normWeight * 0.24
          : 0.48 + normWeight * 0.44;

        const colorHex = getTraditionColor(conn.tradition);
        const tubeGeo = new THREE.TubeGeometry(curve, 36, radius, 8, false);
        const tubeMat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(colorHex),
          roughness: 0.42,
          metalness: 0.06,
          transparent: true,
          opacity,
          depthWrite: false,
        });

        const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
        flowGroup.add(tubeMesh);

        const beadMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(colorHex),
          transparent: true,
          opacity: Math.min(0.95, opacity + 0.15),
        });
        const beadMesh = new THREE.Mesh(sharedBeadGeo, beadMat);
        const beadScale = radius * 1.75;
        beadMesh.scale.set(beadScale, beadScale, beadScale);
        beadMesh.position.copy(startPt);
        flowGroup.add(beadMesh);

        activeFlowArcs.push({
          tubeMesh,
          beadMesh,
          curve,
          speed: conn.isSecondary ? 0.22 : 0.3,
          phase: idx * 0.27,
          baseOpacity: opacity,
        });
      });
    };

    const syncTargets = () => {
      const st = stateRef.current;
      const normalizedQuery = normalizeSearchText(st.searchQuery.trim());
      const activeTradition = st.activeFocusTradition;
      const activeBookId = activeTradition ? null : st.activeFocusBookId;
      const activeBook = activeBookId ? st.booksById[activeBookId] : undefined;
      const activePrimaryTrad = activeBook ? getDominantTradition(activeBook) : undefined;

      canonicalLinesGroup.visible = st.layoutMode === 'canonical';
      chronoLinesGroup.visible = st.layoutMode === 'chronological';

      for (const entry of bookEntries) {
        const { book } = entry;
        // Placement — pull selected book out into the open gallery space between arc and bottom dock
        const isPulledOutTarget = Boolean(!activeTradition && st.selectedBookId && book.id === st.selectedBookId);
        if (isPulledOutTarget) {
          entry.targetPos.set(0, -0.32, 4.95);
          entry.targetRotY = -Math.PI / 2;
        } else {
          const placement =
            st.layoutMode === 'canonical'
              ? computeCanonicalPlacement(book)
              : computeChronologicalPlacement(
                  st.chronologicalRanks[book.id] ?? 0,
                  st.books.length
                );
          entry.targetPos.copy(placement.pos);
          entry.targetRotY = placement.rotY;
        }

        // Color-code bindings by traditional biblical grouping (Torah, History, Wisdom, Prophets, Gospels, Epistles, Apocalyptic)
        const bindingPalette = getBookBindingPalette(book);
        entry.targetColor.set(bindingPalette.leather);

        // Filter & Focus opacity + X-Ray Concordance heatmap
        const isMatch = matchesFilters(
          book,
          st.testamentFilter,
          normalizedQuery,
          st.manuscriptsById
        );
        entry.isFilteredOut = !isMatch;

        const heatmapMap = st.heatmapCounts;
        const heatmapHits = heatmapMap ? heatmapMap[book.id] ?? 0 : 0;
        const hasHeatmap = Boolean(heatmapMap);

        if (!isMatch) {
          entry.targetOpacity = 0.13;
          entry.targetEmissive = 0;
        } else if (hasHeatmap) {
          if (heatmapHits > 0) {
            const normHeat = Math.sqrt(heatmapHits / Math.max(1, st.heatmapMaxCount));
            entry.targetOpacity = 1.0;
            entry.targetEmissive = 0.24 + normHeat * 0.56;
            entry.targetColor.lerp(new THREE.Color('#D89A20'), 0.28 + normHeat * 0.42);
          } else {
            entry.targetOpacity = 0.18;
            entry.targetEmissive = 0;
          }
        } else if (activeTradition) {
          entry.targetEmissive = 0;
          const conn = getBookTraditionConnection(
            book,
            activeTradition,
            st.manuscriptsById,
            st.activeCollectionMsIds
          );
          if (conn.connected) {
            entry.targetOpacity = conn.isSecondary ? 0.88 : 1.0;
          } else {
            entry.targetOpacity = 0.24;
          }
        } else if (activeBookId) {
          entry.targetEmissive = 0;
          if (book.id === activeBookId) {
            entry.targetOpacity = 1.0;
          } else {
            const bookDom = getDominantTradition(book);
            const sharesPrimary = Boolean(activePrimaryTrad && bookDom === activePrimaryTrad);
            entry.targetOpacity = sharesPrimary ? 0.44 : 0.22;
          }
        } else {
          entry.targetEmissive = 0;
          entry.targetOpacity = 1.0;
        }
      }
    };

    const rebuildBooks = () => {
      for (const entry of bookEntries) {
        entry.spineMat.dispose();
        entry.ribMat.dispose();
        entry.headbandMat.dispose();
        entry.pageMat.dispose();
        entry.inlayMat.dispose();
        entry.spineGoldMat.dispose();
        entry.coverGoldMat.dispose();
        entry.plinthMat.dispose();
        booksGroup.remove(entry.group);
      }
      bookEntries = [];
      bookEntriesById = new Map();
      raycastTargets = [];

      const st = stateRef.current;
      const ribFractions = [0.13, 0.28, 0.56, 0.74, 0.87];

      for (const book of st.books) {
        const safeVerses = Math.max(12, book.verseCount);
        const safeChapters = Math.max(1, book.chapterCount);
        const height = THREE.MathUtils.clamp(
          0.95 + Math.log10(safeVerses / 18) * 1.12,
          0.92,
          3.22
        );
        const width = THREE.MathUtils.clamp(
          0.22 + Math.log10(safeChapters + 1) * 0.088,
          0.22,
          0.38
        );
        const depth = THREE.MathUtils.clamp(
          0.78 + Math.log10(safeVerses / 20) * 0.16,
          0.78,
          1.12
        );

        const pal = getBookBindingPalette(book);
        const initColor = new THREE.Color(pal.leather);

        const spineMat = new THREE.MeshStandardMaterial({
          color: initColor,
          emissive: new THREE.Color('#D89A20'),
          emissiveIntensity: 0,
          roughness: 0.64,
          metalness: 0.08,
          transparent: true,
          opacity: 1,
        });
        const ribMat = new THREE.MeshStandardMaterial({
          color: pal.leatherDark,
          roughness: 0.58,
          metalness: 0.12,
          transparent: true,
          opacity: 1,
        });
        const headbandMat = new THREE.MeshStandardMaterial({
          color: pal.headband,
          roughness: 0.82,
          metalness: 0.04,
          transparent: true,
          opacity: 1,
        });
        const pageMat = new THREE.MeshStandardMaterial({
          color: '#F3EBDC',
          roughness: 0.9,
          metalness: 0.0,
          transparent: true,
          opacity: 1,
        });
        const inlayMat = new THREE.MeshStandardMaterial({
          color: pal.gold,
          roughness: 0.30,
          metalness: 0.68,
          transparent: true,
          opacity: 1,
        });
        // Zoom-revealed 24k metallic gold-foil conceptual artwork materials (fade in only when zoomed in)
        const spineGoldMat = new THREE.MeshStandardMaterial({
          color: '#FFF6D8',
          emissive: new THREE.Color(pal.goldBright),
          emissiveIntensity: 0.55,
          roughness: 0.30,
          metalness: 0.22,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        });
        const coverGoldMat = new THREE.MeshStandardMaterial({
          color: '#FFF6D8',
          emissive: new THREE.Color(pal.goldBright),
          emissiveIntensity: 0.66,
          roughness: 0.28,
          metalness: 0.24,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        });
        const plinthMat = new THREE.MeshBasicMaterial({
          color: '#1E1B18',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        });

        const group = new THREE.Group();

        const boardThick = Math.max(0.028, width * 0.145);
        const spineBackThick = Math.max(0.038, depth * 0.06);
        const spineBulge = Math.min(0.11, width * 0.34);

        // Front & back overhanging leather cover boards
        const leftBoard = new THREE.Mesh(sharedUnitBox, spineMat);
        leftBoard.scale.set(boardThick, height, depth);
        leftBoard.position.set(-(width / 2 - boardThick / 2), height / 2, 0);
        leftBoard.castShadow = true;
        leftBoard.receiveShadow = true;
        leftBoard.userData.bookId = book.id;

        const rightBoard = new THREE.Mesh(sharedUnitBox, spineMat);
        rightBoard.scale.set(boardThick, height, depth);
        rightBoard.position.set(width / 2 - boardThick / 2, height / 2, 0);
        rightBoard.castShadow = true;
        rightBoard.receiveShadow = true;
        rightBoard.userData.bookId = book.id;

        // Solid spine core + rounded leather spine cap facing +Z
        const spineMesh = new THREE.Mesh(sharedUnitBox, spineMat);
        spineMesh.scale.set(width, height, spineBackThick);
        spineMesh.position.set(0, height / 2, depth / 2 - spineBackThick / 2);
        spineMesh.castShadow = true;
        spineMesh.receiveShadow = true;
        spineMesh.userData.bookId = book.id;

        const spineCurve = new THREE.Mesh(sharedSpineArch, spineMat);
        spineCurve.scale.set(width * 0.99, height, spineBulge);
        spineCurve.position.set(0, height / 2, depth / 2 - 0.006);
        spineCurve.castShadow = true;
        spineCurve.receiveShadow = true;
        spineCurve.userData.bookId = book.id;

        // 5 raised collector's spine ribs + delicate gilt accent bands
        for (let rIdx = 0; rIdx < ribFractions.length; rIdx++) {
          const ribY = height * ribFractions[rIdx];
          const rib = new THREE.Mesh(sharedSpineArch, ribMat);
          rib.scale.set(width * 1.035, Math.max(0.022, height * 0.016), spineBulge * 1.18);
          rib.position.set(0, ribY, depth / 2 - 0.004);
          rib.userData.bookId = book.id;
          group.add(rib);

          // Subtle gold fillet line hugging top & bottom bands
          if (rIdx === 0 || rIdx === ribFractions.length - 1) {
            const giltBand = new THREE.Mesh(sharedSpineArch, inlayMat);
            giltBand.scale.set(width * 1.015, Math.max(0.011, height * 0.0075), spineBulge * 1.08);
            giltBand.position.set(0, ribY + (rIdx === 0 ? -0.026 : 0.026), depth / 2 - 0.004);
            giltBand.userData.bookId = book.id;
            group.add(giltBand);
          }
        }

        // Woven silk headband & tailband tucked neatly inside top & bottom of the spine
        const pageH = height * 0.945;
        const pageW = Math.max(0.08, width - boardThick * 2.04);
        const pageD = depth * 0.905;
        const pageZ = -depth * 0.042;

        const headband = new THREE.Mesh(sharedUnitBox, headbandMat);
        headband.scale.set(pageW * 0.96, 0.026, 0.045);
        headband.position.set(0, pageH + (height - pageH) * 0.52, depth / 2 - spineBackThick - 0.012);
        headband.userData.bookId = book.id;

        const tailband = new THREE.Mesh(sharedUnitBox, headbandMat);
        tailband.scale.set(pageW * 0.96, 0.024, 0.045);
        tailband.position.set(0, (height - pageH) * 0.42, depth / 2 - spineBackThick - 0.012);
        tailband.userData.bookId = book.id;

        // Recessed cream rag-paper page block
        const pagesMesh = new THREE.Mesh(sharedUnitBox, pageMat);
        pagesMesh.scale.set(pageW, pageH, pageD);
        pagesMesh.position.set(0, height / 2, pageZ);
        pagesMesh.receiveShadow = true;
        pagesMesh.userData.bookId = book.id;

        // Gleaming 24k gilded top page edge crowning the recessed pages
        const inlayMesh = new THREE.Mesh(sharedUnitBox, inlayMat);
        inlayMesh.scale.set(pageW * 0.99, 0.016, pageD * 0.99);
        inlayMesh.position.set(0, height / 2 + pageH / 2 + 0.006, pageZ);
        inlayMesh.userData.bookId = book.id;

        // Zoom-revealed gold-foil conceptual artwork on the spine (+Z) & front/back covers (±X)
        const spineGoldPlane = new THREE.Mesh(sharedUnitPlane, spineGoldMat);
        spineGoldPlane.scale.set(width * 0.84, height * 0.95, 1);
        spineGoldPlane.position.set(0, height / 2, depth / 2 + spineBulge * 0.51 + 0.003);
        spineGoldPlane.userData.bookId = book.id;

        const rightCoverGold = new THREE.Mesh(sharedUnitPlane, coverGoldMat);
        rightCoverGold.rotation.y = Math.PI / 2;
        rightCoverGold.scale.set(depth * 0.92, height * 0.94, 1);
        rightCoverGold.position.set(width / 2 + 0.0035, height / 2, 0);
        rightCoverGold.userData.bookId = book.id;

        const leftCoverGold = new THREE.Mesh(sharedUnitPlane, coverGoldMat);
        leftCoverGold.rotation.y = -Math.PI / 2;
        leftCoverGold.scale.set(depth * 0.92, height * 0.94, 1);
        leftCoverGold.position.set(-(width / 2 + 0.0035), height / 2, 0);
        leftCoverGold.userData.bookId = book.id;

        const plinthMesh = new THREE.Mesh(sharedPlinthRing, plinthMat);
        plinthMesh.rotation.x = -Math.PI / 2;
        plinthMesh.position.set(0, 0.014, 0);

        group.add(
          leftBoard,
          rightBoard,
          spineMesh,
          spineCurve,
          headband,
          tailband,
          pagesMesh,
          inlayMesh,
          spineGoldPlane,
          rightCoverGold,
          leftCoverGold,
          plinthMesh
        );

        const initPlacement =
          st.layoutMode === 'canonical'
            ? computeCanonicalPlacement(book)
            : computeChronologicalPlacement(
                st.chronologicalRanks[book.id] ?? 0,
                st.books.length
              );
        group.position.copy(initPlacement.pos);
        group.rotation.y = initPlacement.rotY;

        booksGroup.add(group);

        const entry: BookVisualEntry = {
          book,
          group,
          spineMesh,
          pagesMesh,
          inlayMesh,
          plinthMesh,
          spineMat,
          ribMat,
          headbandMat,
          pageMat,
          inlayMat,
          spineGoldMat,
          coverGoldMat,
          plinthMat,
          goldLoaded: false,
          width,
          height,
          depth,
          currentPos: initPlacement.pos.clone(),
          targetPos: initPlacement.pos.clone(),
          currentRotY: initPlacement.rotY,
          targetRotY: initPlacement.rotY,
          currentLift: 0,
          currentScaleX: 1,
          currentScaleY: 1,
          currentScaleZ: 1,
          currentColor: initColor.clone(),
          targetColor: initColor.clone(),
          currentOpacity: 1,
          targetOpacity: 1,
          targetEmissive: 0,
          isFilteredOut: false,
        };

        bookEntries.push(entry);
        bookEntriesById.set(book.id, entry);
        raycastTargets.push(leftBoard, rightBoard, spineMesh, spineCurve, pagesMesh);
      }

      syncTargets();
      const activeTrad = stateRef.current.activeFocusTradition;
      const activeId = activeTrad ? null : stateRef.current.activeFocusBookId;
      rebuildFlowArcs(activeId, activeTrad);
    };

    // Camera animation state
    const cameraAnim = {
      active: false,
      speed: 5.5,
      targetCamPos: DEFAULT_CAMERA_POS.clone(),
      targetLookAt: DEFAULT_CAMERA_TARGET.clone(),
    };

    const onControlsStart = () => {
      cameraAnim.active = false;
    };
    controls.addEventListener('start', onControlsStart);

    const resetCamera = () => {
      cameraAnim.speed = 5.5;
      cameraAnim.targetCamPos.copy(DEFAULT_CAMERA_POS);
      cameraAnim.targetLookAt.copy(DEFAULT_CAMERA_TARGET);
      cameraAnim.active = true;
    };

    const frameBook = (bookId: string) => {
      const entry = bookEntriesById.get(bookId);
      if (!entry) return;
      const pos = entry.targetPos;
      // Outward vector from book toward gallery center (0, 0, ARC_CENTER_Z)
      const centerZ =
        stateRef.current.layoutMode === 'canonical' ? ARC_CENTER_Z : CHRONO_CENTER_Z;
      const toCenter = new THREE.Vector3(-pos.x, 0, centerZ - pos.z).normalize();
      // Right vector relative to camera facing the book (-toCenter)
      const forward = toCenter.clone().negate();
      const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

      // Offset target slightly to the right on wide viewports so the right-hand inspector doesn't cover the book
      const inspectorOffset = container.clientWidth > 980 ? 1.35 : 0;
      const lookAt = new THREE.Vector3(
        pos.x + right.x * inspectorOffset,
        Math.max(1.2, entry.height * 0.65),
        pos.z + right.z * inspectorOffset
      );

      const camPos = new THREE.Vector3(
        pos.x + toCenter.x * 7.6 + right.x * inspectorOffset * 0.85,
        entry.height + 3.6,
        pos.z + toCenter.z * 7.6 + right.z * inspectorOffset * 0.85
      );

      cameraAnim.speed = 5.5;
      cameraAnim.targetLookAt.copy(lookAt);
      cameraAnim.targetCamPos.copy(camPos);
      cameraAnim.active = true;
    };

    const diveIntoBook = (bookId: string) => {
      const entry = bookEntriesById.get(bookId);
      if (!entry) return;
      const pos = entry.currentPos;
      const centerZ =
        stateRef.current.layoutMode === 'canonical' ? ARC_CENTER_Z : CHRONO_CENTER_Z;
      const toCenter = new THREE.Vector3(-pos.x, 0, centerZ - pos.z).normalize();

      const lookAt = new THREE.Vector3(
        pos.x,
        Math.max(0.75, entry.height * 0.56 + entry.currentLift),
        pos.z
      );

      const camPos = new THREE.Vector3(
        pos.x + toCenter.x * 1.45,
        entry.height * 0.66 + entry.currentLift + 0.35,
        pos.z + toCenter.z * 1.45
      );

      cameraAnim.speed = 9.5;
      cameraAnim.targetLookAt.copy(lookAt);
      cameraAnim.targetCamPos.copy(camPos);
      cameraAnim.active = true;
    };

    sceneActionsRef.current = {
      resetCamera,
      frameBook,
      diveIntoBook,
      syncTargets,
      rebuildBooks,
      rebuildFlowArcs,
    };

    rebuildBooks();

    // Pointer & Raycasting (Books + Scroll/Codex Monuments)
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerDownPos: { x: number; y: number } | null = null;
    let lastHoveredBookId: string | null = null;
    let lastHoveredTradition: ManuscriptTradition | null = null;

    type PickResult =
      | { type: 'book'; bookId: string }
      | { type: 'tradition'; tradition: ManuscriptTradition }
      | null;

    const pickSceneTarget = (clientX: number, clientY: number): PickResult => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);

      const bookHits = raycaster.intersectObjects(raycastTargets, false);
      let closestBook: { bookId: string; dist: number } | null = null;
      for (const hit of bookHits) {
        const id = hit.object.userData.bookId as string | undefined;
        if (!id) continue;
        const entry = bookEntriesById.get(id);
        if (entry && !entry.isFilteredOut) {
          closestBook = { bookId: id, dist: hit.distance };
          break;
        }
      }

      const monolithHits = raycaster.intersectObjects(monolithRaycastTargets, false);
      let closestMonolith: { tradition: ManuscriptTradition; dist: number } | null = null;
      for (const hit of monolithHits) {
        const trad = hit.object.userData.tradition as ManuscriptTradition | undefined;
        if (trad) {
          closestMonolith = { tradition: trad, dist: hit.distance };
          break;
        }
      }

      if (closestBook && closestMonolith) {
        return closestMonolith.dist < closestBook.dist
          ? { type: 'tradition', tradition: closestMonolith.tradition }
          : { type: 'book', bookId: closestBook.bookId };
      }
      if (closestMonolith) {
        return { type: 'tradition', tradition: closestMonolith.tradition };
      }
      if (closestBook) {
        return { type: 'book', bookId: closestBook.bookId };
      }
      return null;
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const picked = pickSceneTarget(e.clientX, e.clientY);
      canvas.style.cursor = picked ? 'pointer' : 'grab';

      if (picked?.type === 'book') {
        setTooltip({
          bookId: picked.bookId,
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
        });
        setTraditionTooltip(null);

        if (picked.bookId !== lastHoveredBookId) {
          lastHoveredBookId = picked.bookId;
          callbacksRef.current.onHoverBook(picked.bookId);
        }
        if (lastHoveredTradition !== null) {
          lastHoveredTradition = null;
          callbacksRef.current.setHoveredTraditionNow(null);
        }
      } else if (picked?.type === 'tradition') {
        setTooltip(null);
        if (getCollectionsForTradition(picked.tradition).length === 0) {
          setTraditionTooltip({
            tradition: picked.tradition,
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
          });
        } else {
          setTraditionTooltip(null);
        }

        if (lastHoveredBookId !== null) {
          lastHoveredBookId = null;
          callbacksRef.current.onHoverBook(null);
        }
        if (picked.tradition !== lastHoveredTradition) {
          lastHoveredTradition = picked.tradition;
          callbacksRef.current.setHoveredTraditionNow(picked.tradition);
        }
      } else {
        setTooltip(null);
        setTraditionTooltip(null);
        if (lastHoveredBookId !== null) {
          lastHoveredBookId = null;
          callbacksRef.current.onHoverBook(null);
        }
        if (lastHoveredTradition !== null) {
          lastHoveredTradition = null;
          callbacksRef.current.scheduleClearHoveredTradition();
        }
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!pointerDownPos) return;
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      pointerDownPos = null;
      if (dx * dx + dy * dy > 36) return; // Dragged to orbit

      const picked = pickSceneTarget(e.clientX, e.clientY);
      if (picked?.type === 'tradition') {
        callbacksRef.current.onTraditionMonumentClick(picked.tradition);
      } else if (picked?.type === 'book') {
        const st = stateRef.current;
        const xRayHits = st.heatmapCounts?.[picked.bookId] ?? 0;
        if (xRayHits > 0 && callbacksRef.current.onOpenXRayBook) {
          callbacksRef.current.clearExpandedTradition();
          callbacksRef.current.onOpenXRayBook(picked.bookId);
          return;
        }
        // Keep the full canon view zoomed out so all source arcs remain visible
        callbacksRef.current.clearExpandedTradition();
        lastFramedBookIdRef.current = picked.bookId;
        callbacksRef.current.onSelectBook(picked.bookId);
      } else {
        lastFramedBookIdRef.current = null;
        callbacksRef.current.onSelectBook(null);
        callbacksRef.current.clearExpandedTradition();
      }
    };

    const handleDoubleClick = (e: MouseEvent) => {
      const picked = pickSceneTarget(e.clientX, e.clientY);
      if (picked?.type === 'book') {
        if (callbacksRef.current.onZoomIntoBook) {
          lastFramedBookIdRef.current = picked.bookId;
          callbacksRef.current.onSelectBook(picked.bookId);
          callbacksRef.current.onZoomIntoBook(picked.bookId);
        } else {
          callbacksRef.current.onEnterBook(picked.bookId);
        }
      }
    };

    const handlePointerLeave = () => {
      setTooltip(null);
      setTraditionTooltip(null);
      canvas.style.cursor = 'grab';
      if (lastHoveredBookId !== null) {
        lastHoveredBookId = null;
        callbacksRef.current.onHoverBook(null);
      }
      if (lastHoveredTradition !== null) {
        lastHoveredTradition = null;
        callbacksRef.current.scheduleClearHoveredTradition();
      }
    };

    // Wheel zoom-through detection when a book is selected; allow close zoom to admire gold-leaf cover & spine art
    const NORMAL_MIN_DISTANCE = 3.0;
    const BOOK_MIN_DISTANCE = 2.6;
    const ZOOM_APPROACH_START = 4.6;
    const ZOOM_THRESHOLD_DIST = 2.85;
    let overscrollCharge = 0;
    let lastZoomTriggerAt = 0;
    let lastReportedProgress = -1;

    const handleWheel = (e: WheelEvent) => {
      const st = stateRef.current;
      if (!st.selectedBookId || st.isDivingIntoBook || !callbacksRef.current.onZoomIntoBook) {
        overscrollCharge = 0;
        return;
      }

      const dist = camera.position.distanceTo(controls.target);
      if (e.deltaY < 0) {
        if (dist <= ZOOM_THRESHOLD_DIST + 0.75) {
          const impulse = THREE.MathUtils.clamp(Math.abs(e.deltaY) / 240, 0.2, 0.48);
          overscrollCharge = Math.min(1, overscrollCharge + impulse);
          if (overscrollCharge >= 0.99) {
            const now = performance.now();
            if (now - lastZoomTriggerAt > 950) {
              lastZoomTriggerAt = now;
              overscrollCharge = 0;
              callbacksRef.current.onZoomIntoBook(st.selectedBookId);
            }
          }
        }
      } else if (e.deltaY > 0) {
        overscrollCharge = Math.max(0, overscrollCharge - 0.5);
      }
    };

    canvas.addEventListener('pointerdown', handlePointerDown);
    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('pointerup', handlePointerUp);
    canvas.addEventListener('dblclick', handleDoubleClick);
    canvas.addEventListener('pointerleave', handlePointerLeave);
    canvas.addEventListener('wheel', handleWheel, { passive: true });

    // ResizeObserver for responsive canvas
    const resizeObserver = new ResizeObserver(() => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    });
    resizeObserver.observe(container);

    // Animation Loop
    let rafId = 0;
    let lastTime = performance.now();
    const projVec = new THREE.Vector3();
    const sectionPositions = [new THREE.Vector3(), new THREE.Vector3()];

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const st = stateRef.current;
      if (st.paused) {
        lastTime = now;
        return;
      }
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const elapsed = now * 0.001;
      const lerpAlpha = 1 - Math.exp(-7.5 * dt);

      const activeTradition = st.activeFocusTradition;
      const activeBookId = activeTradition ? null : st.activeFocusBookId;
      const activeBook = activeBookId ? st.booksById[activeBookId] : undefined;

      // Dynamic minDistance so users can zoom closer into a selected book
      controls.minDistance = st.isDivingIntoBook
        ? 0.4
        : st.selectedBookId && callbacksRef.current.onZoomIntoBook
          ? BOOK_MIN_DISTANCE
          : NORMAL_MIN_DISTANCE;

      // Smooth camera transition
      if (cameraAnim.active) {
        const camAlpha = 1 - Math.exp(-cameraAnim.speed * dt);
        camera.position.lerp(cameraAnim.targetCamPos, camAlpha);
        controls.target.lerp(cameraAnim.targetLookAt, camAlpha);
        if (
          camera.position.distanceToSquared(cameraAnim.targetCamPos) < 0.002 &&
          controls.target.distanceToSquared(cameraAnim.targetLookAt) < 0.002
        ) {
          cameraAnim.active = false;
        }
      }

      controls.update();

      // Update live zoom-through progress ring when zoomed close to a selected book
      let nextProgress = 0;
      if (st.isDivingIntoBook) {
        nextProgress = 1;
        overscrollCharge = 0;
      } else if (st.selectedBookId && callbacksRef.current.onZoomIntoBook) {
        overscrollCharge = Math.max(0, overscrollCharge - dt * 0.42);
        const dist = camera.position.distanceTo(controls.target);
        const prox = THREE.MathUtils.clamp(
          (ZOOM_APPROACH_START - dist) / (ZOOM_APPROACH_START - ZOOM_THRESHOLD_DIST),
          0,
          1
        );
        if (dist <= ZOOM_APPROACH_START) {
          nextProgress = THREE.MathUtils.clamp(prox * 0.65 + overscrollCharge * 0.35, 0, 1);
        }
      } else {
        overscrollCharge = 0;
      }
      const quantizedProgress = Math.round(nextProgress * 50) / 50;
      if (quantizedProgress !== lastReportedProgress) {
        lastReportedProgress = quantizedProgress;
        setZoomThroughProgress(quantizedProgress);
      }

      // Update book transforms, colors, and opacity
      for (const entry of bookEntries) {
        const isSelected = entry.book.id === st.selectedBookId;
        const isHovered = entry.book.id === st.hoveredBookId;
        const isPulledOut = Boolean(isSelected && !activeTradition);

        const moveAlpha = isPulledOut ? 1 - Math.exp(-6.2 * dt) : lerpAlpha;
        entry.currentPos.lerp(entry.targetPos, moveAlpha);
        entry.currentRotY = THREE.MathUtils.lerp(entry.currentRotY, entry.targetRotY, moveAlpha);

        let isTradConnected = false;
        let isTradPrimary = false;
        if (activeTradition && !entry.isFilteredOut) {
          const conn = getBookTraditionConnection(
            entry.book,
            activeTradition,
            st.manuscriptsById,
            st.activeCollectionMsIds
          );
          isTradConnected = conn.connected;
          isTradPrimary = conn.connected && !conn.isSecondary;
        }

        const targetLift = isPulledOut
          ? 0.24 + Math.sin(elapsed * 1.55) * 0.06
          : isHovered
            ? 0.2
            : isTradPrimary
              ? 0.12
              : isTradConnected
                ? 0.06
                : 0;
        entry.currentLift = THREE.MathUtils.lerp(entry.currentLift, targetLift, moveAlpha);

        const targetScaleY = isPulledOut
          ? THREE.MathUtils.clamp(4.45 / entry.height, 1.72, 3.35)
          : 1.0;
        const targetScaleZ = isPulledOut
          ? THREE.MathUtils.clamp(3.38 / entry.depth, 2.55, 4.35)
          : 1.0;
        const targetScaleX = isPulledOut
          ? THREE.MathUtils.clamp(targetScaleY * 1.08, 1.72, 3.15)
          : 1.0;

        entry.currentScaleX = THREE.MathUtils.lerp(entry.currentScaleX, targetScaleX, moveAlpha);
        entry.currentScaleY = THREE.MathUtils.lerp(entry.currentScaleY, targetScaleY, moveAlpha);
        entry.currentScaleZ = THREE.MathUtils.lerp(entry.currentScaleZ, targetScaleZ, moveAlpha);
        entry.group.scale.set(entry.currentScaleX, entry.currentScaleY, entry.currentScaleZ);

        entry.group.position.set(
          entry.currentPos.x,
          entry.currentPos.y + entry.currentLift,
          entry.currentPos.z
        );

        // Gently rock the pulled-out showcase book back & forth so its 24k gold cover & ribbed spine catch the light
        const rockY = isPulledOut ? Math.sin(elapsed * 1.15) * 0.30 : 0;
        const targetTiltX = isPulledOut ? -0.14 + Math.cos(elapsed * 0.85) * 0.03 : 0;
        entry.group.rotation.x = THREE.MathUtils.lerp(entry.group.rotation.x, targetTiltX, moveAlpha);
        entry.group.rotation.y = entry.currentRotY + rockY;

        entry.currentColor.lerp(entry.targetColor, lerpAlpha);
        entry.spineMat.color.copy(entry.currentColor);

        const isHeatmapHit = entry.targetEmissive > 0.01;
        const pulse = isHeatmapHit ? Math.sin(elapsed * 2.6 + entry.book.order * 0.28) * 0.08 : 0;
        entry.spineMat.emissiveIntensity = THREE.MathUtils.lerp(
          entry.spineMat.emissiveIntensity,
          Math.max(0, entry.targetEmissive + pulse),
          lerpAlpha
        );

        entry.currentOpacity = THREE.MathUtils.lerp(
          entry.currentOpacity,
          entry.targetOpacity,
          lerpAlpha
        );
        const op = entry.currentOpacity;
        const isOpaque = op >= 0.96;
        entry.spineMat.opacity = op;
        entry.spineMat.depthWrite = isOpaque;
        entry.ribMat.opacity = op;
        entry.ribMat.depthWrite = isOpaque;
        entry.headbandMat.opacity = op;
        entry.headbandMat.depthWrite = isOpaque;
        entry.pageMat.opacity = op;
        entry.pageMat.depthWrite = isOpaque;
        entry.inlayMat.opacity = op;
        entry.inlayMat.depthWrite = isOpaque;

        // Reveal embossed 24k gold-foil conceptual artwork on spine & covers when zoomed in close OR pulled out for preview
        const camDist = camera.position.distanceTo(entry.group.position);
        const zoomReveal = isPulledOut
          ? 1.0
          : THREE.MathUtils.clamp((19.5 - camDist) / 6.5, 0, 1);
        if (zoomReveal > 0.03 && !entry.goldLoaded) {
          const { spineTex, coverTex } = getOrCreateBookGoldTextures(entry.book);
          entry.spineGoldMat.map = spineTex;
          entry.spineGoldMat.emissiveMap = spineTex;
          entry.spineGoldMat.needsUpdate = true;
          entry.coverGoldMat.map = coverTex;
          entry.coverGoldMat.emissiveMap = coverTex;
          entry.coverGoldMat.needsUpdate = true;
          entry.goldLoaded = true;
        }
        const targetGoldOp = zoomReveal * op;
        entry.spineGoldMat.opacity = THREE.MathUtils.lerp(
          entry.spineGoldMat.opacity,
          targetGoldOp,
          lerpAlpha
        );
        entry.coverGoldMat.opacity = THREE.MathUtils.lerp(
          entry.coverGoldMat.opacity,
          targetGoldOp,
          lerpAlpha
        );

        entry.plinthMat.color.set(isHeatmapHit ? '#D89A20' : '#1E1B18');
        const basePlinth = isPulledOut
          ? 0
          : isHovered
            ? 0.35
            : isTradConnected
              ? 0.26
              : 0;
        const targetPlinth = isPulledOut
          ? 0
          : Math.max(basePlinth, isHeatmapHit ? 0.36 + Math.min(0.55, entry.targetEmissive * 0.58) : 0);
        entry.plinthMat.opacity = THREE.MathUtils.lerp(
          entry.plinthMat.opacity,
          targetPlinth,
          lerpAlpha
        );
        entry.plinthMesh.position.y = -entry.currentLift + 0.015;
      }

      // If an active book or tradition fan is sliding during layout toggle, keep its flow arcs anchored cleanly
      if (flowBuiltForBookId && flowBuiltForBookId === activeBookId) {
        const activeEntry = bookEntriesById.get(flowBuiltForBookId);
        if (
          activeEntry &&
          activeEntry.currentPos.distanceToSquared(flowBuiltBookPos) > 0.004
        ) {
          rebuildFlowArcs(flowBuiltForBookId, null);
        }
      } else if (
        flowBuiltForTradition &&
        flowBuiltForTradition === activeTradition &&
        flowBuiltSampleEntry &&
        flowBuiltSampleEntry.currentPos.distanceToSquared(flowBuiltSamplePos) > 0.02
      ) {
        rebuildFlowArcs(null, flowBuiltForTradition);
      }

      // Update monument bobbing, rotation, emissive highlight & halo
      const activeTradSet = new Set<ManuscriptTradition>();
      if (activeTradition) {
        activeTradSet.add(activeTradition);
      } else if (activeBook) {
        for (const s of activeBook.sourcePercentages) {
          if (s.tradition !== 'editorial_assumption' && s.percentage > 0) {
            activeTradSet.add(s.tradition);
          }
        }
        for (const c of activeBook.witnessCoveragePercentages) {
          if (c.percentage > 0) activeTradSet.add(c.tradition);
        }
        for (const msId of activeBook.manuscriptIds) {
          if (st.manuscriptsById[msId]?.tradition === 'pre_dss_hebrew') {
            activeTradSet.add('pre_dss_hebrew');
          }
        }
      }

      const hasFocus = Boolean(activeTradition || activeBook);
      for (const m of monolithMeshes) {
        const bob = Math.sin(elapsed * 1.1 + m.idx * 0.65) * 0.065;
        const isUsed = activeTradSet.has(m.def.tradition);
        const isDirectFocus = activeTradition === m.def.tradition;
        const targetY =
          m.def.position.y + bob + (isDirectFocus ? 0.28 : isUsed ? 0.16 : 0);
        m.group.position.y = THREE.MathUtils.lerp(m.group.position.y, targetY, lerpAlpha);
        m.visualGroup.rotation.y = Math.sin(elapsed * 0.35 + m.idx) * 0.08;

        const targetScale = isDirectFocus ? 1.12 : isUsed ? 1.04 : 1.0;
        const nextScale = THREE.MathUtils.lerp(m.visualGroup.scale.x, targetScale, lerpAlpha);
        m.visualGroup.scale.setScalar(nextScale);

        const targetOp = hasFocus ? (isUsed ? 1.0 : 0.34) : 0.96;
        for (const fm of m.fadeMats) {
          const mat = fm as THREE.MeshStandardMaterial;
          mat.opacity = THREE.MathUtils.lerp(mat.opacity, targetOp, lerpAlpha);
        }

        const targetEmissive = isDirectFocus ? 0.32 : isUsed ? 0.16 : 0.05;
        m.primaryMat.emissiveIntensity = THREE.MathUtils.lerp(
          m.primaryMat.emissiveIntensity,
          targetEmissive * 0.7,
          lerpAlpha
        );
        m.accentMat.emissiveIntensity = THREE.MathUtils.lerp(
          m.accentMat.emissiveIntensity,
          targetEmissive,
          lerpAlpha
        );

        const targetHalo = isDirectFocus
          ? 0.55 + Math.sin(elapsed * 3.0) * 0.12
          : isUsed
            ? 0.28
            : 0;
        m.haloMat.opacity = THREE.MathUtils.lerp(m.haloMat.opacity, targetHalo, lerpAlpha);
      }

      // Animate traveling beads along flow arcs (source monolith -> book)
      for (const arc of activeFlowArcs) {
        const u = (elapsed * arc.speed + arc.phase) % 1;
        arc.curve.getPointAt(u, arc.beadMesh.position);
      }

      renderer.render(scene, camera);

      // Project 3D monolith anchors into 2D HTML label coordinates
      const viewW = container.clientWidth;
      const viewH = container.clientHeight;

      for (const m of monolithMeshes) {
        const labelEl = monolithLabelRefs.current[m.def.tradition];
        if (!labelEl) continue;
        projVec.set(m.group.position.x, m.group.position.y + 1.12, m.group.position.z);
        projVec.project(camera);
        if (projVec.z >= 1 || projVec.z <= -1) {
          labelEl.style.display = 'none';
        } else {
          const sx = (projVec.x * 0.5 + 0.5) * viewW;
          const sy = (-projVec.y * 0.5 + 0.5) * viewH;
          labelEl.style.display = 'inline-block';
          labelEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
        }
      }

      // Project 2 gallery section captions
      if (st.layoutMode === 'canonical') {
        sectionPositions[0].set(
          (CANONICAL_RADIUS + 1.8) * Math.sin(-0.68),
          0.02,
          ARC_CENTER_Z - (CANONICAL_RADIUS + 1.8) * Math.cos(-0.68)
        );
        sectionPositions[1].set(
          (CANONICAL_RADIUS + 1.8) * Math.sin(0.56),
          0.02,
          ARC_CENTER_Z - (CANONICAL_RADIUS + 1.8) * Math.cos(0.56)
        );
      } else {
        sectionPositions[0].set(
          (CHRONO_RADIUS + 1.8) * Math.sin(-0.66),
          0.02,
          CHRONO_CENTER_Z - (CHRONO_RADIUS + 1.8) * Math.cos(-0.66)
        );
        sectionPositions[1].set(
          (CHRONO_RADIUS + 1.8) * Math.sin(0.66),
          0.02,
          CHRONO_CENTER_Z - (CHRONO_RADIUS + 1.8) * Math.cos(0.66)
        );
      }

      for (let i = 0; i < 2; i++) {
        const secEl = sectionLabelRefs.current[i];
        if (!secEl) continue;
        projVec.copy(sectionPositions[i]).project(camera);
        if (projVec.z >= 1 || projVec.z <= -1) {
          secEl.style.display = 'none';
        } else {
          const sx = (projVec.x * 0.5 + 0.5) * viewW;
          const sy = (-projVec.y * 0.5 + 0.5) * viewH;
          secEl.style.display = 'block';
          secEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
        }
      }

      // Project guided-tour book beacon onto the highlighted 3D volume (e.g. Isaiah)
      const beaconEl = tourBeaconRef.current;
      if (beaconEl) {
        const targetId = st.tourHighlightBookId;
        const entry = targetId ? bookEntriesById.get(targetId) : null;
        if (!entry) {
          beaconEl.style.display = 'none';
        } else {
          projVec
            .set(
              entry.group.position.x,
              entry.group.position.y + 0.58,
              entry.group.position.z
            )
            .project(camera);
          if (projVec.z >= 1 || projVec.z <= -1) {
            beaconEl.style.display = 'none';
          } else {
            const sx = (projVec.x * 0.5 + 0.5) * viewW;
            const sy = (-projVec.y * 0.5 + 0.5) * viewH;
            beaconEl.style.display = 'inline-flex';
            beaconEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
          }
        }
      }
      // Project floating 3D result count badges directly above each matching book at 60fps
      const activeHeatMap = st.heatmapCounts;
      for (const entry of bookEntries) {
        const badgeEl = heatmapBadgeRefs.current[entry.book.id];
        if (!badgeEl) continue;
        const hitCount = activeHeatMap ? activeHeatMap[entry.book.id] ?? 0 : 0;
        if (!activeHeatMap || hitCount <= 0 || entry.isFilteredOut) {
          badgeEl.style.display = 'none';
          continue;
        }
        projVec.set(
          entry.group.position.x,
          entry.group.position.y + entry.height * entry.currentScaleY + 0.26,
          entry.group.position.z
        );
        projVec.project(camera);
        if (projVec.z >= 1 || projVec.z <= -1) {
          badgeEl.style.display = 'none';
        } else {
          const sx = (projVec.x * 0.5 + 0.5) * viewW;
          const sy = (-projVec.y * 0.5 + 0.5) * viewH;
          if (sx < -40 || sx > viewW + 40 || sy < -40 || sy > viewH + 40) {
            badgeEl.style.display = 'none';
          } else {
            badgeEl.style.display = 'inline-flex';
            badgeEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
          }
        }
      }
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlsStart);
      controls.dispose();
      canvas.removeEventListener('pointerdown', handlePointerDown);
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerup', handlePointerUp);
      canvas.removeEventListener('dblclick', handleDoubleClick);
      canvas.removeEventListener('pointerleave', handlePointerLeave);
      canvas.removeEventListener('wheel', handleWheel);
      clearFlowArcs();
      disposeObject3D(scene);
      sharedUnitBox.dispose();
      sharedUnitPlane.dispose();
      sharedSpineArch.dispose();
      sharedPlinthRing.dispose();
      sharedBeadGeo.dispose();
      pedestalBaseGeo.dispose();
      pedestalStepGeo.dispose();
      monolithHaloGeo.dispose();
      monolithHitGeo.dispose();
      scrollBodyGeo.dispose();
      scrollCoreGeo.dispose();
      scrollRodGeo.dispose();
      scrollKnobGeo.dispose();
      scrollBandGeo.dispose();
      scrollFlapGeo.dispose();
      twinRollGeo.dispose();
      twinRodGeo.dispose();
      twinKnobGeo.dispose();
      twinMantleGeo.dispose();
      codexBoardGeo.dispose();
      codexSpineGeo.dispose();
      codexPagesGeo.dispose();
      codexRibGeo.dispose();
      codexClaspGeo.dispose();
      codexMedallionGeo.dispose();
      papyrusWrapBackGeo.dispose();
      papyrusWrapSpineGeo.dispose();
      papyrusLeafGeo.dispose();
      papyrusCordGeo.dispose();
      papyrusInkLineGeo.dispose();
      renderer.dispose();
      sceneActionsRef.current = null;
    };
  }, []);

  // Rebuild books if the books array identity changes (e.g. compiled dataset arrives)
  useEffect(() => {
    sceneActionsRef.current?.rebuildBooks();
  }, [books]);

  // Sync visual targets whenever layout, color, filter, heatmap, or selection/hover changes
  useEffect(() => {
    sceneActionsRef.current?.syncTargets();
  }, [
    layoutMode,
    colorMode,
    testamentFilter,
    searchQuery,
    selectedBookId,
    hoveredBookId,
    selectedTradition,
    hoveredTradition,
    effectiveSelectedCollectionId,
    manuscripts,
    heatmapCounts,
    heatmapStats,
  ]);

  // Rebuild 3D Bézier flow arcs when active focus book or tradition changes
  useEffect(() => {
    sceneActionsRef.current?.rebuildFlowArcs(activeFocusBookId, activeFocusTradition);
  }, [activeFocusBookId, activeFocusTradition, effectiveSelectedCollectionId]);

  const prevDivingRef = useRef<boolean>(false);

  // Keep camera zoomed out on book selection so all source lines remain visible
  useEffect(() => {
    const wasDiving = prevDivingRef.current;
    prevDivingRef.current = isDivingIntoBook;

    if (isDivingIntoBook && selectedBookId) {
      lastFramedBookIdRef.current = selectedBookId;
      sceneActionsRef.current?.diveIntoBook(selectedBookId);
      return;
    }

    if (selectedBookId && (selectedBookId !== lastFramedBookIdRef.current || wasDiving)) {
      lastFramedBookIdRef.current = selectedBookId;
    } else if (!selectedBookId) {
      lastFramedBookIdRef.current = null;
      setZoomThroughProgress(0);
    }
  }, [selectedBookId, isDivingIntoBook]);

  const handleResetCamera = () => {
    setExpandedTradition(null);
    handleSelectCollection(null);
    sceneActionsRef.current?.resetCamera();
  };

  // Tooltip computation
  const tooltipBook = tooltip ? booksById[tooltip.bookId] ?? null : null;
  const tooltipPos = useMemo(() => {
    if (!tooltip || !containerRef.current) return null;
    const w = containerRef.current.clientWidth;
    const h = containerRef.current.clientHeight;
    const cardW = 268;
    const cardH = 190;
    const left = Math.min(Math.max(12, tooltip.x + 18), Math.max(12, w - cardW - 16));
    const top = Math.min(Math.max(12, tooltip.y - 16), Math.max(12, h - cardH - 16));
    return { left, top };
  }, [tooltip]);

  const traditionTooltipPos = useMemo(() => {
    if (!traditionTooltip || !containerRef.current) return null;
    const w = containerRef.current.clientWidth;
    const h = containerRef.current.clientHeight;
    const cardW = 280;
    const cardH = 165;
    const left = Math.min(Math.max(12, traditionTooltip.x + 18), Math.max(12, w - cardW - 16));
    const top = Math.min(Math.max(12, traditionTooltip.y - 12), Math.max(12, h - cardH - 16));
    return { left, top };
  }, [traditionTooltip]);

  const selectedBook = selectedBookId ? booksById[selectedBookId] ?? null : null;

  if (webglUnavailable) {
    const normalizedQuery = normalizeSearchText(searchQuery.trim());
    const visibleBooks = books.filter((b) =>
      matchesFilters(b, testamentFilter, normalizedQuery, manuscriptsById)
    );
    return (
      <div className="b3d-fallback">
        <div className="b3d-fallback-card">
          <div className="eyebrow">{t('b3d.fallbackEyebrow')}</div>
          <h2 className="font-serif" style={{ margin: '6px 0 4px', fontSize: '1.7rem' }}>
            {t('b3d.fallbackTitle')}
          </h2>
          <p style={{ margin: 0, color: 'var(--ink-secondary)', fontSize: '0.9rem' }}>
            {t('b3d.fallbackDesc')}
          </p>

          <div className="b3d-fallback-traditions">
            <div className="eyebrow">
              {t('b3d.fallbackTrad')}
            </div>
            <div className="b3d-fallback-trad-grid">
              {MONOLITHS.map((m) => {
                const guide = TRADITION_GUIDES[m.tradition];
                const bookCount = traditionBookCounts.get(m.tradition) ?? 0;
                const isSelected = selectedTradition === m.tradition;
                return (
                  <button
                    key={m.tradition}
                    type="button"
                    className={`b3d-fallback-trad-btn ${isSelected ? 'is-active' : ''}`}
                    style={{ borderLeft: `3px solid ${getTraditionColor(m.tradition)}` }}
                    onClick={() => onSelectTradition?.(m.tradition)}
                  >
                    <span style={{ fontSize: '0.7rem', color: 'var(--ink-muted)' }} className="font-mono">
                      {m.era} · {bookCount} {bookCount === 1 ? t('b3d.bookOne') : t('b3d.bookMany')}
                    </span>
                    <span className="font-serif" style={{ fontSize: '1.02rem', fontWeight: 600 }}>
                      {guide.plainTitle}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {activeFocusTradition && drilldownCollections.length > 0 && (
            <div className="b3d-collection-bar is-inline" role="group" aria-label={t('b3d.colsAria', { label: localizeTradition(activeFocusTradition, lang) })}>
              <button
                type="button"
                className={`b3d-collection-pill ${!activeCollection ? 'is-active' : ''}`}
                style={!activeCollection ? { borderColor: getTraditionColor(activeFocusTradition) } : undefined}
                onClick={() => handleSelectCollection(null)}
              >
                <span
                  className="b3d-collection-dot"
                  style={{ backgroundColor: getTraditionColor(activeFocusTradition) }}
                  aria-hidden="true"
                />
                <span>{t('b3d.allTrad', { label: localizeTradition(activeFocusTradition, lang) })}</span>
              </button>
              {drilldownCollections.map((col) => {
                const isColActive = activeCollection?.id === col.id;
                return (
                  <button
                    key={col.id}
                    type="button"
                    className={`b3d-collection-pill ${isColActive ? 'is-active' : ''}`}
                    style={isColActive ? { borderColor: getTraditionColor(activeFocusTradition) } : undefined}
                    onClick={() => {
                      if (selectedTradition !== activeFocusTradition) {
                        onSelectTradition?.(activeFocusTradition);
                      }
                      handleSelectCollection(col.id);
                    }}
                    title={`${col.label} (${col.era})`}
                  >
                    <span>{col.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          )}

          {selectedBook && onZoomIntoBook && (
            <div className="b3d-fallback-selected-bar">
              <span>
                {t('b3d.selectedPrefix')} <strong>{selectedBook.name}</strong> ({t('b3d.chapters', { n: selectedBook.chapterCount })})
              </span>
              <button
                type="button"
                className="b3d-enter-btn"
                onClick={() => onZoomIntoBook(selectedBook.id)}
              >
                <span>{t('b3d.zoomInto')}</span>
                <ArrowDown size={12} />
              </button>
            </div>
          )}

          <div className="b3d-fallback-grid">
            {visibleBooks.map((book) => {
              const dom = getDominantTradition(book);
              const isSelected = book.id === selectedBookId;
              const hitCount = heatmapCounts ? heatmapCounts[book.id] ?? 0 : 0;
              return (
                <button
                  key={book.id}
                  type="button"
                  data-book-id={book.id}
                  className={`b3d-fallback-book ${isSelected ? 'is-selected' : ''} ${
                    hitCount > 0 ? 'has-xray-hits' : ''
                  }`}
                  style={{
                    borderTop: `3px solid ${getTraditionColor(dom)}`,
                    opacity: heatmapCounts && hitCount === 0 ? 0.35 : 1,
                  }}
                  onClick={() => {
                    if (hitCount > 0 && onOpenXRayBook) {
                      onOpenXRayBook(book.id);
                    } else {
                      onSelectBook(book.id);
                    }
                  }}
                  onDoubleClick={() => (onZoomIntoBook ?? onEnterBook)(book.id)}
                >
                  <div
                    className="font-mono"
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      fontSize: '0.7rem',
                      color: 'var(--ink-muted)',
                    }}
                  >
                    <span>#{book.order} · {localizeTestament(book.testament, lang)}</span>
                    {hitCount > 0 && (
                      <span
                        className="b3d-fallback-xray-pill"
                        data-testid={`xray-book-badge-${book.id}`}
                      >
                        {hitCount.toLocaleString()}
                      </span>
                    )}
                  </div>
                  <div className="font-serif" style={{ fontSize: '1.08rem', fontWeight: 600 }}>
                    {book.name}
                  </div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--ink-secondary)', marginTop: 4 }}>
                    {t('b3d.medianAge', { n: Math.round(book.medianOldestSourceAgeYears).toLocaleString() })}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="b3d-root">
      <canvas ref={canvasRef} className="b3d-canvas" aria-label={t('b3d.canvasAria')} />

      {/* Projected 3D Historical Source Tradition Station Buttons */}
      <div className="b3d-labels-layer">
        {MONOLITHS.map((m) => {
          const weight = activeTraditionWeights.get(m.tradition);
          const isSecondary = activeSecondaryTraditions.has(m.tradition);
          const isTradFocused = activeFocusTradition === m.tradition;
          const isActive = isTradFocused || weight !== undefined || isSecondary;
          const isDimmed =
            (Boolean(activeFocusTradition) && !isTradFocused) ||
            (Boolean(activeFocusBook) && !isActive);
          const connectedCount = traditionBookCounts.get(m.tradition) ?? 0;
          const guide = TRADITION_GUIDES[m.tradition];
          const tradColor = getTraditionColor(m.tradition);
          const hasSubCollections = getCollectionsForTradition(m.tradition).length > 0;
          const isExpandedHere = expandedTradition === m.tradition;

          return (
            <button
              key={m.tradition}
              type="button"
              ref={(el) => {
                monolithLabelRefs.current[m.tradition] = el;
              }}
              className={`b3d-monolith-label ${isActive ? 'is-active' : ''} ${isDimmed ? 'is-dimmed' : ''}`}
              style={
                isTradFocused
                  ? { zIndex: 6 }
                  : undefined
              }
              aria-label={
                hasSubCollections
                  ? t('b3d.expandTrad', { title: guide.plainTitle, label: t(`b3d.trad.${m.tradition}`) })
                  : t('b3d.exploreTrad', { title: guide.plainTitle, label: t(`b3d.trad.${m.tradition}`) })
              }
              aria-pressed={selectedTradition === m.tradition || isExpandedHere}
              onMouseEnter={() => setHoveredTraditionNow(m.tradition)}
              onMouseLeave={() => scheduleClearHoveredTradition()}
              onClick={() => handleTraditionMonumentClick(m.tradition)}
            >
              <span
                className="b3d-monolith-pill-inner"
                style={isTradFocused ? { borderColor: tradColor } : undefined}
              >
                <span
                  className="b3d-monolith-dot"
                  style={{ backgroundColor: tradColor }}
                  aria-hidden="true"
                />
                <span>{t(`b3d.trad.${m.tradition}`)}</span>
                {hasSubCollections && (
                  <ChevronDown
                    size={12}
                    style={{
                      opacity: 0.7,
                      transform: isExpandedHere ? 'rotate(180deg)' : 'none',
                      transition: 'transform 160ms ease',
                    }}
                    aria-hidden="true"
                  />
                )}
                {weight !== undefined && (
                  <span className="b3d-monolith-pct">{Math.round(weight)}%</span>
                )}
                {weight === undefined && isSecondary && (
                  <span className="b3d-monolith-pct">{t('b3d.witness')}</span>
                )}
                {isTradFocused && (
                  <span className="b3d-monolith-pct">{t('b3d.booksCount', { count: connectedCount })}</span>
                )}
              </span>
            </button>
          );
        })}

        <div
          ref={(el) => {
            sectionLabelRefs.current[0] = el;
          }}
          className="b3d-section-label"
          aria-hidden="true"
        >
          {layoutMode === 'canonical' ? t('b3d.ot39') : t('b3d.oldestMedian')}
        </div>
        <div
          ref={(el) => {
            sectionLabelRefs.current[1] = el;
          }}
          className="b3d-section-label"
          aria-hidden="true"
        >
          {layoutMode === 'canonical' ? t('b3d.nt27') : t('b3d.newestMedian')}
        </div>

        {/* Floating Gold Result Count Badges ABOVE Every Matching 3D Book */}
        {heatmapCounts &&
          books.map((book) => {
            const count = heatmapCounts[book.id] ?? 0;
            if (count <= 0) return null;
            return (
              <button
                key={`xray-badge-${book.id}`}
                ref={(el) => {
                  heatmapBadgeRefs.current[book.id] = el;
                }}
                type="button"
                className="b3d-xray-count-badge"
                data-testid={`xray-book-badge-${book.id}`}
                style={{ display: 'none' }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (onOpenXRayBook) {
                    onOpenXRayBook(book.id);
                  } else {
                    onEnterBook(book.id);
                  }
                }}
                title={t('b3d.xrayTitle', { book: book.name, count: count.toLocaleString() })}
                aria-label={t('b3d.xrayAria', { book: book.name, count })}
              >
                {count.toLocaleString()}
              </button>
            );
          })}

        {tourHighlightBookId && booksById[tourHighlightBookId] && (
          <button
            ref={tourBeaconRef}
            type="button"
            className="b3d-tour-beacon"
            data-testid="tour-3d-book-beacon"
            style={{ display: 'none' }}
            onClick={(e) => {
              e.stopPropagation();
              onSelectBook(tourHighlightBookId);
            }}
            aria-label={t('b3d.selectBeacon', { book: booksById[tourHighlightBookId].name })}
          >
            <span className="b3d-tour-beacon-pulse" aria-hidden="true" />
            <span className="b3d-tour-beacon-tag">
              {booksById[tourHighlightBookId].name}
            </span>
          </button>
        )}
      </div>

      {/* Minimal Archival Floating Toolbar: Visual | Table + Reset Camera */}
      <div className="b3d-toolbar">
        <div className="b3d-toolbar-row">
          {onChangeExploreMode && (
            <div className="b3d-control-group" role="group" aria-label={t('b3d.modeAria')}>
              <button
                type="button"
                className={`b3d-seg-btn ${exploreMode === 'visual' ? 'is-active' : ''}`}
                onClick={() => onChangeExploreMode('visual')}
                data-testid="explore-mode-visual"
              >
                <Compass size={13} style={{ marginRight: 5, verticalAlign: '-2px' }} />
                <span>{t('b3d.visual')}</span>
              </button>
              <button
                type="button"
                className={`b3d-seg-btn ${exploreMode === 'table' ? 'is-active' : ''}`}
                onClick={() => onChangeExploreMode('table')}
                data-testid="explore-mode-table"
              >
                <Table2 size={13} style={{ marginRight: 5, verticalAlign: '-2px' }} />
                <span>{t('b3d.table')}</span>
              </button>
            </div>
          )}

          <button
            type="button"
            className="b3d-reset-btn"
            onClick={handleResetCamera}
            title={t('b3d.resetTitle')}
          >
            <RotateCcw size={13} />
            <span>{t('b3d.reset')}</span>
          </button>
        </div>

        {heatmapStats && (
          <div className="b3d-xray-banner" data-testid="b3d-xray-banner">
            <span className="b3d-xray-dot" aria-hidden="true" />
            <span>
              <strong>{t('b3d.xrayPrefix', { label: heatmapLabel || heatmapMode || t('b3d.match') })}</strong> ·{' '}
              {t('b3d.xrayHits', { hits: heatmapStats.totalHits.toLocaleString(), books: heatmapStats.bookCount })}
            </span>
            {onClearHeatmap && (
              <button
                type="button"
                className="b3d-xray-clear"
                onClick={onClearHeatmap}
                data-testid="b3d-xray-clear-btn"
                title={t('b3d.clearXray')}
              >
                <X size={12} />
                <span>{t('b3d.clear')}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Floating 2-Tier Collection Drill-Down Pill Bar — stays open on hover & pins in-scene without opening right drawer */}
      {activeFocusTradition && drilldownCollections.length > 0 && (
        <div
          className="b3d-collection-bar"
          role="group"
          aria-label={t('b3d.subcolsAria', { label: localizeTradition(activeFocusTradition, lang) })}
          data-testid="b3d-collection-bar"
          onMouseEnter={() => setHoveredTraditionNow(activeFocusTradition)}
          onMouseLeave={() => scheduleClearHoveredTradition()}
        >
          <button
            type="button"
            className={`b3d-collection-pill ${!activeCollection ? 'is-active' : ''}`}
            style={
              !activeCollection
                ? { borderColor: getTraditionColor(activeFocusTradition) }
                : undefined
            }
            aria-pressed={!activeCollection}
            onClick={() => {
              onSelectBook(null);
              setExpandedTradition(activeFocusTradition);
              handleSelectCollection(null);
            }}
          >
            <span
              className="b3d-collection-dot"
              style={{ backgroundColor: getTraditionColor(activeFocusTradition) }}
              aria-hidden="true"
            />
            <span>{t('b3d.allTrad', { label: localizeTradition(activeFocusTradition, lang) })}</span>
          </button>

          {drilldownCollections.map((col) => {
            const isColActive = activeCollection?.id === col.id;
            return (
              <button
                key={col.id}
                type="button"
                className={`b3d-collection-pill ${isColActive ? 'is-active' : ''}`}
                style={
                  isColActive
                    ? { borderColor: getTraditionColor(activeFocusTradition) }
                    : undefined
                }
                aria-pressed={isColActive}
                onClick={() => {
                  onSelectBook(null);
                  setExpandedTradition(activeFocusTradition);
                  handleSelectCollection(isColActive ? null : col.id);
                }}
                title={`${col.label} (${col.era})`}
                data-testid={`b3d-collection-chip-${col.id}`}
              >
                <span>{col.shortLabel}</span>
              </button>
            );
          })}

          {onSelectTradition && (
            <button
              type="button"
              className="b3d-collection-guide-btn"
              onClick={() => onSelectTradition(activeFocusTradition)}
              title={t('b3d.openGuide', { label: localizeTradition(activeFocusTradition, lang) })}
              data-testid="b3d-collection-open-guide"
            >
              <span>{t('b3d.guide')}</span>
              <ArrowRight size={11} />
            </button>
          )}

          {expandedTradition === activeFocusTradition && (
            <button
              type="button"
              className="b3d-collection-close-btn"
              onClick={() => {
                setExpandedTradition(null);
                setHoveredTraditionNow(null);
                handleSelectCollection(null);
              }}
              aria-label={t('b3d.collapseTrad', { label: localizeTradition(activeFocusTradition, lang) })}
              title={t('b3d.collapse')}
            >
              <X size={12} />
            </button>
          )}
        </div>
      )}

      {/* Hover Tooltip — Book */}
      {tooltipBook && tooltipBook.id !== selectedBookId && tooltipPos && (
        <div
          className="b3d-tooltip"
          style={{ left: tooltipPos.left, top: tooltipPos.top }}
          role="status"
        >
          <div className="b3d-tooltip-eyebrow">
            {t('b3d.bookOrder', { order: tooltipBook.order })}{' '}
            {tooltipBook.testament === 'OT' ? t('b3d.ot') : t('b3d.nt')} ·{' '}
            {tooltipBook.category}
          </div>
          <div className="b3d-tooltip-title">{tooltipBook.name}</div>
          <div className="b3d-tooltip-grid">
            <div className="b3d-tooltip-row">
              <span className="b3d-tooltip-key">{t('b3d.domSource')}</span>
              <span className="b3d-tooltip-val">
                <span
                  className="legend-swatch"
                  style={{
                    backgroundColor: getTraditionColor(getDominantTradition(tooltipBook)),
                  }}
                />
                <span>
                  {TRADITION_META[getDominantTradition(tooltipBook) ?? 'masoretic']?.shortLabel ??
                    localizeTradition(getDominantTradition(tooltipBook) ?? 'masoretic', lang)}
                  {tooltipBook.sourcePercentages[0]
                    ? ` (${tooltipBook.sourcePercentages[0].percentage}%)`
                    : ''}
                </span>
              </span>
            </div>
            <div className="b3d-tooltip-row">
              <span className="b3d-tooltip-key">{t('b3d.medSourceAge')}</span>
              <span className="b3d-tooltip-val font-mono">
                {t('b3d.yrs', { n: Math.round(tooltipBook.medianOldestSourceAgeYears).toLocaleString() })}
              </span>
            </div>
            <div className="b3d-tooltip-row">
              <span className="b3d-tooltip-key">{t('b3d.oldestWitness')}</span>
              <span className="b3d-tooltip-val">
                {manuscriptsById[tooltipBook.oldestSourceManuscriptId]?.siglum ??
                  tooltipBook.oldestSourceManuscriptId}{' '}
                · {tooltipBook.oldestSourceDateDisplay}
              </span>
            </div>
          </div>
          <div className="b3d-tooltip-hint">
            {t('b3d.bookHint')}
          </div>
        </div>
      )}

      {/* Hover Tooltip — Scroll/Codex Monument */}
      {traditionTooltip && traditionTooltipPos && !tooltipBook && (
        <div
          className="b3d-tooltip"
          style={{ left: traditionTooltipPos.left, top: traditionTooltipPos.top }}
          role="status"
        >
          <div
            className="b3d-tooltip-eyebrow"
            style={{ color: getTraditionColor(traditionTooltip.tradition) }}
          >
            {TRADITION_GUIDES[traditionTooltip.tradition].dateSpan}
          </div>
          <div className="b3d-tooltip-title" style={{ fontSize: '1.14rem', marginBottom: 6 }}>
            {TRADITION_GUIDES[traditionTooltip.tradition].plainTitle}
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)', lineHeight: 1.4 }}>
            {TRADITION_GUIDES[traditionTooltip.tradition].subtitle}
          </div>
          <div className="b3d-tooltip-hint">
            {t('b3d.tradHint', { count: traditionBookCounts.get(traditionTooltip.tradition) ?? 0 })}
          </div>
        </div>
      )}

      {/* Subtle Live Zoom-Through Progress Ring when zoomed very close to a selected book */}
      {selectedBook && onZoomIntoBook && (zoomThroughProgress > 0.14 || isDivingIntoBook) && (
        <div className="b3d-zoom-progress-pill has-inspector" role="status" aria-live="polite">
          <svg className="b3d-zoom-ring" viewBox="0 0 28 28" aria-hidden="true">
            <circle className="b3d-zoom-ring-track" cx="14" cy="14" r="10.5" />
            <circle
              className="b3d-zoom-ring-fill"
              cx="14"
              cy="14"
              r="10.5"
              strokeDasharray={2 * Math.PI * 10.5}
              strokeDashoffset={
                2 * Math.PI * 10.5 * (1 - (isDivingIntoBook ? 1 : zoomThroughProgress))
              }
            />
          </svg>
          <span>
            {isDivingIntoBook
              ? t('b3d.openingOverview', { book: selectedBook.name })
              : t('b3d.keepScrolling')}
          </span>
        </div>
      )}

      {/* Single Clear CTA Prompt when browsing the 66 books */}
      {!selectedBook && (
        <div className="b3d-bottom-hint">
          <span>
            {t('b3d.bottomHint')}
          </span>
        </div>
      )}
    </div>
  );
};
