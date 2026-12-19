#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import * as esbuild from 'esbuild';

const API_KEY = process.env.GEMINI_API_KEY;
if (!API_KEY) {
  console.error('Missing GEMINI_API_KEY in environment.');
  process.exit(1);
}

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'public', 'data-es');
const INSIGHTS_OUT = path.join(OUT_DIR, 'insights-es.json');
const WITNESSES_OUT = path.join(OUT_DIR, 'witnesses-es.json');
const CACHE_PATH = '/tmp/translate_data_deep_cache.json';

const CONCURRENCY = 10;
const MAX_RETRIES = 12;
let globalPauseUntil = 0;

const PREFERRED_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-2.5-flash-lite',
  'gemini-3.1-flash-lite',
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function loadTsModule(relPath) {
  const absPath = path.join(ROOT, relPath);
  const res = await esbuild.build({
    entryPoints: [absPath],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
  });
  const code = res.outputFiles[0].text;
  return import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
}

async function detectModel() {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models?key=${API_KEY}`
  );
  if (!res.ok) {
    throw new Error(`Failed to list models: HTTP ${res.status}`);
  }
  const data = await res.json();
  const available = new Set(
    (data.models || [])
      .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
      .map((m) => m.name.replace(/^models\//, ''))
  );

  for (const candidate of PREFERRED_MODELS) {
    if (!available.has(candidate)) continue;
    const probe = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${candidate}:generateContent?key=${API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: 'Reply {"ok":true}' }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            maxOutputTokens: 32,
          },
        }),
      }
    );
    if (probe.ok) return candidate;
  }

  for (const name of available) {
    if (name.includes('flash-lite') && !name.includes('tts') && !name.includes('image')) {
      return name;
    }
  }
  throw new Error('No working Flash-Lite model found.');
}

async function callGeminiJson(model, prompt, attempt = 0) {
  const now = Date.now();
  if (globalPauseUntil > now) {
    await sleep(globalPauseUntil - now);
  }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${API_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.15,
        },
      }),
    }
  );

  if (res.status === 429 || res.status >= 500) {
    if (attempt >= MAX_RETRIES) {
      throw new Error(`Gemini HTTP ${res.status} after ${MAX_RETRIES} retries`);
    }
    const backoff = Math.min(30000, 1000 * Math.pow(1.6, attempt)) + Math.random() * 500;
    if (res.status === 429) {
      globalPauseUntil = Math.max(globalPauseUntil, Date.now() + 3000);
    }
    await sleep(backoff);
    return callGeminiJson(model, prompt, attempt + 1);
  }

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Gemini HTTP ${res.status}: ${body.slice(0, 300)}`);
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    if (attempt >= MAX_RETRIES) {
      throw new Error('Empty Gemini response after retries');
    }
    await sleep(1000);
    return callGeminiJson(model, prompt, attempt + 1);
  }

  try {
    return JSON.parse(text);
  } catch (err) {
    // Attempt to strip markdown fences if any
    const cleaned = text.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
    try {
      return JSON.parse(cleaned);
    } catch {
      if (attempt >= MAX_RETRIES) {
        throw new Error(`Invalid JSON from Gemini: ${err.message}`);
      }
      await sleep(800);
      return callGeminiJson(model, prompt, attempt + 1);
    }
  }
}

