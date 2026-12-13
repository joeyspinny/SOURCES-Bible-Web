import type {
  SpixDatasetDescriptor,
  SpixDocument,
  SpixPrPatch,
  SpixPrPatchChange,
  SpixProvenanceStatus,
  SpixRegion,
  SpixSurface,
  SpixWord,
} from '../types/spix';
import { assetUrl } from './assetUrl';

export const SPIX_REPO_URL = 'https://github.com/joeyspinny/scripture-pixels';
export const SPIX_EDIT_STORAGE_KEY = 'sources_spix_word_edits_v1';

export const SPIX_STATUS_LABELS: Record<SpixProvenanceStatus, string> = {
  human_verified: 'Human Verified',
  moe_consensus: 'MoE Consensus',
  needs_review: 'Needs Review',
  auto_aligned: 'Auto-Aligned',
  approximate: 'Approximate',
  flagged_unmatchable: 'Flagged',
};

export const SPIX_TIER_LABELS: Record<string, string> = {
  tier1_consensus: 'Tier 1 Consensus',
  tier2_anomaly: 'Tier 2 Anomaly',
  tier3_philological: 'Tier 3 Philological',
};

export const SPIX_JUDGE_VERDICT_LABELS: Record<string, string> = {
  clean_match: 'Clean match',
  boundary_shift: 'Boundary shift',
  orthographic: 'Orthographic variant',
  nomen_sacrum: 'Nomen sacrum',
  variant_or_omission: 'Variant or omission',
  stain_uncertain: 'Stain / damaged ink',
  marginalia_insertion: 'Marginalia insertion',
};

export const SPIX_FLAG_REASONS = [
  { value: 'lacuna', label: 'Lacuna / Missing parchment' },
  { value: 'damage', label: 'Ink damage / Illegible' },
  { value: 'variant_omission', label: 'Textual omission in witness' },
  { value: 'unclear_ink', label: 'Uncertain word boundary' },
  { value: 'other', label: 'Other paleographic issue' },
] as const;

export const SPIX_SCRIBE_HANDS = [
  { value: 'original', label: 'Original scribe' },
  { value: 'corrector_1', label: 'Corrector 1' },
  { value: 'corrector_2', label: 'Corrector 2' },
  { value: 'marginalia', label: 'Marginalia' },
  { value: 'unknown', label: 'Unknown' },
] as const;

export const SPIX_RELATIONS = [
  { value: 'exact', label: 'Exact match' },
  { value: 'nomen_sacrum', label: 'Nomen sacrum' },
  { value: 'orthographic', label: 'Orthographic variant' },
  { value: 'variant', label: 'Textual variant' },
  { value: 'ketiv_qere', label: 'Ketiv / Qere' },
  { value: 'addition', label: 'Witness addition' },
  { value: 'omission', label: 'Witness omission' },
  { value: 'lacuna', label: 'Lacuna' },
] as const;

export const SPIX_EXCEPTION_STATUSES = new Set<SpixProvenanceStatus>([
  'needs_review',
  'approximate',
  'auto_aligned',
]);

export const SPIX_DATASETS: SpixDatasetDescriptor[] = [
  {
    id: 'leningrad-jonah',
    bookId: 'jonah',
    bookName: 'Jonah',
    usfmBook: 'JON',
    sourcesManuscriptId: 'leningrad-codex',
    witnessLabel: 'Leningrad Codex (Jonah 1–4)',
    shelfmark: 'Firkovich B 19a · fols. 312v–313v',
    dateDisplay: 'c. 1008–1009 CE',
    scopeLabel: 'Complete OT Book · 4 ch. · 48 vv.',
    isCompleteBook: true,
    isRtl: true,
    chapters: [1, 2, 3, 4],
    jsonFile: 'leningrad_jonah_complete.spix.json',
  },
  {
    id: 'vaticanus-1jn',
    bookId: '1-john',
    bookName: '1 John',
    usfmBook: '1JN',
    sourcesManuscriptId: 'codex-vaticanus',
    witnessLabel: 'Codex Vaticanus (1 John 1–5)',
    shelfmark: 'Vat.gr.1209 · pp. 1437–1442',
    dateDisplay: 'c. 300–325 CE',
    scopeLabel: 'Complete NT Book · 5 ch. · 105 vv.',
    isCompleteBook: true,
    isRtl: false,
    chapters: [1, 2, 3, 4, 5],
    jsonFile: 'vaticanus_1jn_complete.spix.json',
  },
  {
    id: 'leningrad-gen-1',
    bookId: 'genesis',
    bookName: 'Genesis',
    usfmBook: 'GEN',
    sourcesManuscriptId: 'leningrad-codex',
    witnessLabel: 'Leningrad Codex (Gen 1:1–5)',
    shelfmark: 'Firkovich B 19a · fol. 1v',
    dateDisplay: 'c. 1008–1009 CE',
    scopeLabel: 'Gen 1:1–5 · 45 words',
    isCompleteBook: false,
    isRtl: true,
    chapters: [1],
    verseRangeForChapter: { 1: { min: 1, max: 5 } },
    jsonFile: 'leningrad_gen_1_1_5.spix.json',
  },
  {
    id: 'vaticanus-jhn-1',
    bookId: 'john',
    bookName: 'John',
    usfmBook: 'JHN',
    sourcesManuscriptId: 'codex-vaticanus',
    witnessLabel: 'Codex Vaticanus (John 1:1–8)',
    shelfmark: 'Vat.gr.1209 · p. 1349',
    dateDisplay: 'c. 300–325 CE',
    scopeLabel: 'John 1:1–8 · 94 words',
    isCompleteBook: false,
    isRtl: false,
    chapters: [1],
    verseRangeForChapter: { 1: { min: 1, max: 8 } },
    jsonFile: 'vaticanus_jhn_1_1_8.spix.json',
  },
];

