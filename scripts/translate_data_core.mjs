#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL } from 'node:url';
import esbuild from 'esbuild';

const ROOT = process.cwd();
const CORE_OUT_PATH = path.join(ROOT, 'src/data/es/coreDataEs.json');
const PROVENANCE_OUT_PATH = path.join(ROOT, 'public/data-es/provenance-es.json');

const API_KEY = process.env.GEMINI_API_KEY;
if (!API_KEY) {
  console.error('Error: GEMINI_API_KEY environment variable is required.');
  process.exit(1);
}

const MODEL = 'gemini-3.5-flash-lite';
const CONCURRENCY = 4;
// Free tier allows 15 RPM; pace at ~13 RPM (1 request every 4600ms globally)
const MIN_REQUEST_INTERVAL_MS = 4600;
const FORCE = process.argv.includes('--force');

const SYSTEM_PROMPT = `You are an expert biblical scholar, textual critic, and professional English-to-Spanish translator.
Translate all English prose values in the provided JSON object into natural, accurate, scholarly Spanish.

Rules:
1. Return ONLY valid JSON matching the exact same keys and structure as the input JSON. Do not add, remove, or rename keys.
2. Use standard Spanish Bible book names (Génesis, Éxodo, Levítico, Números, Deuteronomio, Salmos, Proverbios, Cantar de los Cantares, Isaías, Mateo, Marcos, Lucas, Juan, Hechos, Romanos, Apocalipsis, etc.) and standard abbreviations (Gén, Éx, Sal, Mt, Mc/Mr, Lc, Jn, Hch, Ro, Ap).
3. Use standard Spanish textual-criticism terminology:
   - Masoretic Text -> Texto Masorético
   - Dead Sea Scrolls -> Rollos del Mar Muerto
   - Septuagint -> Septuaginta
   - Samaritan Pentateuch -> Pentateuco Samaritano
   - Syriac Peshitta -> Peshitta Siríaca
   - Latin Vulgate -> Vulgata Latina
   - Codex Sinaiticus / Vaticanus / Alexandrinus / Leningrad Codex / Aleppo Codex -> Códice Sinaítico / Códice Vaticano / Códice Alejandrino / Códice de Leningrado / Códice de Alepo
   - Uncials -> Unciales; Papyri -> Papiros; Minuscules -> Minúsculas
   - BCE -> a. C.; CE -> d. C. (keep "c." as "c.")
4. Preserve all non-English script quotes (Hebrew, Aramaic, Greek, Syriac, Latin), manuscript sigla (e.g. B19ᴬ, א/01, B/03, 1QIsaᵃ, 𝔓52, 4QGenᵇ), edition acronyms (BHS, BHQ, NA28, UBS5, ESV, KJV, RSV, ASV, LXX, MT, SP, DSS), URLs, and numbers.
5. Keep strings concise and natural in Spanish; do not leave English prose untranslated.`;

let nextSlotTime = 0;
async function waitRateSlot() {
  const now = Date.now();
  const scheduled = Math.max(now, nextSlotTime);
  nextSlotTime = scheduled + MIN_REQUEST_INTERVAL_MS;
  const waitMs = scheduled - now;
  if (waitMs > 0) {
    await new Promise((r) => setTimeout(r, waitMs));
  }
}

async function loadTsModule(relPath) {
  const absPath = path.join(ROOT, relPath);
  const outFile = path.join(
    os.tmpdir(),
    `sb_${path.basename(relPath, '.ts')}_${Date.now()}_${Math.random().toString(36).slice(2)}.mjs`,
  );
  await esbuild.build({
    entryPoints: [absPath],
    outfile: outFile,
    bundle: true,
    format: 'esm',
    platform: 'node',
    define: {
      'import.meta.env.VITE_ENABLE_NET_NONCOMMERCIAL': '"true"',
    },
    logLevel: 'silent',
  });
  try {
    return await import(pathToFileURL(outFile).href);
  } finally {
    fs.rmSync(outFile, { force: true });
  }
}

function parseRetryDelayMs(errText) {
  const m = errText.match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/);
  if (m) return Math.ceil(parseFloat(m[1]) * 1000) + 1500;
  return 20000;
}

