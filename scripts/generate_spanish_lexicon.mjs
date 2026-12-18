#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const API_KEY = process.env.GEMINI_API_KEY;
if (!API_KEY) {
  console.error('Missing GEMINI_API_KEY in environment.');
  process.exit(1);
}

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'public', 'lexicon');
const OUT_DIR = path.join(ROOT, 'public', 'lexicon-es');

const BATCH_SIZE = 150;
const CONCURRENCY = 8;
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
      .filter((m) =>
        (m.supportedGenerationMethods || []).includes('generateContent')
      )
      .map((m) => m.name.replace(/^models\//, ''))
  );

  for (const candidate of PREFERRED_MODELS) {
    if (!available.has(candidate)) continue;
    // Probe with a tiny request because some listed models return 404 for new users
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
    if (probe.ok) {
      return candidate;
    }
  }

  // Fallback: any flash-lite model
  for (const name of available) {
    if (name.includes('flash-lite') && !name.includes('tts') && !name.includes('image')) {
      return name;
    }
  }
  throw new Error('No working Flash-Lite model found.');
}

function buildCompactInput(id, entry) {
  const fullSnippet = (entry.fullDef || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);
  return {
    id,
    lang: entry.language || '',
    pos: entry.partOfSpeech || '',
    shortDef: entry.shortDef || '',
    hint: fullSnippet,
  };
}

function normalizeEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const shortDef = String(raw.shortDef || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!shortDef) return null;

  const rawGlosses = Array.isArray(raw.glosses) ? raw.glosses : [];
  const seen = new Set();
  const glosses = [];
  for (const g of rawGlosses) {
    const clean = String(g || '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      glosses.push(clean);
      if (glosses.length >= 6) break;
    }
  }
  if (glosses.length === 0) return null;
  return { shortDef, glosses };
}

function isValidEntry(entry) {
  return (
    entry &&
    typeof entry.shortDef === 'string' &&
    entry.shortDef.trim().length > 0 &&
    Array.isArray(entry.glosses) &&
    entry.glosses.length > 0
  );
}

async function translateBatch(model, items) {
  const prompt = `Translate these Strong's Hebrew/Aramaic/Greek biblical lexicon entries into Spanish for runtime word alignment against Spanish Bibles (RV1909, BES, PDT, VBL).

Return a single JSON object mapping each input "id" to:
{
  "shortDef": "concise natural Spanish definition (1 line)",
  "glosses": ["2 to 6 lowercase Spanish Bible word forms/stems/inflections commonly used to translate this word"]
}

Guidelines:
- Use standard Spanish biblical vocabulary (Reina-Valera 1909 / BES / PDT / VBL).
- "shortDef" must be a concise 1-line Spanish definition (no newlines).
- "glosses" must be 2-6 lowercase Spanish words or stems, including classic RV1909 forms when common (e.g. for "to create": ["crear","creó","crió","creado","formar"]; for "beginning": ["principio","comienzo","primicias"]; for "God": ["dios","dioses","jueces"]; for "heavens": ["cielos","cielo"]; for "earth/land": ["tierra","país","suelo"]).
- For proper names (people, places), give the Spanish biblical spelling(s) in "glosses" (e.g. ["david"], ["jerusalén"], ["moisés"]) and a brief 1-line Spanish description in "shortDef".
- Include EVERY "id" from the input in the output JSON object.

Input entries:
${JSON.stringify(items)}`;

  let lastErr;
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    const waitMs = globalPauseUntil - Date.now();
    if (waitMs > 0) {
      await sleep(waitMs + Math.random() * 1000);
    }
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${API_KEY}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature: 0.1,
              maxOutputTokens: 32768,
            },
          }),
        }
      );

      if (res.status === 429) {
        const errText = await res.text().catch(() => '');
        const match = errText.match(/"retryDelay"\s*:\s*"(\d+)s"/);
        const retrySec = match ? Number(match[1]) : 30;
        const pauseMs = Math.max(retrySec * 1000, 15000);
        globalPauseUntil = Math.max(globalPauseUntil, Date.now() + pauseMs);
        throw new Error(`HTTP 429 (pausing ${Math.round(pauseMs / 1000)}s): ${errText.slice(0, 160)}`);
      }
      if (res.status >= 500) {
        const errText = await res.text().catch(() => '');
        throw new Error(`HTTP ${res.status}: ${errText.slice(0, 200)}`);
      }
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new Error(`HTTP ${res.status}: ${errText.slice(0, 300)}`);
      }

      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) {
        throw new Error('Empty candidate text in response');
      }
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Response JSON is not an object');
      }
      return parsed;
    } catch (err) {
      lastErr = err;
      const delay = Math.min(45000, 2000 * Math.pow(1.7, attempt)) + Math.random() * 1000;
      await sleep(delay);
    }
  }
  throw lastErr;
}