async function runPool(tasks, concurrency) {
  const results = new Array(tasks.length);
  let nextIdx = 0;

  async function worker() {
    while (true) {
      const idx = nextIdx++;
      if (idx >= tasks.length) break;
      results[idx] = await tasks[idx]();
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, tasks.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

function loadCache() {
  try {
    if (fs.existsSync(CACHE_PATH)) {
      return JSON.parse(fs.readFileSync(CACHE_PATH, 'utf8'));
    }
  } catch {
    // ignore corrupt cache
  }
  return {};
}

function saveCache(cache) {
  fs.writeFileSync(CACHE_PATH, JSON.stringify(cache), 'utf8');
}

const SYSTEM_RULES = `You are a scholarly bilingual biblical studies translator (English -> natural, idiomatic Spanish).
Rules:
1. Translate all user-visible English prose, titles, labels, badges, summaries, descriptions, quotes, citations, and notes into natural, accurate Spanish.
2. Use standard Spanish Bible book names (Génesis, Éxodo, Levítico, Números, Deuteronomio, Josué, Jueces, Rut, 1 Samuel, Salmos, Proverbios, Isaías, Mateo, Marcos, Lucas, Juan, Hechos, Romanos, Apocalipsis, etc.) and standard Spanish manuscript names (Códice Sinaítico, Códice Vaticano, Códice Alejandrino, Códice de Leningrado, Rollos del Mar Muerto, Septuaginta, Peshitta, Vulgata).
3. KEEP INTACT and NEVER alter: JSON keys, IDs, URLs, Strong's codes (H3068, G2424), Hebrew/Aramaic/Greek/Paleo-Hebrew scripts (בראשית, יהוה, ΙΣ, ΛΟΓΟΣ, 𐤉𐤄𐤅𐤄), transliterations, and years/numbers.
4. For historical church/theologian names, use standard Spanish forms where established (e.g., Augustine -> Agustín de Hipona, John Chrysostom -> Juan Crisóstomo, Martin Luther -> Martín Lutero, John Calvin -> Juan Calvino, Thomas Aquinas -> Tomás de Aquino, Irenaeus of Lyons -> Ireneo de Lyon, Athanasius -> Atanasio, Jerome -> Jerónimo, Origen -> Orígenes), while keeping modern names as-is (Charles H. Spurgeon, Jonathan Edwards, Tim Keller, John Piper, C.S. Lewis, Dietrich Bonhoeffer, Martyn Lloyd-Jones, Rashi).
5. Preserve the exact JSON structure and every key of each input item.`;

async function translateBatchedMap(model, cache, cacheNamespace, entries, batchSize, extraHint = '') {
  if (!cache[cacheNamespace]) cache[cacheNamespace] = {};
  const sectionCache = cache[cacheNamespace];

  const missingKeys = Object.keys(entries).filter((k) => !sectionCache[k]);
  if (missingKeys.length === 0) {
    console.log(`  [${cacheNamespace}] cached (${Object.keys(entries).length}/${Object.keys(entries).length})`);
    return sectionCache;
  }

  console.log(`  [${cacheNamespace}] translating ${missingKeys.length} items (${Object.keys(entries).length} total)...`);
  const batches = [];
  for (let i = 0; i < missingKeys.length; i += batchSize) {
    batches.push(missingKeys.slice(i, i + batchSize));
  }

  let completedBatches = 0;
  const tasks = batches.map((batchKeys, bIdx) => async () => {
    const payload = {};
    for (const k of batchKeys) {
      payload[k] = entries[k];
    }
    const prompt = `${SYSTEM_RULES}
${extraHint ? `Additional instructions: ${extraHint}\n` : ''}
Translate the values in the following JSON object from English to Spanish. Return ONLY a JSON object with the exact same top-level keys and exact same nested field names.

INPUT JSON:
${JSON.stringify(payload)}`;

    let translated = await callGeminiJson(model, prompt);

    // Retry individually or re-request any missing keys
    const missingInResp = batchKeys.filter((k) => !translated || typeof translated[k] !== 'object' || translated[k] === null);
    if (missingInResp.length > 0) {
      const retryPayload = {};
      for (const k of missingInResp) retryPayload[k] = entries[k];
      const retryPrompt = `${SYSTEM_RULES}
${extraHint ? `Additional instructions: ${extraHint}\n` : ''}
Translate EVERY key in this JSON object to Spanish, returning the exact same keys and nested fields:
${JSON.stringify(retryPayload)}`;
      const retryRes = await callGeminiJson(model, retryPrompt);
      translated = { ...(translated || {}), ...(retryRes || {}) };
    }

    for (const k of batchKeys) {
      if (translated && translated[k] && typeof translated[k] === 'object') {
        sectionCache[k] = translated[k];
      } else {
        throw new Error(`[${cacheNamespace}] Batch ${bIdx} failed to return key "${k}"`);
      }
    }

    completedBatches++;
    if (completedBatches % 5 === 0 || completedBatches === batches.length) {
      saveCache(cache);
      console.log(`  [${cacheNamespace}] ${completedBatches}/${batches.length} batches done`);
    }
  });

  await runPool(tasks, CONCURRENCY);
  saveCache(cache);
  return sectionCache;
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const cache = loadCache();
  const model = await detectModel();
  console.log(`Using Gemini model: ${model}`);

  // =========================================================================
  // LOAD GROUP A SOURCE MODULES
  // =========================================================================
  const tcMod = await loadTsModule('src/data/textualCriticismInsights.ts');
  const wiMod = await loadTsModule('src/data/wordInsights.ts');
  const shMod = await loadTsModule('src/data/scrollHighlights.ts');

  // 1. Textual Criticism Insights (80)
  const tcInput = {};
  for (const [k, v] of Object.entries(tcMod.CURATED_TEXTUAL_CRITICISM_INSIGHTS)) {
    tcInput[k] = {
      headline: v.headline,
      ...(v.whatToObserveInImages ? { whatToObserveInImages: v.whatToObserveInImages } : {}),
      textualInsight: v.textualInsight,
      whatItMeans: v.whatItMeans,
      ...(v.witnessesCompared ? { witnessesCompared: v.witnessesCompared } : {}),
    };
  }
  const tcEs = await translateBatchedMap(model, cache, 'tcInsights', tcInput, 8);

  // 2. Word Insights: scribalNotes (13), wordFamilies (10), topics (15)
  const scribalProbes = [
    { strongs: 'H3068', manuscriptId: '1qisaa' },
    { strongs: 'H3068', manuscriptId: 'leningrad-codex' },
    { strongs: 'G2424', manuscriptId: 'codex-sinaiticus' },
    { strongs: 'G5547', manuscriptId: 'p52' },
    { strongs: 'G2316' },
    { strongs: 'G2962' },
    { strongs: 'G4151' },
    { strongs: 'G5207' },
    { strongs: 'G3962' },
    { strongs: 'G4716' },
  ];
  const scribalNotesInput = {};
  for (const p of scribalProbes) {
    const res = wiMod.getWordInsights(p);
    for (const n of res?.scribalNotes || []) {
      if (!scribalNotesInput[n.id]) {
        scribalNotesInput[n.id] = {
          badge: n.badge,
          title: n.title,
          body: n.body,
          ...(n.highlightForms ? { highlightForms: n.highlightForms } : {}),
        };
      }
    }
  }
  const scribalNotesEs = await translateBatchedMap(
    model,
    cache,
    'wiScribalNotes',
    scribalNotesInput,
    13,
    'In highlightForms, keep Hebrew/Greek characters, YHWH, Adonai, Niqqud, Te’amim, Scriptio Continua intact; only translate English phrases like Unpointed Consonants, Paleo-Hebrew, Reed Papyrus, Unspaced Hand, LORD.'
  );

  const wordFamiliesInput = {};
  for (const fam of wiMod.WORD_INSIGHT_FAMILIES) {
    const relatedWords = {};
    for (const rw of fam.relatedWords) {
      relatedWords[rw.strongs] = {
        label: rw.englishLabel,
        nuance: rw.nuance,
      };
    }
    wordFamiliesInput[fam.id] = {
      title: fam.title,
      badge: fam.badge,
      summary: fam.summary,
      relatedWords,
    };
  }
  const wordFamiliesEs = await translateBatchedMap(
    model,
    cache,
    'wiFamiliesV2',
    wordFamiliesInput,
    5,
    'Translate every "label" and "nuance" field into Spanish (e.g., "LORD (YHWH)" -> "SEÑOR (YHWH)", "God" -> "Dios").'
  );

  const topicsInput = {};
  for (const t of wiMod.ALL_INSIGHT_TOPICS) {
    topicsInput[t.id] = {
      title: t.title,
      badge: t.badge,
      summary: t.summary,
    };
  }
  const topicsEs = await translateBatchedMap(model, cache, 'wiTopics', topicsInput, 8);

  // 3. Scroll Highlights: exactFolios (39) & scriptSpecimens (48)
  const exactFoliosInput = {};
  for (const f of shMod.EXACT_FOLIO_HIGHLIGHTS) {
    const key = `${f.manuscriptId}::${f.verseKeys[0]}`;
    const regions = {};
    for (const r of f.regions) {
      regions[r.id] = {
        label: r.label,
        gloss: r.englishGloss,
        letterGuide: r.letterGuide,
      };
    }
    exactFoliosInput[key] = {
      imageCredit: f.imageCredit,
      folioLabel: f.folioLabel,
      scriptDescription: f.scriptDescription,
      regions,
    };
  }
  const exactFoliosEs = await translateBatchedMap(
    model,
    cache,
    'shExactFoliosV2',
    exactFoliosInput,
    6,
    'Translate every "label", "gloss", and "letterGuide" field into natural Spanish.'
  );

  const specimensInput = {};
  for (const [msId, spec] of Object.entries(shMod.REPRESENTATIVE_SCRIPT_SPECIMENS)) {
    specimensInput[msId] = {
      scriptStyleLabel: spec.scriptStyleLabel,
      scribalHandNote: spec.scribalHandNote,
    };
  }
  const specimensEs = await translateBatchedMap(model, cache, 'shSpecimens', specimensInput, 12);

  // Assemble & write insights-es.json
  const insightsJson = {
    textualCriticism: Object.fromEntries(Object.keys(tcInput).map((k) => [k, tcEs[k]])),
    wordInsights: {
      scribalNotes: Object.fromEntries(Object.keys(scribalNotesInput).map((k) => [k, scribalNotesEs[k]])),
      wordFamilies: Object.fromEntries(
        Object.keys(wordFamiliesInput).map((k) => {
          const fam = wordFamiliesEs[k];
          const relatedWords = {};
          for (const [s, rw] of Object.entries(fam.relatedWords || {})) {
            relatedWords[s] = {
              englishLabel: rw.label ?? rw.englishLabel,
              nuance: rw.nuance,
            };
          }
          return [k, { title: fam.title, badge: fam.badge, summary: fam.summary, relatedWords }];
        })
      ),
      topics: Object.fromEntries(Object.keys(topicsInput).map((k) => [k, topicsEs[k]])),
    },
    scrollHighlights: {
      exactFolios: Object.fromEntries(
        Object.keys(exactFoliosInput).map((k) => {
          const f = exactFoliosEs[k];
          const regions = {};
          for (const [rid, reg] of Object.entries(f.regions || {})) {
            regions[rid] = {
              label: reg.label,
              englishGloss: reg.gloss ?? reg.englishGloss,
              letterGuide: reg.letterGuide,
            };
          }
          return [
            k,
            {
              imageCredit: f.imageCredit,
              folioLabel: f.folioLabel,
              scriptDescription: f.scriptDescription,
              regions,
            },
          ];
        })
      ),
      scriptSpecimens: Object.fromEntries(Object.keys(specimensInput).map((k) => [k, specimensEs[k]])),
    },
  };
  fs.writeFileSync(INSIGHTS_OUT, JSON.stringify(insightsJson, null, 2), 'utf8');

  // =========================================================================
  // LOAD GROUP B SOURCE MODULES
  // =========================================================================
  const cwMod = await loadTsModule('src/data/curatedWitnesses.ts');
  const leMod = await loadTsModule('src/data/livingEchoesLinks.ts');

  // 1. WITNESS_ERA_META (5)
  const eraMetaInput = {};
  for (const [eraId, meta] of Object.entries(cwMod.WITNESS_ERA_META)) {
    eraMetaInput[eraId] = {
      label: meta.label,
      shortLabel: meta.shortLabel,
    };
  }
  const eraMetaEs = await translateBatchedMap(model, cache, 'cwEraMeta', eraMetaInput, 5);

  // 2. CURATED_PASSAGE_WITNESSES (65 — includes OT & NT preacher witnesses)
  const passageInput = {};
  for (const [verseKey, p] of Object.entries(cwMod.CURATED_PASSAGE_WITNESSES)) {
    const witnesses = {};
    for (const w of p.witnesses) {
      witnesses[w.id] = {
        author: w.author,
        dates: w.dates,
        traditionLabel: w.traditionLabel,
        citation: w.citation,
        quote: w.quote,
        contextNote: w.contextNote,
      };
    }
    const livingEchoes = {};
    for (const e of p.livingEchoes || []) {
      livingEchoes[e.id] = {
        ministryLabel: e.ministryLabel,
        title: e.title,
        format: e.format,
        ...(e.contextNote ? { contextNote: e.contextNote } : {}),
      };
    }
    passageInput[verseKey] = {
      reference: p.reference,
      title: p.title,
      lineageBridge: p.lineageBridge.map((step) => ({
        stage: step.stage,
        label: step.label,
        detail: step.detail,
      })),
      faultLine: {
        headline: p.faultLine.headline,
        consensus: p.faultLine.consensus,
        faultLine: p.faultLine.faultLine,
      },
      witnesses,
      livingEchoes,
    };
  }
  const passageEs = await translateBatchedMap(model, cache, 'cwPassages', passageInput, 3);

  // 3. Dynamic LivingEchoLinks from livingEchoesLinks.ts & preacherArchiveLinks.ts across all 1,189 chapters
  const echoById = new Map();
  for (const [bookId, meta] of Object.entries(leMod.BOOK_LINK_META)) {
    for (let ch = 1; ch <= meta.chapters; ch++) {
      for (const item of leMod.getLivingEchoesForPassage(bookId, ch)) {
        if (!echoById.has(item.id)) {
          echoById.set(item.id, {
            ministryLabel: item.ministryLabel,
            title: item.title,
            format: item.format,
            ...(item.contextNote ? { contextNote: item.contextNote } : {}),
          });
        }
      }
    }
  }

  // Deduplicate identical payloads to minimize Gemini calls
  const sigToRepKey = new Map();
  const idToSig = new Map();
  const uniqueEchoesInput = {};
  for (const [id, obj] of echoById.entries()) {
    const sig = JSON.stringify(obj);
    idToSig.set(id, sig);
    if (!sigToRepKey.has(sig)) {
      sigToRepKey.set(sig, id);
      uniqueEchoesInput[id] = obj;
    }
  }
  console.log(`  [dynamicLivingEchoes] ${echoById.size} total IDs -> ${Object.keys(uniqueEchoesInput).length} unique payloads`);
  const uniqueEchoesEs = await translateBatchedMap(model, cache, 'dynamicEchoes', uniqueEchoesInput, 30);

  const dynamicLivingEchoesEs = {};
  for (const [id, sig] of idToSig.entries()) {
    const repKey = sigToRepKey.get(sig);
    dynamicLivingEchoesEs[id] = uniqueEchoesEs[repKey];
  }

  const witnessesJson = {
    eraMeta: Object.fromEntries(Object.keys(eraMetaInput).map((k) => [k, eraMetaEs[k]])),
    passageWitnesses: Object.fromEntries(Object.keys(passageInput).map((k) => [k, passageEs[k]])),
    dynamicLivingEchoes: dynamicLivingEchoesEs,
  };
  fs.writeFileSync(WITNESSES_OUT, JSON.stringify(witnessesJson, null, 2), 'utf8');

  // Verify both outputs
  const parsedInsights = JSON.parse(fs.readFileSync(INSIGHTS_OUT, 'utf8'));
  const parsedWitnesses = JSON.parse(fs.readFileSync(WITNESSES_OUT, 'utf8'));
  const insightsSize = fs.statSync(INSIGHTS_OUT).size;
  const witnessesSize = fs.statSync(WITNESSES_OUT).size;

  console.log('\n=== DONE ===');
  console.log(`insights-es.json: ${(insightsSize / 1024).toFixed(1)} KB`);
  console.log('  textualCriticism:', Object.keys(parsedInsights.textualCriticism).length);
  console.log('  wordInsights.scribalNotes:', Object.keys(parsedInsights.wordInsights.scribalNotes).length);
  console.log('  wordInsights.wordFamilies:', Object.keys(parsedInsights.wordInsights.wordFamilies).length);
  console.log('  wordInsights.topics:', Object.keys(parsedInsights.wordInsights.topics).length);
  console.log('  scrollHighlights.exactFolios:', Object.keys(parsedInsights.scrollHighlights.exactFolios).length);
  console.log('  scrollHighlights.scriptSpecimens:', Object.keys(parsedInsights.scrollHighlights.scriptSpecimens).length);

  console.log(`witnesses-es.json: ${(witnessesSize / 1024).toFixed(1)} KB`);
  console.log('  eraMeta:', Object.keys(parsedWitnesses.eraMeta).length);
  console.log('  passageWitnesses:', Object.keys(parsedWitnesses.passageWitnesses).length);
  console.log('  dynamicLivingEchoes:', Object.keys(parsedWitnesses.dynamicLivingEchoes).length);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