const USFM_TO_BOOK_ID: Record<string, string> = {
  GEN: 'genesis',
  JON: 'jonah',
  JHN: 'john',
  '1JN': '1-john',
};

export function usfmBookToBookId(usfmBook: string): string | null {
  return USFM_TO_BOOK_ID[usfmBook.trim().toUpperCase()] ?? null;
}

export function findSpixDatasetForPassage(
  bookId: string | null | undefined,
  chapter: number | null | undefined,
  verse?: number | null,
  datasets: SpixDatasetDescriptor[] = SPIX_DATASETS,
): SpixDatasetDescriptor | null {
  if (!bookId || !chapter) return null;
  const normBook = bookId.trim().toLowerCase();
  for (const ds of datasets) {
    if (ds.bookId !== normBook) continue;
    if (!ds.chapters.includes(chapter)) continue;
    if (verse != null && ds.verseRangeForChapter?.[chapter]) {
      const range = ds.verseRangeForChapter[chapter];
      if (verse < range.min || verse > range.max) continue;
    }
    return ds;
  }
  return null;
}

export function findSpixDatasetsForBook(
  bookId: string | null | undefined,
  datasets: SpixDatasetDescriptor[] = SPIX_DATASETS,
): SpixDatasetDescriptor[] {
  if (!bookId) return [];
  const norm = bookId.trim().toLowerCase();
  return datasets.filter((ds) => ds.bookId === norm);
}

export function findSpixDatasetsForManuscript(
  manuscriptId: string | null | undefined,
  datasets: SpixDatasetDescriptor[] = SPIX_DATASETS,
): SpixDatasetDescriptor[] {
  if (!manuscriptId) return [];
  const norm = manuscriptId.trim().toLowerCase();
  return datasets.filter((ds) => ds.sourcesManuscriptId === norm);
}

export function parseSpixVerseRef(verseRef: string): {
  usfmBook: string;
  chapter: number | null;
  verse: number | null;
} {
  const m = String(verseRef || '')
    .trim()
    .match(/^([1-3]?[A-Za-z]+)\s+(\d+):(\d+)/);
  if (!m) {
    return { usfmBook: '', chapter: null, verse: null };
  }
  return {
    usfmBook: m[1].toUpperCase(),
    chapter: Number(m[2]),
    verse: Number(m[3]),
  };
}

export function getSpixSurfaces(doc: SpixDocument): SpixSurface[] {
  if (Array.isArray(doc.surfaces) && doc.surfaces.length > 0) {
    return doc.surfaces;
  }
  return doc.surface ? [doc.surface] : [];
}

export function getSpixSurfaceById(
  doc: SpixDocument,
  surfaceId: string | null | undefined,
): SpixSurface | null {
  const surfs = getSpixSurfaces(doc);
  if (!surfs.length) return null;
  if (!surfaceId) return surfs[0];
  return surfs.find((s) => s.surface_id === surfaceId) ?? surfs[0];
}

export function getSpixWordSurfaceId(doc: SpixDocument, word: SpixWord): string {
  const primary = doc.surface?.surface_id ?? '';
  if (word.surface_id) return word.surface_id;
  if (word.regions?.length) {
    const regSurf = word.regions.find((r) => Boolean(r.surface_id))?.surface_id;
    if (regSurf) return regSurf;
  }
  return primary;
}

export function resolveSpixSurfaceImageUrl(surface: SpixSurface | null): string {
  if (!surface) return '';
  if (surface.fallback_image_url) {
    if (/^https?:\/\//i.test(surface.fallback_image_url)) {
      return surface.fallback_image_url;
    }
    const clean = surface.fallback_image_url.replace(/^\/+/, '');
    const basename = clean.split('/').pop() || clean;
    return assetUrl(`/data/scripture-pixels/images/${basename}`);
  }
  if (surface.iiif_image_service) {
    return `${surface.iiif_image_service.replace(/\/$/, '')}/full/max/0/default.jpg`;
  }
  return '';
}