async function runPool(tasks, concurrency) {
  let idx = 0;
  const workers = Array.from({ length: concurrency }, async () => {
    while (idx < tasks.length) {
      const current = idx++;
      await tasks[current]();
    }
  });
  await Promise.all(workers);
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const model = await detectModel();
  console.log(`Using Gemini model: ${model}`);

  const shardFiles = fs
    .readdirSync(SRC_DIR)
    .filter((f) => f.endsWith('.json'))
    .sort();

  const shardStates = new Map();
  const tasks = [];

  for (const file of shardFiles) {
    const srcPath = path.join(SRC_DIR, file);
    const outPath = path.join(OUT_DIR, file);
    const srcData = JSON.parse(fs.readFileSync(srcPath, 'utf8'));
    const allKeys = Object.keys(srcData);

    let existing = {};
    if (fs.existsSync(outPath)) {
      try {
        existing = JSON.parse(fs.readFileSync(outPath, 'utf8'));
      } catch {
        existing = {};
      }
    }

    const result = {};
    const missingKeys = [];
    for (const k of allKeys) {
      if (isValidEntry(existing[k])) {
        result[k] = existing[k];
      } else {
        missingKeys.push(k);
      }
    }

    shardStates.set(file, { outPath, srcData, allKeys, result, dirty: false });

    if (missingKeys.length === 0) {
      console.log(`[${file}] Already complete (${allKeys.length}/${allKeys.length})`);
      continue;
    }

    console.log(
      `[${file}] Queuing ${missingKeys.length}/${allKeys.length} entries in ${Math.ceil(
        missingKeys.length / BATCH_SIZE
      )} batches`
    );

    for (let i = 0; i < missingKeys.length; i += BATCH_SIZE) {
      const batchKeys = missingKeys.slice(i, i + BATCH_SIZE);
      tasks.push(async () => {
        const items = batchKeys.map((k) => buildCompactInput(k, srcData[k]));
        const translated = await translateBatch(model, items);
        const state = shardStates.get(file);
        let added = 0;
        for (const k of batchKeys) {
          const norm = normalizeEntry(translated[k]);
          if (norm) {
            state.result[k] = norm;
            added++;
          }
        }
        // Order keys consistently and flush shard progress
        const ordered = {};
        for (const k of state.allKeys) {
          if (state.result[k]) ordered[k] = state.result[k];
        }
        fs.writeFileSync(state.outPath, JSON.stringify(ordered));
        console.log(
          `[${file}] Batch +${added}/${batchKeys.length} (shard total: ${Object.keys(ordered).length}/${state.allKeys.length})`
        );
      });
    }
  }

  if (tasks.length > 0) {
    await runPool(tasks, CONCURRENCY);
  }

  // Cleanup pass for any keys missed by the model in a batch
  const retryTasks = [];
  for (const file of shardFiles) {
    const state = shardStates.get(file);
    const missing = state.allKeys.filter((k) => !isValidEntry(state.result[k]));
    if (missing.length > 0) {
      console.log(`[${file}] Cleanup pass for ${missing.length} missing keys`);
      for (let i = 0; i < missing.length; i += 50) {
        const batchKeys = missing.slice(i, i + 50);
        retryTasks.push(async () => {
          const items = batchKeys.map((k) => buildCompactInput(k, state.srcData[k]));
          const translated = await translateBatch(model, items);
          for (const k of batchKeys) {
            const norm = normalizeEntry(translated[k]);
            if (norm) state.result[k] = norm;
          }
          const ordered = {};
          for (const k of state.allKeys) {
            if (state.result[k]) ordered[k] = state.result[k];
          }
          fs.writeFileSync(state.outPath, JSON.stringify(ordered));
        });
      }
    }
  }

  if (retryTasks.length > 0) {
    await runPool(retryTasks, Math.min(CONCURRENCY, retryTasks.length));
  }

  // Final summary
  let totalSrc = 0;
  let totalOut = 0;
  let totalBytes = 0;
  for (const file of shardFiles) {
    const state = shardStates.get(file);
    const outCount = Object.keys(state.result).length;
    totalSrc += state.allKeys.length;
    totalOut += outCount;
    if (fs.existsSync(state.outPath)) {
      totalBytes += fs.statSync(state.outPath).size;
    }
  }
  const pct = ((totalOut / totalSrc) * 100).toFixed(2);
  console.log(
    `Done: ${shardFiles.length} shards, ${totalOut}/${totalSrc} entries (${pct}%), ${(
      totalBytes /
      (1024 * 1024)
    ).toFixed(2)} MB`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
