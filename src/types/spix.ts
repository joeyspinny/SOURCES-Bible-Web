export type SpixSchemaVersion = '1.0.0' | '1.1.0';

export type SpixProvenanceStatus =
  | 'auto_aligned'
  | 'moe_consensus'
  | 'needs_review'
  | 'human_verified'
  | 'flagged_unmatchable'
  | 'approximate';

export type SpixConsensusTier =
  | 'tier1_consensus'
  | 'tier2_anomaly'
  | 'tier3_philological';

export type SpixJudgeVerdict =
  | 'clean_match'
  | 'boundary_shift'
  | 'orthographic'
  | 'nomen_sacrum'
  | 'variant_or_omission'
  | 'stain_uncertain'
  | 'marginalia_insertion';

export type SpixFlagReason =
  | 'lacuna'
  | 'damage'
  | 'variant_omission'
  | 'unclear_ink'
  | 'other';

export type SpixApparatusCategory =
  | 'scribal_omission'
  | 'corrector1_marginalia'
  | 'scribal_error_corrected'
  | 'known_codex_variant'
  | 'word_order_transposition'
  | 'corrector2_reinker'
  | 'codex_orthography'
  | 'physical_stain_unclear';

export interface SpixTextualCriticism {
  apparatus_category?: SpixApparatusCategory;
  critical_base?: string | null;
  witness_firsthand?: string | null;
  corrector_readings?: Array<{ hand: string; text: string }>;
  source?: string | null;
  scholarly_note?: string | null;
}

export interface SpixProvenanceExperts {
  layout_snr?: number;
  aligner_score?: number;
  aligner_method?: string;
  vlm_blind_text?: string | null;
  vlm_edit_distance?: number | null;
  vlm_damage_flag?: boolean;
  judge_verdict?: SpixJudgeVerdict | null;
  judge_rationale?: string | null;
  consensus_tier?: SpixConsensusTier;
  paleography_resolution?: string | null;
}

export interface SpixProvenance {
  method: string;
  confidence: number;
  status: SpixProvenanceStatus;
  flag_reason?: SpixFlagReason | null;
  reviewer?: string | null;
  updated_at: string;
  notes?: string | null;
  experts?: SpixProvenanceExperts;
}

export interface SpixRegion {
  coord_space: 'normalized_0_1';
  polygon: Array<[number, number]>;
  bbox: [number, number, number, number];
  line_index: number;
  column_index: number;
  part_index?: number;
  surface_id?: string;
}

export interface SpixWord {
  id: string;
  sequence_index?: number;
  surface_id?: string;
  verse_ref: string;
  canonical_word_ids: string[];
  diplomatic_text: string;
  normalized_text: string;
  lemma?: string | null;
  gloss_en?: string | null;
  strongs?: string | null;
  morphology?: string | null;
  relation: string;
  scribe_hand: string;
  regions: SpixRegion[];
  provenance: SpixProvenance;
  notes?: string | null;
  textual_criticism?: SpixTextualCriticism | null;
}

export interface SpixLayoutRegion {
  index: number;
  column_index?: number;
  bbox: [number, number, number, number];
  polygon?: Array<[number, number]>;
}

export interface SpixSurface {
  surface_id: string;
  folio: string;
  iiif_manifest: string | null;
  iiif_canvas: string | null;
  iiif_image_service: string | null;
  fallback_image_url: string | null;
  image_width: number;
  image_height: number;
  sha256: string | null;
  copyright_note: string;
  columns?: SpixLayoutRegion[];
  lines?: SpixLayoutRegion[];
}

export interface SpixBatchMetrics {
  folios_processed?: number;
  strips_evaluated?: number;
  total_words?: number;
  moe_consensus_count?: number;
  needs_review_count?: number;
  consensus_rate?: number;
  total_verses?: number;
  recognized_verses?: number;
  verse_recognition_rate?: number;
  gemini_model?: string;
  gemini_input_tokens?: number;
  gemini_output_tokens?: number;
  estimated_batch_cost_usd?: number;
  elapsed_seconds?: number;
}

export interface SpixWitnessMeta {
  witness_id: string;
  name: string;
  shelfmark: string;
  tradition: 'OT' | 'NT';
  language: string;
  script: string;
  date_range: string;
  holding_institution: string;
  license_note: string;
  reading_direction?: 'ltr' | 'rtl';
  catalog_uri?: string | null;
}

export interface SpixDocument {
  schema_version: SpixSchemaVersion;
  document_id: string;
  license: string;
  generated_at?: string | null;
  generator?: string | null;
  witness: SpixWitnessMeta;
  surface: SpixSurface;
  surfaces?: SpixSurface[];
  batch_metrics?: SpixBatchMetrics;
  words: SpixWord[];
}

export interface SpixDatasetDescriptor {
  id: string;
  bookId: string;
  bookName: string;
  usfmBook: string;
  sourcesManuscriptId: string;
  witnessLabel: string;
  shelfmark: string;
  dateDisplay: string;
  scopeLabel: string;
  isCompleteBook: boolean;
  isRtl: boolean;
  chapters: number[];
  verseRangeForChapter?: Record<number, { min: number; max: number }>;
  jsonFile: string;
}

export interface SpixPrPatchChange {
  word_id: string;
  verse_ref: string;
  surface_id: string | null;
  canonical_word_ids: string[];
  previous_status: SpixProvenanceStatus;
  new_status: SpixProvenanceStatus;
  flag_reason: SpixFlagReason | null;
  scribe_hand: string;
  relation: string;
  notes: string | null;
  regions: SpixRegion[];
  provenance: SpixProvenance;
}

export interface SpixPrPatch {
  patch_schema: 'scripture-pixels-pr-patch/1.1';
  repository: 'https://github.com/joeyspinny/scripture-pixels';
  document_id: string;
  witness_id: string;
  surfaces_count: number;
  surface_id: string;
  created_at: string;
  edits_count: number;
  changes: SpixPrPatchChange[];
}
