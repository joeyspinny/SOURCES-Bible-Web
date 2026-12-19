import { useEffect, useMemo, useState } from 'react';
import { useLanguage, type Lang } from './index';
import {
  localizeBookAbbr,
  localizeBookName,
  localizeCategory,
  localizeLanguageName,
} from './bibleBooks';
import coreDataEsRaw from '../data/es/coreDataEs.json';
import {
  BOOK_READABLE_OVERVIEWS,
  formatFriendlyAssumptionLevel,
  getBookReadableOverview,
  type BookReadableOverview,
} from '../data/bookOverviews';
import {
  NARRATIVE_ESSAY_CHAPTERS,
  NARRATIVE_ESSAY_HEADER,
  type NarrativeChapter,
} from '../data/narrativeIntro';
import {
  STORY_MANUSCRIPT_EXAMPLES,
  type StoryManuscriptExample,
} from '../data/storyManuscriptExamples';
import {
  BUILTIN_TRANSLATIONS,
  type TranslationCatalogEntry,
  type TranslationCategory,
} from '../data/translationCatalog';
import {
  PLAIN_ENGLISH_GLOSSARY,
  BIG_PICTURE_STEPS,
  HISTORICAL_ERAS,
  SURVIVAL_FACTORS,
  type BigPictureStep,
  type GlossaryEntry,
  type HistoricalEra,
  type SurvivalFactor,
} from '../data/historicalAssemblages';
import {
  INTERMEDIARY_SOURCES,
  INTERMEDIARY_SOURCE_CATEGORY_LABELS,
  type IntermediarySourceBook,
  type IntermediarySourceCategory,
} from '../data/intermediarySources';
import type {
  BibleDataset,
  BookAnalysis,
  BookCategory,
  ExistingEffort,
  Manuscript,
  VerseProvenance,
} from '../types/bible';
import { assetUrl } from '../utils/assetUrl';

/* -------------------------------------------------------------------------- */
/*  Typed shapes for coreDataEs.json & lazy public/data-es/*.json             */
/* -------------------------------------------------------------------------- */

interface CoreDataEsShape {
  bookOverviews: Record<string, BookReadableOverview>;
  assumptionLevels: Record<
    'minimal' | 'moderate' | 'notable' | 'significant',
    { label: string; hint: string }
  >;
  narrativeIntro: {
    header: { eyebrow: string; title: string; subtitle: string };
    chapters: Record<string, { era: string; title: string; paragraphs: string[] }>;
  };
  storyManuscriptExamples: Record<
    string,
    {
      reference: string;
      title: string;
      eyebrow: string;
      question: string;
      insightSummary: string;
      witnesses: Record<string, { label: string; era: string; targetNote: string }>;
    }
  >;
  translationCatalog: Record<
    string,
    {
      name: string;
      license: string;
      description: string;
      category: string;
      attributionText: string;
      psalmNumberingNote?: string;
    }
  >;
  historicalAssemblages: {
    bigPictureSteps: Record<string, { title: string; tag: string; summary: string }>;
    eras: Record<
      string,
      {
        dateSpan: string;
        shortTitle: string;
        title: string;
        subtitle: string;
        narrative: string;
        assemblageInsight: string;
        bookletHighlights?: string[];
        whatReaderHeld: {
          format: string;
          material: string;
          languages: string;
          typicalSize: string;
          howItSurvived: string;
        };
        featuredArtifacts: Record<string, string>;
      }
    >;
    survivalFactors: Record<string, { title: string; regionExample: string; explanation: string }>;
    glossary: Record<string, GlossaryEntry>;
  };
  intermediarySources: {
    categoryLabels: Record<string, string>;
    sources: Record<
      string,
      {
        shortTitle: string;
        spineLabel: string;
        title: string;
        subtitle: string;
        dateDisplay: string;
        language: string;
        location: string;
        summary: string;
        history: string;
        uniqueInsights: string[];
        roleInTranslation: string;
      }
    >;
  };
  bibleDataset: {
    metadata: {
      ageFormulaDescription: string;
      methodologyNotes: string[];
    };
    books: Record<
      string,
      {
        textualAssumptionsSummary: {
          totalVariantNotesEstimate?: number;
          assumptionLevel?: string;
          summary: string;
          keyExamples: string[];
        };
        sourcePercentages: Array<{ label: string; notes?: string }>;
        flowDiagram: {
          nodes: Record<string, { label: string; sublabel?: string; detail?: string }>;
          links: Record<string, string>;
        };
      }
    >;
    manuscripts: Record<
      string,
      {
        name: string;
        dateDisplay: string;
        language: string;
        script: string;
        repository: string;
        discoveryLocation: string;
        summary: string;
        significance: string;
        coverage?: Array<{ bookId: string; completeness?: string; sampleVerses?: string[] }>;
      }
    >;
    existingEfforts: Record<
      string,
      {
        name: string;
        organization: string;
        focus: string;
        howWeBuildOnIt: string;
        licenseOrAccess: string;
      }
    >;
  };
}