async function translateJson(payload, label, attempt = 1) {
  await waitRateSlot();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(API_KEY)}`;
  const body = {
    systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
    contents: [
      {
        parts: [
          {
            text: `Translate the English prose values in this JSON to Spanish (${label}):\n\n${JSON.stringify(payload)}`,
          },
        ],
      },
    ],
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0.1,
    },
  };

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errText = await res.text();
      if ((res.status === 429 || res.status >= 500) && attempt <= 8) {
        const delay =
          res.status === 429
            ? parseRetryDelayMs(errText)
            : Math.min(30000, 1500 * Math.pow(2, attempt - 1));
        console.warn(`Retry ${attempt} for ${label} after ${Math.round(delay / 1000)}s (HTTP ${res.status})`);
        await new Promise((r) => setTimeout(r, delay));
        return translateJson(payload, label, attempt + 1);
      }
      throw new Error(`HTTP ${res.status} for ${label}: ${errText.slice(0, 300)}`);
    }

    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      throw new Error(`Empty response for ${label}`);
    }
    return JSON.parse(text);
  } catch (err) {
    if (attempt <= 6) {
      const delay = 2000 * attempt + Math.random() * 500;
      console.warn(`Retry ${attempt} for ${label} after error: ${err.message}`);
      await new Promise((r) => setTimeout(r, delay));
      return translateJson(payload, label, attempt + 1);
    }
    throw err;
  }
}

function chunkEntries(entries, size) {
  const chunks = [];
  for (let i = 0; i < entries.length; i += size) {
    chunks.push(entries.slice(i, i + size));
  }
  return chunks;
}

async function runPool(tasks, concurrency, onDone) {
  let idx = 0;
  let completed = 0;
  const total = tasks.length;
  async function worker() {
    while (true) {
      const i = idx++;
      if (i >= total) break;
      await tasks[i]();
      completed++;
      if (onDone) onDone(completed, total);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, total || 1) }, () => worker()));
}

function readJsonIfExists(filePath, fallback) {
  if (!FORCE && fs.existsSync(filePath)) {
    try {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch {
      return fallback;
    }
  }
  return fallback;
}

function writeJsonAtomic(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', 'utf8');
  fs.renameSync(tmp, filePath);
}

async function main() {
  console.log('Loading source data modules...');
  const [
    bookOverviewsMod,
    narrativeIntroMod,
    storyExamplesMod,
    translationCatalogMod,
    historicalAssemblagesMod,
    intermediarySourcesMod,
  ] = await Promise.all([
    loadTsModule('src/data/bookOverviews.ts'),
    loadTsModule('src/data/narrativeIntro.ts'),
    loadTsModule('src/data/storyManuscriptExamples.ts'),
    loadTsModule('src/data/translationCatalog.ts'),
    loadTsModule('src/data/historicalAssemblages.ts'),
    loadTsModule('src/data/intermediarySources.ts'),
  ]);

  const dataset = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'src/data/bibleDataset.json'), 'utf8'),
  );

  const coreEs = readJsonIfExists(CORE_OUT_PATH, {
    bookOverviews: {},
    assumptionLevels: {},
    narrativeIntro: { header: null, chapters: {} },
    storyManuscriptExamples: {},
    translationCatalog: {},
    historicalAssemblages: {
      bigPictureSteps: {},
      eras: {},
      survivalFactors: {},
      glossary: {},
    },
    intermediarySources: {
      categoryLabels: null,
      sources: {},
    },
    bibleDataset: {
      metadata: null,
      books: {},
      manuscripts: {},
      existingEfforts: {},
    },
  });

  const provenanceEs = readJsonIfExists(PROVENANCE_OUT_PATH, {});
  const tasks = [];

  // 1. bookOverviews (batched by 12) + assumptionLevels
  if (!coreEs.assumptionLevels || Object.keys(coreEs.assumptionLevels).length < 4) {
    const levels = {
      minimal: bookOverviewsMod.formatFriendlyAssumptionLevel('minimal'),
      moderate: bookOverviewsMod.formatFriendlyAssumptionLevel('moderate'),
      notable: bookOverviewsMod.formatFriendlyAssumptionLevel('notable'),
      significant: bookOverviewsMod.formatFriendlyAssumptionLevel('significant'),
    };
    tasks.push(async () => {
      coreEs.assumptionLevels = await translateJson(levels, 'assumptionLevels');
    });
  }

  const missingOverviews = Object.entries(bookOverviewsMod.BOOK_READABLE_OVERVIEWS).filter(
    ([bookId]) => !coreEs.bookOverviews[bookId],
  );
  for (const [idx, chunk] of chunkEntries(missingOverviews, 12).entries()) {
    const payload = Object.fromEntries(chunk);
    tasks.push(async () => {
      const res = await translateJson(payload, `bookOverviews_batch_${idx + 1}`);
      for (const [k, v] of Object.entries(res)) {
        coreEs.bookOverviews[k] = v;
      }
    });
  }

  // 2. narrativeIntro (header + chapters batched by 4)
  if (!coreEs.narrativeIntro.header) {
    tasks.push(async () => {
      coreEs.narrativeIntro.header = await translateJson(
        narrativeIntroMod.NARRATIVE_ESSAY_HEADER,
        'narrativeIntro.header',
      );
    });
  }
  const missingChapters = narrativeIntroMod.NARRATIVE_ESSAY_CHAPTERS.filter(
    (ch) => !coreEs.narrativeIntro.chapters[ch.id],
  ).map((ch) => [ch.id, { era: ch.era, title: ch.title, paragraphs: ch.paragraphs }]);
  for (const [idx, chunk] of chunkEntries(missingChapters, 4).entries()) {
    const payload = Object.fromEntries(chunk);
    tasks.push(async () => {
      const res = await translateJson(payload, `narrativeIntro_batch_${idx + 1}`);
      for (const [k, v] of Object.entries(res)) {
        coreEs.narrativeIntro.chapters[k] = v;
      }
    });
  }

  // 3. storyManuscriptExamples (all in 1 batch)
  const missingStory = storyExamplesMod.STORY_MANUSCRIPT_EXAMPLES.filter(
    (ex) => !coreEs.storyManuscriptExamples[ex.id],
  ).map((ex) => [
    ex.id,
    {
      reference: ex.reference,
      title: ex.title,
      eyebrow: ex.eyebrow,
      question: ex.question,
      insightSummary: ex.insightSummary,
      witnesses: Object.fromEntries(
        ex.witnesses.map((w) => [
          w.manuscriptId,
          { label: w.label, era: w.era, targetNote: w.targetNote },
        ]),
      ),
    },
  ]);
  if (missingStory.length > 0) {
    tasks.push(async () => {
      const res = await translateJson(Object.fromEntries(missingStory), 'storyManuscriptExamples');
      for (const [k, v] of Object.entries(res)) {
        coreEs.storyManuscriptExamples[k] = v;
      }
    });
  }

  // 4. translationCatalog (non-Spanish entries in 1 batch)
  const missingTranslations = translationCatalogMod.BUILTIN_TRANSLATIONS.filter(
    (tr) => !translationCatalogMod.SPANISH_TRANSLATION_IDS.has(tr.id) && !coreEs.translationCatalog[tr.id],
  ).map((tr) => [
    tr.id,
    {
      name: tr.name,
      license: tr.license,
      description: tr.description,
      category: tr.category,
      attributionText: tr.attributionText,
      ...(tr.psalmNumberingNote ? { psalmNumberingNote: tr.psalmNumberingNote } : {}),
    },
  ]);
  if (missingTranslations.length > 0) {
    tasks.push(async () => {
      const res = await translateJson(Object.fromEntries(missingTranslations), 'translationCatalog');
      for (const [k, v] of Object.entries(res)) {
        coreEs.translationCatalog[k] = v;
      }
    });
  }

  // 5. historicalAssemblages
  const missingSteps = historicalAssemblagesMod.BIG_PICTURE_STEPS.filter(
    (s) => !coreEs.historicalAssemblages.bigPictureSteps[String(s.step)],
  ).map((s) => [String(s.step), { title: s.title, tag: s.tag, summary: s.summary }]);
  if (missingSteps.length > 0) {
    tasks.push(async () => {
      const res = await translateJson(Object.fromEntries(missingSteps), 'bigPictureSteps');
      for (const [k, v] of Object.entries(res)) {
        coreEs.historicalAssemblages.bigPictureSteps[k] = v;
      }
    });
  }

  const missingEras = historicalAssemblagesMod.HISTORICAL_ERAS.filter(
    (era) => !coreEs.historicalAssemblages.eras[era.id],
  ).map((era) => [
    era.id,
    {
      dateSpan: era.dateSpan,
      shortTitle: era.shortTitle,
      title: era.title,
      subtitle: era.subtitle,
      narrative: era.narrative,
      assemblageInsight: era.assemblageInsight,
      ...(era.bookletHighlights ? { bookletHighlights: era.bookletHighlights } : {}),
      whatReaderHeld: era.whatReaderHeld,
      featuredArtifacts: Object.fromEntries(
        era.featuredArtifacts.map((a) => [a.manuscriptId, a.eraCaption]),
      ),
    },
  ]);
  for (const [idx, chunk] of chunkEntries(missingEras, 3).entries()) {
    tasks.push(async () => {
      const res = await translateJson(Object.fromEntries(chunk), `historicalEras_batch_${idx + 1}`);
      for (const [k, v] of Object.entries(res)) {
        coreEs.historicalAssemblages.eras[k] = v;
      }
    });
  }

  const missingFactors = historicalAssemblagesMod.SURVIVAL_FACTORS.filter(
    (sf) => !coreEs.historicalAssemblages.survivalFactors[sf.id],
  ).map((sf) => [sf.id, { title: sf.title, regionExample: sf.regionExample, explanation: sf.explanation }]);
  if (missingFactors.length > 0) {
    tasks.push(async () => {
      const res = await translateJson(Object.fromEntries(missingFactors), 'survivalFactors');
      for (const [k, v] of Object.entries(res)) {
        coreEs.historicalAssemblages.survivalFactors[k] = v;
      }
    });
  }

  const missingGlossary = historicalAssemblagesMod.PLAIN_ENGLISH_GLOSSARY.filter(
    (g) => !coreEs.historicalAssemblages.glossary[g.term],
  ).map((g) => [
    g.term,
    {
      term: g.term,
      ...(g.pronunciationOrAbbr ? { pronunciationOrAbbr: g.pronunciationOrAbbr } : {}),
      plainDefinition: g.plainDefinition,
      whyItMatters: g.whyItMatters,
    },
  ]);
  if (missingGlossary.length > 0) {
    tasks.push(async () => {
      const res = await translateJson(Object.fromEntries(missingGlossary), 'glossary');
      for (const [k, v] of Object.entries(res)) {
        coreEs.historicalAssemblages.glossary[k] = v;
      }
    });
  }

  // 6. intermediarySources
  if (!coreEs.intermediarySources.categoryLabels) {
    tasks.push(async () => {
      coreEs.intermediarySources.categoryLabels = await translateJson(
        intermediarySourcesMod.INTERMEDIARY_SOURCE_CATEGORY_LABELS,
        'intermediarySources.categoryLabels',
      );
    });
  }
  const missingSources = intermediarySourcesMod.INTERMEDIARY_SOURCES.filter(
    (src) => !coreEs.intermediarySources.sources[src.id],
  ).map((src) => [
    src.id,
    {
      shortTitle: src.shortTitle,
      spineLabel: src.spineLabel,
      title: src.title,
      subtitle: src.subtitle,
      dateDisplay: src.dateDisplay,
      language: src.language,
      location: src.location,
      summary: src.summary,
      history: src.history,
      uniqueInsights: src.uniqueInsights,
      roleInTranslation: src.roleInTranslation,
    },
  ]);
  for (const [idx, chunk] of chunkEntries(missingSources, 4).entries()) {
    tasks.push(async () => {
      const res = await translateJson(
        Object.fromEntries(chunk),
        `intermediarySources_batch_${idx + 1}`,
      );
      for (const [k, v] of Object.entries(res)) {
        coreEs.intermediarySources.sources[k] = v;
      }
    });
  }

  // 7. bibleDataset.metadata
  if (!coreEs.bibleDataset.metadata) {
    const payload = {
      ageFormulaDescription: dataset.metadata.ageFormulaDescription,
      methodologyNotes: dataset.metadata.methodologyNotes,
    };
    tasks.push(async () => {
      coreEs.bibleDataset.metadata = await translateJson(payload, 'bibleDataset.metadata');
    });
  }

  // 8. bibleDataset.books (batched by 6)
  const missingBooks = dataset.books
    .filter((b) => !coreEs.bibleDataset.books[b.id])
    .map((b) => {
      const linkLabels = {};
      for (const l of b.flowDiagram?.links || []) {
        if (l.label) linkLabels[`${l.source}__${l.target}`] = l.label;
      }
      return [
        b.id,
        {
          textualAssumptionsSummary: b.textualAssumptionsSummary,
          sourcePercentages: (b.sourcePercentages || []).map((sp) => ({
            label: sp.label,
            notes: sp.notes,
          })),
          flowDiagram: {
            nodes: Object.fromEntries(
              (b.flowDiagram?.nodes || []).map((n) => [
                n.id,
                { label: n.label, sublabel: n.sublabel, detail: n.detail },
              ]),
            ),
            links: linkLabels,
          },
        },
      ];
    });
  for (const [idx, chunk] of chunkEntries(missingBooks, 6).entries()) {
    tasks.push(async () => {
      const res = await translateJson(Object.fromEntries(chunk), `bibleBooks_batch_${idx + 1}`);
      for (const [k, v] of Object.entries(res)) {
        coreEs.bibleDataset.books[k] = v;
      }
    });
  }

  // 9. bibleDataset.manuscripts (batched by 10)
  const missingManuscripts = dataset.manuscripts
    .filter((m) => !coreEs.bibleDataset.manuscripts[m.id])
    .map((m) => [
      m.id,
      {
        name: m.name,
        dateDisplay: m.dateDisplay,
        language: m.language,
        script: m.script,
        repository: m.repository,
        discoveryLocation: m.discoveryLocation,
        summary: m.summary,
        significance: m.significance,
        coverage: (m.coverage || []).map((c) => ({
          bookId: c.bookId,
          completeness: c.completeness,
          ...(c.sampleVerses ? { sampleVerses: c.sampleVerses } : {}),
        })),
      },
    ]);
  for (const [idx, chunk] of chunkEntries(missingManuscripts, 10).entries()) {
    tasks.push(async () => {
      const res = await translateJson(Object.fromEntries(chunk), `manuscripts_batch_${idx + 1}`);
      for (const [k, v] of Object.entries(res)) {
        coreEs.bibleDataset.manuscripts[k] = v;
      }
    });
  }

  // 10. bibleDataset.existingEfforts (1 batch)
  const missingEfforts = dataset.existingEfforts
    .filter((ef) => !coreEs.bibleDataset.existingEfforts[ef.id])
    .map((ef) => [
      ef.id,
      {
        name: ef.name,
        organization: ef.organization,
        focus: ef.focus,
        howWeBuildOnIt: ef.howWeBuildOnIt,
        licenseOrAccess: ef.licenseOrAccess,
      },
    ]);
  if (missingEfforts.length > 0) {
    tasks.push(async () => {
      const res = await translateJson(Object.fromEntries(missingEfforts), 'existingEfforts');
      for (const [k, v] of Object.entries(res)) {
        coreEs.bibleDataset.existingEfforts[k] = v;
      }
    });
  }

  // 11. bibleDataset.verseProvenances (batched by 5) -> public/data-es/provenance-es.json
  const missingProvenances = dataset.verseProvenances
    .filter((vp) => !provenanceEs[vp.id])
    .map((vp) => [
      vp.id,
      {
        reference: vp.reference,
        esvText: vp.esvText,
        esvFootnotes: vp.esvFootnotes || [],
        assumptionSummary: vp.assumptionSummary,
        originalScrolls: Object.fromEntries(
          (vp.originalScrolls || []).map((s) => [
            s.manuscriptId,
            {
              label: s.label,
              dateDisplay: s.dateDisplay,
              originalLanguage: s.originalLanguage,
              readingEnglish: s.readingEnglish,
              notes: s.notes,
            },
          ]),
        ),
        consolidatedSolution: {
          edition: vp.consolidatedSolution.edition,
          textualBasis: vp.consolidatedSolution.textualBasis,
          assumptionsRequired: vp.consolidatedSolution.assumptionsRequired || [],
          scholarlyRationale: vp.consolidatedSolution.scholarlyRationale,
        },
        translationEfforts: Object.fromEntries(
          (vp.translationEfforts || []).map((te) => [
            te.version,
            {
              version: te.version,
              rendering: te.rendering,
              textualChoiceNote: te.textualChoiceNote,
            },
          ]),
        ),
        esvResult: {
          edition: vp.esvResult.edition,
          renderingNote: vp.esvResult.renderingNote,
          footnoteExplanation: vp.esvResult.footnoteExplanation,
        },
      },
    ]);
  for (const [idx, chunk] of chunkEntries(missingProvenances, 5).entries()) {
    tasks.push(async () => {
      const res = await translateJson(
        Object.fromEntries(chunk),
        `verseProvenances_batch_${idx + 1}`,
      );
      for (const [k, v] of Object.entries(res)) {
        provenanceEs[k] = v;
      }
    });
  }

  console.log(`Queued ${tasks.length} batched translation requests (concurrency=${CONCURRENCY}, ~13 RPM)...`);

  if (tasks.length > 0) {
    await runPool(tasks, CONCURRENCY, (done, total) => {
      writeJsonAtomic(CORE_OUT_PATH, coreEs);
      writeJsonAtomic(PROVENANCE_OUT_PATH, provenanceEs);
      console.log(`Progress: ${done}/${total} (${Math.round((done / total) * 100)}%)`);
    });
  }

  writeJsonAtomic(CORE_OUT_PATH, coreEs);
  writeJsonAtomic(PROVENANCE_OUT_PATH, provenanceEs);

  const coreSize = fs.statSync(CORE_OUT_PATH).size;
  const provSize = fs.statSync(PROVENANCE_OUT_PATH).size;

  console.log('\n=== Translation Verification ===');
  console.log(`bookOverviews: ${Object.keys(coreEs.bookOverviews).length}/66`);
  console.log(`assumptionLevels: ${Object.keys(coreEs.assumptionLevels).length}/4`);
  console.log(
    `narrativeIntro.chapters: ${Object.keys(coreEs.narrativeIntro.chapters).length}/${narrativeIntroMod.NARRATIVE_ESSAY_CHAPTERS.length}`,
  );
  console.log(
    `storyManuscriptExamples: ${Object.keys(coreEs.storyManuscriptExamples).length}/${storyExamplesMod.STORY_MANUSCRIPT_EXAMPLES.length}`,
  );
  console.log(
    `translationCatalog: ${Object.keys(coreEs.translationCatalog).length}/${translationCatalogMod.BUILTIN_TRANSLATIONS.filter((t) => !translationCatalogMod.SPANISH_TRANSLATION_IDS.has(t.id)).length}`,
  );
  console.log(
    `historicalAssemblages.bigPictureSteps: ${Object.keys(coreEs.historicalAssemblages.bigPictureSteps).length}/${historicalAssemblagesMod.BIG_PICTURE_STEPS.length}`,
  );
  console.log(
    `historicalAssemblages.eras: ${Object.keys(coreEs.historicalAssemblages.eras).length}/${historicalAssemblagesMod.HISTORICAL_ERAS.length}`,
  );
  console.log(
    `historicalAssemblages.survivalFactors: ${Object.keys(coreEs.historicalAssemblages.survivalFactors).length}/${historicalAssemblagesMod.SURVIVAL_FACTORS.length}`,
  );
  console.log(
    `historicalAssemblages.glossary: ${Object.keys(coreEs.historicalAssemblages.glossary).length}/${historicalAssemblagesMod.PLAIN_ENGLISH_GLOSSARY.length}`,
  );
  console.log(
    `intermediarySources.sources: ${Object.keys(coreEs.intermediarySources.sources).length}/${intermediarySourcesMod.INTERMEDIARY_SOURCES.length}`,
  );
  console.log(`bibleDataset.books: ${Object.keys(coreEs.bibleDataset.books).length}/66`);
  console.log(
    `bibleDataset.manuscripts: ${Object.keys(coreEs.bibleDataset.manuscripts).length}/84`,
  );
  console.log(
    `bibleDataset.existingEfforts: ${Object.keys(coreEs.bibleDataset.existingEfforts).length}/${dataset.existingEfforts.length}`,
  );
  console.log(`verseProvenances: ${Object.keys(provenanceEs).length}/80`);
  console.log(`coreDataEs.json size: ${(coreSize / 1024).toFixed(1)} KB`);
  console.log(`provenance-es.json size: ${(provSize / 1024).toFixed(1)} KB`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