export function isSpixRtlDocument(doc: SpixDocument): boolean {
  if (doc.witness.reading_direction) {
    return doc.witness.reading_direction === 'rtl';
  }
  return doc.witness.language === 'hbo' || doc.witness.language === 'arc';
}

export function isSpixExceptionWord(word: SpixWord): boolean {
  return SPIX_EXCEPTION_STATUSES.has(word.provenance.status);
}

export function computeSpixBBox(
  polygon: Array<[number, number]>,
): [number, number, number, number] {
  if (!polygon.length) return [0, 0, 0, 0];
  let minX = 1;
  let minY = 1;
  let maxX = 0;
  let maxY = 0;
  for (const [px, py] of polygon) {
    if (px < minX) minX = px;
    if (py < minY) minY = py;
    if (px > maxX) maxX = px;
    if (py > maxY) maxY = py;
  }
  const clamp = (n: number) => Math.max(0, Math.min(1, n));
  const round4 = (n: number) => Math.round(n * 10000) / 10000;
  const cx1 = clamp(minX);
  const cy1 = clamp(minY);
  const cx2 = clamp(maxX);
  const cy2 = clamp(maxY);
  return [round4(cx1), round4(cy1), round4(Math.max(0, cx2 - cx1)), round4(Math.max(0, cy2 - cy1))];
}

export function createStarterSpixRegion(cx = 0.5, cy = 0.5, surfaceId?: string): SpixRegion {
  const hw = 0.04;
  const hh = 0.018;
  const clamp = (n: number) => Math.max(0, Math.min(1, n));
  const round4 = (n: number) => Math.round(n * 10000) / 10000;
  const x1 = clamp(cx - hw);
  const y1 = clamp(cy - hh);
  const x2 = clamp(cx + hw);
  const y2 = clamp(cy + hh);
  const polygon: Array<[number, number]> = [
    [round4(x1), round4(y1)],
    [round4(x2), round4(y1)],
    [round4(x2), round4(y2)],
    [round4(x1), round4(y2)],
  ];
  return {
    coord_space: 'normalized_0_1',
    polygon,
    bbox: computeSpixBBox(polygon),
    line_index: 0,
    column_index: 0,
    part_index: 0,
    ...(surfaceId ? { surface_id: surfaceId } : {}),
  };
}

export function getSpixCleanLinePeers(doc: SpixDocument, word: SpixWord): SpixWord[] {
  if (word.provenance.status !== 'moe_consensus') return [];
  const r0 = word.regions?.[0];
  if (!r0) return [];
  const primarySid = doc.surface?.surface_id ?? '';
  const surfId = r0.surface_id || primarySid;
  const colIdx = r0.column_index ?? 0;
  const lineIdx = r0.line_index ?? 0;

  return doc.words.filter((w) => {
    if (w.provenance.status !== 'moe_consensus') return false;
    return (w.regions || []).some(
      (r) =>
        (r.surface_id || primarySid) === surfId &&
        (r.column_index ?? 0) === colIdx &&
        (r.line_index ?? 0) === lineIdx,
    );
  });
}

// ---------------------------------------------------------------------------
// LocalStorage Persistence & Caching
// ---------------------------------------------------------------------------

type StoredWordOverrideMap = Record<
  string,
  Record<
    string,
    {
      regions: SpixRegion[];
      scribe_hand: string;
      relation: string;
      notes: string | null;
      provenance: SpixWord['provenance'];
    }
  >
>;

function loadStoredOverrides(): StoredWordOverrideMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(SPIX_EDIT_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as StoredWordOverrideMap) : {};
  } catch {
    return {};
  }
}

function writeStoredOverrides(map: StoredWordOverrideMap): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SPIX_EDIT_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function saveSpixWordEdits(docId: string, words: SpixWord[]): void {
  const all = loadStoredOverrides();
  const docEdits = all[docId] ? { ...all[docId] } : {};
  for (const w of words) {
    docEdits[w.id] = {
      regions: JSON.parse(JSON.stringify(w.regions)) as SpixRegion[],
      scribe_hand: w.scribe_hand,
      relation: w.relation,
      notes: w.notes ?? null,
      provenance: JSON.parse(JSON.stringify(w.provenance)) as SpixWord['provenance'],
    };
  }
  all[docId] = docEdits;
  writeStoredOverrides(all);
}

export function clearSpixDocumentEdits(docId: string): void {
  const all = loadStoredOverrides();
  if (all[docId]) {
    delete all[docId];
    writeStoredOverrides(all);
  }
}