const coreDataEs = coreDataEsRaw as unknown as CoreDataEsShape;

export interface ProvenanceEsEntry {
  reference: string;
  esvText: string;
  esvFootnotes: string[];
  assumptionSummary: string | null;
  originalScrolls: Record<
    string,
    {
      label: string;
      dateDisplay: string;
      originalLanguage: string;
      readingEnglish: string;
      notes: string;
    }
  >;
  consolidatedSolution: {
    edition: string;
    textualBasis: string;
    assumptionsRequired: string[];
    scholarlyRationale: string;
  };
  translationEfforts: Record<
    string,
    {
      version: string;
      rendering: string;
      textualChoiceNote: string;
    }
  >;
  esvResult: {
    edition: string;
    renderingNote: string;
    footnoteExplanation: string;
  };
}

export type ProvenanceEsMap = Record<string, ProvenanceEsEntry>;

export interface InsightsEsData {
  textualCriticism: Record<
    string,
    {
      headline: string;
      whatToObserveInImages?: string;
      textualInsight: string;
      whatItMeans: string;
      witnessesCompared?: string[];
    }
  >;
  wordInsights: {
    scribalNotes: Record<
      string,
      {
        badge: string;
        title: string;
        body: string;
        highlightForms?: string[];
      }
    >;
    wordFamilies: Record<
      string,
      {
        title: string;
        badge: string;
        summary: string;
        relatedWords: Record<string, { englishLabel: string; nuance: string }>;
      }
    >;
    topics: Record<string, { title: string; badge: string; summary: string }>;
  };
  scrollHighlights: {
    exactFolios: Record<
      string,
      {
        imageCredit: string;
        folioLabel: string;
        scriptDescription: string;
        regions: Record<string, { label: string; englishGloss: string; letterGuide?: string }>;
      }
    >;
    scriptSpecimens: Record<
      string,
      {
        scriptStyleLabel: string;
        scribalHandNote: string;
      }
    >;
  };
}

export interface WitnessesEsData {
  eraMeta: Record<string, { label: string; shortLabel: string }>;
  passageWitnesses: Record<
    string,
    {
      reference: string;
      title: string;
      lineageBridge: Array<{ stage: string; label: string; detail: string }>;
      faultLine?: {
        headline: string;
        consensus: string;
        faultLine: string;
      };
      witnesses: Record<
        string,
        {
          author: string;
          dates: string;
          traditionLabel: string;
          citation: string;
          quote: string;
          contextNote: string;
        }
      >;
      livingEchoes: Record<
        string,
        {
          ministryLabel: string;
          title: string;
          format: string;
          contextNote?: string;
        }
      >;
    }
  >;
  dynamicLivingEchoes: Record<
    string,
    {
      ministryLabel: string;
      title: string;
      format: string;
      contextNote?: string;
    }
  >;
}

/* -------------------------------------------------------------------------- */
/*  Module-level fetch caches for public/data-es/*.json                       */
/* -------------------------------------------------------------------------- */

function createLazyJsonLoader<T>(publicPath: string) {
  let cached: T | null = null;
  let inflight: Promise<T | null> | null = null;

  return {
    getCached: () => cached,
    load: (): Promise<T | null> => {
      if (cached) return Promise.resolve(cached);
      if (inflight) return inflight;
      inflight = fetch(assetUrl(publicPath))
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status} loading ${publicPath}`);
          return res.json() as Promise<T>;
        })
        .then((data) => {
          cached = data;
          return data;
        })
        .catch(() => null)
        .finally(() => {
          inflight = null;
        });
      return inflight;
    },
  };
}

const provenanceLoader = createLazyJsonLoader<ProvenanceEsMap>('/data-es/provenance-es.json');
const insightsLoader = createLazyJsonLoader<InsightsEsData>('/data-es/insights-es.json');
const witnessesLoader = createLazyJsonLoader<WitnessesEsData>('/data-es/witnesses-es.json');

function useLazySpanishJson<T>(
  loader: ReturnType<typeof createLazyJsonLoader<T>>,
  enabled: boolean,
): T | null {
  const [data, setData] = useState<T | null>(() => (enabled ? loader.getCached() : null));

  useEffect(() => {
    if (!enabled) {
      return;
    }
    const existing = loader.getCached();
    if (existing) {
      setData(existing);
      return;
    }
    let cancelled = false;
    void loader.load().then((loaded) => {
      if (!cancelled && loaded) {
        setData(loaded);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [enabled, loader]);

  return enabled ? data ?? loader.getCached() : null;
}

/* -------------------------------------------------------------------------- */
/*  Dataset overlay                                                           */
/* -------------------------------------------------------------------------- */

function overlayBookEs(
  book: BookAnalysis,
  esManuscripts: CoreDataEsShape['bibleDataset']['manuscripts'],
): BookAnalysis {
  const esBook = coreDataEs.bibleDataset.books[book.id];
  const esMsForOldest = esManuscripts[book.oldestSourceManuscriptId];

  const sourcePercentages = esBook?.sourcePercentages
    ? book.sourcePercentages.map((item, idx) => {
        const esItem = esBook.sourcePercentages[idx];
        if (!esItem) return item;
        return {
          ...item,
          label: esItem.label || item.label,
          notes: esItem.notes ?? item.notes,
        };
      })
    : book.sourcePercentages;

  const languages = book.languages.map((l) => ({
    ...l,
    language: localizeLanguageName(l.language, 'es'),
  }));

  const textualAssumptionsSummary = esBook?.textualAssumptionsSummary
    ? {
        ...book.textualAssumptionsSummary,
        summary: esBook.textualAssumptionsSummary.summary || book.textualAssumptionsSummary.summary,
        keyExamples:
          esBook.textualAssumptionsSummary.keyExamples ??
          book.textualAssumptionsSummary.keyExamples,
      }
    : book.textualAssumptionsSummary;

  const flowDiagram = esBook?.flowDiagram
    ? {
        nodes: book.flowDiagram.nodes.map((node) => {
          const esNode = esBook.flowDiagram.nodes[node.id];
          if (!esNode) return node;
          return {
            ...node,
            label: esNode.label || node.label,
            sublabel: esNode.sublabel ?? node.sublabel,
            detail: esNode.detail ?? node.detail,
          };
        }),
        links: book.flowDiagram.links.map((link) => {
          const esLabel = esBook.flowDiagram.links[`${link.source}__${link.target}`];
          if (!esLabel) return link;
          return {
            ...link,
            label: esLabel,
          };
        }),
      }
    : book.flowDiagram;

  const chapterOldestAges = book.chapterOldestAges.map((ch) => {
    const esMs = esManuscripts[ch.oldestManuscriptId];
    if (!esMs) return ch;
    return {
      ...ch,
      oldestManuscriptName: esMs.name || ch.oldestManuscriptName,
      dateDisplay: esMs.dateDisplay || ch.dateDisplay,
    };
  });

  return {
    ...book,
    name: localizeBookName(book.id, 'es'),
    abbreviation: localizeBookAbbr(book.id, 'es'),
    category: localizeCategory(book.category, 'es') as BookCategory,
    languages,
    sourcePercentages,
    textualAssumptionsSummary,
    flowDiagram,
    oldestSourceDateDisplay: esMsForOldest?.dateDisplay || book.oldestSourceDateDisplay,
    chapterOldestAges,
  };
}

function overlayManuscriptEs(ms: Manuscript): Manuscript {
  const esMs = coreDataEs.bibleDataset.manuscripts[ms.id];
  if (!esMs) return ms;

  const sampleVersesByBook = new Map<string, string[]>();
  if (esMs.coverage) {
    for (const cov of esMs.coverage) {
      if (cov.sampleVerses) {
        sampleVersesByBook.set(cov.bookId, cov.sampleVerses);
      }
    }
  }

  return {
    ...ms,
    name: esMs.name || ms.name,
    dateDisplay: esMs.dateDisplay || ms.dateDisplay,
    language: esMs.language || ms.language,
    script: esMs.script || ms.script,
    repository: esMs.repository || ms.repository,
    discoveryLocation: esMs.discoveryLocation || ms.discoveryLocation,
    summary: esMs.summary || ms.summary,
    significance: esMs.significance || ms.significance,
    coverage: ms.coverage.map((cov) => {
      const esSamples = sampleVersesByBook.get(cov.bookId);
      return esSamples ? { ...cov, sampleVerses: esSamples } : cov;
    }),
  };
}

function overlayEffortEs(effort: ExistingEffort): ExistingEffort {
  const esEffort = coreDataEs.bibleDataset.existingEfforts[effort.id];
  if (!esEffort) return effort;
  return {
    ...effort,
    name: esEffort.name || effort.name,
    organization: esEffort.organization || effort.organization,
    focus: esEffort.focus || effort.focus,
    howWeBuildOnIt: esEffort.howWeBuildOnIt || effort.howWeBuildOnIt,
    licenseOrAccess: esEffort.licenseOrAccess || effort.licenseOrAccess,
  };
}

function overlayProvenanceEs(
  verse: VerseProvenance,
  provenanceMap: ProvenanceEsMap | null,
): VerseProvenance {
  if (!provenanceMap) return verse;
  const es = provenanceMap[verse.id];
  if (!es) return verse;

  return {
    ...verse,
    reference: es.reference || verse.reference,
    esvText: es.esvText || verse.esvText,
    esvFootnotes: es.esvFootnotes ?? verse.esvFootnotes,
    assumptionSummary: es.assumptionSummary ?? verse.assumptionSummary,
    originalScrolls: verse.originalScrolls.map((w) => {
      const esW = w.manuscriptId ? es.originalScrolls?.[w.manuscriptId] : undefined;
      if (!esW) return w;
      return {
        ...w,
        label: esW.label || w.label,
        dateDisplay: esW.dateDisplay || w.dateDisplay,
        originalLanguage: esW.originalLanguage || w.originalLanguage,
        readingEnglish: esW.readingEnglish || w.readingEnglish,
        notes: esW.notes || w.notes,
      };
    }),
    consolidatedSolution: es.consolidatedSolution
      ? {
          edition: es.consolidatedSolution.edition || verse.consolidatedSolution.edition,
          textualBasis:
            es.consolidatedSolution.textualBasis || verse.consolidatedSolution.textualBasis,
          assumptionsRequired:
            es.consolidatedSolution.assumptionsRequired ??
            verse.consolidatedSolution.assumptionsRequired,
          scholarlyRationale:
            es.consolidatedSolution.scholarlyRationale ||
            verse.consolidatedSolution.scholarlyRationale,
        }
      : verse.consolidatedSolution,
    translationEfforts: verse.translationEfforts.map((step) => {
      const esStep = es.translationEfforts?.[step.version];
      if (!esStep) return step;
      return {
        ...step,
        version: esStep.version || step.version,
        rendering: esStep.rendering || step.rendering,
        textualChoiceNote: esStep.textualChoiceNote || step.textualChoiceNote,
      };
    }),
    esvResult: es.esvResult
      ? {
          edition: es.esvResult.edition || verse.esvResult.edition,
          renderingNote: es.esvResult.renderingNote || verse.esvResult.renderingNote,
          footnoteExplanation:
            es.esvResult.footnoteExplanation || verse.esvResult.footnoteExplanation,
        }
      : verse.esvResult,
  };
}

export function useLocalizedDataset(rawDataset: BibleDataset): BibleDataset {
  const { lang } = useLanguage();
  const provenanceMap = useLazySpanishJson(provenanceLoader, lang === 'es');

  const syncEsDataset = useMemo<BibleDataset | null>(() => {
    if (lang !== 'es') return null;
    const esManuscripts = coreDataEs.bibleDataset.manuscripts;
    return {
      metadata: {
        ...rawDataset.metadata,
        ageFormulaDescription:
          coreDataEs.bibleDataset.metadata.ageFormulaDescription ||
          rawDataset.metadata.ageFormulaDescription,
        methodologyNotes:
          coreDataEs.bibleDataset.metadata.methodologyNotes ?? rawDataset.metadata.methodologyNotes,
      },
      manuscripts: rawDataset.manuscripts.map(overlayManuscriptEs),
      books: rawDataset.books.map((b) => overlayBookEs(b, esManuscripts)),
      verseProvenances: rawDataset.verseProvenances,
      existingEfforts: rawDataset.existingEfforts.map(overlayEffortEs),
    };
  }, [lang, rawDataset]);

  return useMemo(() => {
    if (lang !== 'es' || !syncEsDataset) return rawDataset;
    if (!provenanceMap) return syncEsDataset;
    return {
      ...syncEsDataset,
      verseProvenances: syncEsDataset.verseProvenances.map((v) =>
        overlayProvenanceEs(v, provenanceMap),
      ),
    };
  }, [lang, rawDataset, syncEsDataset, provenanceMap]);
}

/* -------------------------------------------------------------------------- */
/*  Book Overviews & Assumption Levels                                        */
/* -------------------------------------------------------------------------- */

export function getLocalizedBookOverview(
  bookId: string | null | undefined,
  lang: Lang,
): BookReadableOverview | undefined {
  if (!bookId) return undefined;
  const key = bookId.trim().toLowerCase();
  if (lang === 'es') {
    return coreDataEs.bookOverviews[key] ?? BOOK_READABLE_OVERVIEWS[key];
  }
  return getBookReadableOverview(key) ?? undefined;
}

export function useLocalizedBookOverview(
  bookId: string | null | undefined,
): BookReadableOverview | undefined {
  const { lang } = useLanguage();
  return useMemo(() => getLocalizedBookOverview(bookId, lang), [bookId, lang]);
}

export function getLocalizedAssumptionLevel(
  level: string,
  lang: Lang,
): { label: string; hint: string } {
  if (lang !== 'es') {
    return formatFriendlyAssumptionLevel(level);
  }
  const normalized = level.trim().toLowerCase();
  if (normalized === 'minimal' || normalized === 'low' || normalized === 'bajo') {
    return coreDataEs.assumptionLevels.minimal;
  }
  if (normalized === 'minor' || normalized === 'moderate' || normalized === 'moderado') {
    return coreDataEs.assumptionLevels.moderate;
  }
  if (normalized === 'notable') {
    return coreDataEs.assumptionLevels.notable;
  }
  return coreDataEs.assumptionLevels.significant;
}

export function useLocalizedAssumptionLevel(level: string): { label: string; hint: string } {
  const { lang } = useLanguage();
  return useMemo(() => getLocalizedAssumptionLevel(level, lang), [level, lang]);
}

/* -------------------------------------------------------------------------- */
/*  Narrative Intro                                                           */
/* -------------------------------------------------------------------------- */

export function getLocalizedNarrativeIntro(lang: Lang): {
  header: typeof NARRATIVE_ESSAY_HEADER;
  chapters: NarrativeChapter[];
} {
  if (lang !== 'es') {
    return {
      header: NARRATIVE_ESSAY_HEADER,
      chapters: NARRATIVE_ESSAY_CHAPTERS,
    };
  }
  return {
    header: coreDataEs.narrativeIntro.header,
    chapters: NARRATIVE_ESSAY_CHAPTERS.map((ch) => {
      const esCh = coreDataEs.narrativeIntro.chapters[ch.id];
      if (!esCh) return ch;
      return {
        ...ch,
        era: esCh.era || ch.era,
        title: esCh.title || ch.title,
        paragraphs: esCh.paragraphs ?? ch.paragraphs,
      };
    }),
  };
}

export function useLocalizedNarrativeIntro(): {
  header: typeof NARRATIVE_ESSAY_HEADER;
  chapters: NarrativeChapter[];
} {
  const { lang } = useLanguage();
  return useMemo(() => getLocalizedNarrativeIntro(lang), [lang]);
}

/* -------------------------------------------------------------------------- */
/*  Story Manuscript Examples                                                 */
/* -------------------------------------------------------------------------- */

export function getLocalizedStoryManuscriptExamples(lang: Lang): {
  examples: StoryManuscriptExample[];
  getForBook: (bookId: string | null | undefined) => StoryManuscriptExample | null;
} {
  const examples =
    lang !== 'es'
      ? STORY_MANUSCRIPT_EXAMPLES
      : STORY_MANUSCRIPT_EXAMPLES.map((ex) => {
          const esEx = coreDataEs.storyManuscriptExamples[ex.id];
          if (!esEx) return ex;
          return {
            ...ex,
            reference: esEx.reference || ex.reference,
            title: esEx.title || ex.title,
            eyebrow: esEx.eyebrow || ex.eyebrow,
            question: esEx.question || ex.question,
            insightSummary: esEx.insightSummary || ex.insightSummary,
            witnesses: ex.witnesses.map((w) => {
              const esW = esEx.witnesses?.[w.manuscriptId];
              if (!esW) return w;
              return {
                ...w,
                label: esW.label || w.label,
                era: esW.era || w.era,
                targetNote: esW.targetNote || w.targetNote,
              };
            }),
          };
        });

  return {
    examples,
    getForBook: (bookId) => {
      if (!bookId) return null;
      return examples.find((item) => item.bookId === bookId) ?? null;
    },
  };
}

export function useLocalizedStoryManuscriptExamples(): {
  examples: StoryManuscriptExample[];
  getForBook: (bookId: string | null | undefined) => StoryManuscriptExample | null;
} {
  const { lang } = useLanguage();
  return useMemo(() => getLocalizedStoryManuscriptExamples(lang), [lang]);
}

/* -------------------------------------------------------------------------- */
/*  Translation Catalog                                                       */
/* -------------------------------------------------------------------------- */

export function getLocalizedTranslationCatalog(lang: Lang): TranslationCatalogEntry[] {
  if (lang !== 'es') return BUILTIN_TRANSLATIONS;
  return BUILTIN_TRANSLATIONS.map((entry) => {
    const esEntry = coreDataEs.translationCatalog[entry.id];
    if (!esEntry) return entry;
    return {
      ...entry,
      name: esEntry.name || entry.name,
      license: esEntry.license || entry.license,
      description: esEntry.description || entry.description,
      category: (esEntry.category as TranslationCategory) || entry.category,
      attributionText: esEntry.attributionText || entry.attributionText,
      psalmNumberingNote: esEntry.psalmNumberingNote ?? entry.psalmNumberingNote,
    };
  });
}

export function useLocalizedTranslationCatalog(): TranslationCatalogEntry[] {
  const { lang } = useLanguage();
  return useMemo(() => getLocalizedTranslationCatalog(lang), [lang]);
}

/* -------------------------------------------------------------------------- */
/*  Historical Assemblages                                                    */
/* -------------------------------------------------------------------------- */

export interface LocalizedHistoricalAssemblages {
  bigPictureSteps: BigPictureStep[];
  eras: HistoricalEra[];
  survivalFactors: SurvivalFactor[];
  glossary: GlossaryEntry[];
}

export function getLocalizedHistoricalAssemblages(lang: Lang): LocalizedHistoricalAssemblages {
  if (lang !== 'es') {
    return {
      bigPictureSteps: BIG_PICTURE_STEPS,
      eras: HISTORICAL_ERAS,
      survivalFactors: SURVIVAL_FACTORS,
      glossary: PLAIN_ENGLISH_GLOSSARY,
    };
  }

  const esHist = coreDataEs.historicalAssemblages;

  return {
    bigPictureSteps: BIG_PICTURE_STEPS.map((s) => {
      const esStep = esHist.bigPictureSteps[String(s.step)];
      if (!esStep) return s;
      return {
        ...s,
        title: esStep.title || s.title,
        tag: esStep.tag || s.tag,
        summary: esStep.summary || s.summary,
      };
    }),
    eras: HISTORICAL_ERAS.map((era) => {
      const esEra = esHist.eras[era.id];
      if (!esEra) return era;
      return {
        ...era,
        dateSpan: esEra.dateSpan || era.dateSpan,
        shortTitle: esEra.shortTitle || era.shortTitle,
        title: esEra.title || era.title,
        subtitle: esEra.subtitle || era.subtitle,
        narrative: esEra.narrative || era.narrative,
        assemblageInsight: esEra.assemblageInsight || era.assemblageInsight,
        bookletHighlights: esEra.bookletHighlights ?? era.bookletHighlights,
        whatReaderHeld: esEra.whatReaderHeld ?? era.whatReaderHeld,
        featuredArtifacts: era.featuredArtifacts.map((art) => {
          const esCaption = esEra.featuredArtifacts?.[art.manuscriptId];
          return esCaption ? { ...art, eraCaption: esCaption } : art;
        }),
      };
    }),
    survivalFactors: SURVIVAL_FACTORS.map((f) => {
      const esF = esHist.survivalFactors[f.id];
      if (!esF) return f;
      return {
        ...f,
        title: esF.title || f.title,
        regionExample: esF.regionExample || f.regionExample,
        explanation: esF.explanation || f.explanation,
      };
    }),
    glossary: PLAIN_ENGLISH_GLOSSARY.map((g) => {
      const esG = esHist.glossary[g.term];
      if (!esG) return g;
      return {
        ...g,
        term: esG.term || g.term,
        pronunciationOrAbbr: esG.pronunciationOrAbbr ?? g.pronunciationOrAbbr,
        plainDefinition: esG.plainDefinition || g.plainDefinition,
        whyItMatters: esG.whyItMatters || g.whyItMatters,
      };
    }),
  };
}

export function useLocalizedHistoricalAssemblages(): LocalizedHistoricalAssemblages {
  const { lang } = useLanguage();
  return useMemo(() => getLocalizedHistoricalAssemblages(lang), [lang]);
}

/* -------------------------------------------------------------------------- */
/*  Intermediary Sources                                                      */
/* -------------------------------------------------------------------------- */

export interface LocalizedIntermediarySources {
  categoryLabels: Record<IntermediarySourceCategory, string>;
  sources: IntermediarySourceBook[];
}

export function getLocalizedIntermediarySources(lang: Lang): LocalizedIntermediarySources {
  if (lang !== 'es') {
    return {
      categoryLabels: INTERMEDIARY_SOURCE_CATEGORY_LABELS,
      sources: INTERMEDIARY_SOURCES,
    };
  }

  const esInter = coreDataEs.intermediarySources;
  const categoryLabels: Record<IntermediarySourceCategory, string> = {
    codex: esInter.categoryLabels.codex || INTERMEDIARY_SOURCE_CATEGORY_LABELS.codex,
    corpus: esInter.categoryLabels.corpus || INTERMEDIARY_SOURCE_CATEGORY_LABELS.corpus,
    critical_edition:
      esInter.categoryLabels.critical_edition ||
      INTERMEDIARY_SOURCE_CATEGORY_LABELS.critical_edition,
    lexicon: esInter.categoryLabels.lexicon || INTERMEDIARY_SOURCE_CATEGORY_LABELS.lexicon,
    translation:
      esInter.categoryLabels.translation || INTERMEDIARY_SOURCE_CATEGORY_LABELS.translation,
  };

  const sources = INTERMEDIARY_SOURCES.map((src) => {
    const esSrc = esInter.sources[src.id];
    if (!esSrc) return src;
    return {
      ...src,
      shortTitle: esSrc.shortTitle || src.shortTitle,
      spineLabel: esSrc.spineLabel || src.spineLabel,
      title: esSrc.title || src.title,
      subtitle: esSrc.subtitle || src.subtitle,
      dateDisplay: esSrc.dateDisplay || src.dateDisplay,
      language: esSrc.language || src.language,
      location: esSrc.location || src.location,
      summary: esSrc.summary || src.summary,
      history: esSrc.history || src.history,
      uniqueInsights: esSrc.uniqueInsights ?? src.uniqueInsights,
      roleInTranslation: esSrc.roleInTranslation || src.roleInTranslation,
    };
  });

  return { categoryLabels, sources };
}

export function useLocalizedIntermediarySources(): LocalizedIntermediarySources {
  const { lang } = useLanguage();
  return useMemo(() => getLocalizedIntermediarySources(lang), [lang]);
}

/* -------------------------------------------------------------------------- */
/*  Lazy Spanish overlays for Insights & Witnesses (for @wire-deep)           */
/* -------------------------------------------------------------------------- */

export function useLocalizedInsights(): InsightsEsData | null {
  const { lang } = useLanguage();
  return useLazySpanishJson(insightsLoader, lang === 'es');
}

export function useLocalizedWitnesses(): WitnessesEsData | null {
  const { lang } = useLanguage();
  return useLazySpanishJson(witnessesLoader, lang === 'es');
}