export function applyStoredEditsToDoc(originalDoc: SpixDocument): SpixDocument {
  const doc: SpixDocument = JSON.parse(JSON.stringify(originalDoc)) as SpixDocument;
  const all = loadStoredOverrides();
  const docEdits = all[doc.document_id];
  if (!docEdits) return doc;
  doc.words = doc.words.map((w) => {
    const patch = docEdits[w.id];
    if (!patch) return w;
    return {
      ...w,
      regions: JSON.parse(JSON.stringify(patch.regions)) as SpixRegion[],
      scribe_hand: patch.scribe_hand,
      relation: patch.relation,
      notes: patch.notes,
      provenance: JSON.parse(JSON.stringify(patch.provenance)) as SpixWord['provenance'],
    };
  });
  return doc;
}

export function buildSpixPrPatch(
  doc: SpixDocument,
  originalDoc: SpixDocument,
): SpixPrPatch {
  const origById = new Map(originalDoc.words.map((w) => [w.id, w]));
  const changes: SpixPrPatchChange[] = [];

  for (const w of doc.words) {
    const o = origById.get(w.id);
    if (!o) continue;
    const changed =
      JSON.stringify(w.regions) !== JSON.stringify(o.regions) ||
      w.scribe_hand !== o.scribe_hand ||
      w.relation !== o.relation ||
      (w.notes ?? null) !== (o.notes ?? null) ||
      w.provenance.status !== o.provenance.status ||
      (w.provenance.flag_reason ?? null) !== (o.provenance.flag_reason ?? null);

    if (changed) {
      changes.push({
        word_id: w.id,
        verse_ref: w.verse_ref,
        surface_id: getSpixWordSurfaceId(doc, w) || null,
        canonical_word_ids: w.canonical_word_ids,
        previous_status: o.provenance.status,
        new_status: w.provenance.status,
        flag_reason: w.provenance.flag_reason ?? null,
        scribe_hand: w.scribe_hand,
        relation: w.relation,
        notes: w.notes ?? null,
        regions: w.regions,
        provenance: w.provenance,
      });
    }
  }

  return {
    patch_schema: 'scripture-pixels-pr-patch/1.1',
    repository: SPIX_REPO_URL,
    document_id: doc.document_id,
    witness_id: doc.witness.witness_id,
    surfaces_count: getSpixSurfaces(doc).length,
    surface_id: doc.surface.surface_id,
    created_at: new Date().toISOString(),
    edits_count: changes.length,
    changes,
  };
}

// ---------------------------------------------------------------------------
// Async Document Fetching & Caching
// ---------------------------------------------------------------------------

const rawDocCache = new Map<string, SpixDocument>();
const docInFlight = new Map<string, Promise<SpixDocument>>();
let cachedManifestDatasets: SpixDatasetDescriptor[] | null = null;
let manifestInFlight: Promise<SpixDatasetDescriptor[]> | null = null;

export async function loadSpixManifestDatasets(): Promise<SpixDatasetDescriptor[]> {
  if (cachedManifestDatasets) return cachedManifestDatasets;
  if (manifestInFlight) return manifestInFlight;

  manifestInFlight = (async () => {
    try {
      const res = await fetch(assetUrl('/data/scripture-pixels/manifest.json'));
      if (res.ok) {
        const json = (await res.json()) as { datasets?: SpixDatasetDescriptor[] };
        if (Array.isArray(json?.datasets) && json.datasets.length > 0) {
          cachedManifestDatasets = json.datasets;
          return cachedManifestDatasets;
        }
      }
    } catch {
      // Fallback to static descriptors
    }
    cachedManifestDatasets = SPIX_DATASETS;
    return SPIX_DATASETS;
  })().finally(() => {
    manifestInFlight = null;
  });

  return manifestInFlight;
}

export async function loadSpixDocument(
  descriptor: SpixDatasetDescriptor,
): Promise<{ originalDoc: SpixDocument; workingDoc: SpixDocument }> {
  const cached = rawDocCache.get(descriptor.id);
  if (cached) {
    return {
      originalDoc: cached,
      workingDoc: applyStoredEditsToDoc(cached),
    };
  }

  let promise = docInFlight.get(descriptor.id);
  if (!promise) {
    const url = assetUrl(`/data/scripture-pixels/${descriptor.jsonFile}`);
    promise = fetch(url)
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`Unable to load ${descriptor.jsonFile} (HTTP ${res.status})`);
        }
        const parsed = (await res.json()) as SpixDocument;
        rawDocCache.set(descriptor.id, parsed);
        return parsed;
      })
      .finally(() => {
        docInFlight.delete(descriptor.id);
      });
    docInFlight.set(descriptor.id, promise);
  }

  const originalDoc = await promise;
  return {
    originalDoc,
    workingDoc: applyStoredEditsToDoc(originalDoc),
  };
}
