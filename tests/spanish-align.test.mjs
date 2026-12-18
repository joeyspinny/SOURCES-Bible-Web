import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve as pathResolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { onRequestOptions, onRequestPost, sanitizeAlignments } from '../functions/api/align-es.js';

const REPO_ROOT = pathResolve(dirname(fileURLToPath(import.meta.url)), '..');

function makeJsonPostRequest(body, rawBody = null) {
  return new Request('https://sources-bible.pages.dev/api/align-es', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: rawBody !== null ? rawBody : JSON.stringify(body),
  });
}

function makeSamplePayload(overrides = {}) {
  return {
    translationId: 'rv1909',
    bookId: 'genesis',
    chapter: 1,
    verse: 1,
    verseText: 'En el principio creó Dios los cielos y la tierra.',
    words: [
      { index: 0, orig: 'בְּרֵאשִׁית', strongs: 'H7225', gloss: 'beginning' },
      { index: 1, orig: 'בָּרָא', strongs: 'H1254', gloss: 'created' },
      { index: 2, orig: 'אֱלֹהִים', strongs: 'H0430', gloss: 'God' },
      { index: 3, orig: 'אֵת', strongs: 'H0853', gloss: '(obj)' },
      { index: 4, orig: 'הַשָּׁמַיִם', strongs: 'H8064', gloss: 'heavens' },
      { index: 5, orig: 'וְאֵת', strongs: 'H0853', gloss: 'and' },
      { index: 6, orig: 'הָאָרֶץ', strongs: 'H0776', gloss: 'earth' },
    ],
    ...overrides,
  };
}

test('align-es onRequestOptions returns 204 with CORS headers', async () => {
  const res = await onRequestOptions();
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), '*');
  assert.equal(res.headers.get('Access-Control-Allow-Methods'), 'POST, OPTIONS');
  assert.equal(res.headers.get('Access-Control-Allow-Headers'), 'Content-Type');
  assert.equal(res.headers.get('Access-Control-Max-Age'), '86400');
});

test('align-es onRequestPost rejects invalid JSON and invalid payloads with 400', async () => {
  const badJsonRes = await onRequestPost({
    request: makeJsonPostRequest(null, '{not-json'),
    env: {},
  });
  assert.equal(badJsonRes.status, 400);
  const badJsonBody = await badJsonRes.json();
  assert.equal(badJsonBody.ok, false);

  const emptyVerseRes = await onRequestPost({
    request: makeJsonPostRequest(makeSamplePayload({ verseText: '   ' })),
    env: {},
  });
  assert.equal(emptyVerseRes.status, 400);

  const tooLongVerseRes = await onRequestPost({
    request: makeJsonPostRequest(makeSamplePayload({ verseText: 'a'.repeat(2001) })),
    env: {},
  });
  assert.equal(tooLongVerseRes.status, 400);

  const tooManyWordsRes = await onRequestPost({
    request: makeJsonPostRequest(
      makeSamplePayload({
        words: Array.from({ length: 121 }, (_, i) => ({ index: i, orig: 'א' })),
      }),
    ),
    env: {},
  });
  assert.equal(tooManyWordsRes.status, 400);

  const emptyWordsRes = await onRequestPost({
    request: makeJsonPostRequest(makeSamplePayload({ words: [] })),
    env: {},
  });
  assert.equal(emptyWordsRes.status, 400);
});

test('align-es onRequestPost degrades gracefully with 200 unconfigured when GEMINI_API_KEY is missing', async () => {
  const res = await onRequestPost({
    request: makeJsonPostRequest(makeSamplePayload()),
    env: {},
  });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), '*');
  const data = await res.json();
  assert.deepEqual(data, {
    ok: false,
    cached: false,
    alignments: {},
    reason: 'unconfigured',
  });
});

test('sanitizeAlignments filters hallucinated phrases and validates case/accent-insensitive matches', () => {
  const verseText = 'En el principio creó Dios los cielos y la tierra.';
  const words = [
    { index: 0, orig: 'בְּרֵאשִׁית' },
    { index: 1, orig: 'בָּרָא' },
    { index: 2, orig: 'אֱלֹהִים' },
  ];
  const raw = {
    '0': ['principio', 'invented-word'],
    '1': ['creo', 'creó'], // accent-folded duplicate should dedupe
    '2': ['Dios'],
    '99': ['tierra'], // invalid word index should be dropped
  };
  const clean = sanitizeAlignments(raw, verseText, words);
  assert.deepEqual(clean, {
    '0': ['principio'],
    '1': ['creo'],
    '2': ['Dios'],
  });
});

test('align-es onRequestPost calls Gemini on cache miss, validates alignments, and caches in KV & Cache API', async () => {
  const originalFetch = globalThis.fetch;
  const originalCaches = globalThis.caches;

  const kvStore = new Map();
  const kvPutCalls = [];
  const edgeStore = new Map();
  const edgePutCalls = [];
  let fetchCalls = 0;

  globalThis.fetch = async (url, init) => {
    fetchCalls += 1;
    assert.ok(String(url).includes('gemini-2.5-flash-lite:generateContent'));
    assert.equal(init.method, 'POST');
    assert.equal(init.headers['x-goog-api-key'], 'test-gemini-key');
    return new Response(
      JSON.stringify({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    0: ['En el principio'],
                    1: ['creó', 'phantom'],
                    2: ['Dios'],
                    4: ['los cielos'],
                    6: ['la tierra'],
                  }),
                },
              ],
            },
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  };

  globalThis.caches = {
    default: {
      async match(req) {
        return edgeStore.get(req.url) || null;
      },
      async put(req, res) {
        edgePutCalls.push({ url: req.url, cacheControl: res.headers.get('Cache-Control') });
        edgeStore.set(req.url, res.clone());
      },
    },
  };

  const env = {
    GEMINI_API_KEY: 'test-gemini-key',
    ALIGN_CACHE: {
      async get(key, type) {
        const val = kvStore.get(key);
        if (!val) return null;
        return type === 'json' ? JSON.parse(val) : val;
      },
      async put(key, value, opts) {
        kvPutCalls.push({ key, opts });
        kvStore.set(key, value);
      },
    },
  };

  try {
    // 1. Cache miss -> calls Gemini & writes to KV + edge cache
    const res1 = await onRequestPost({
      request: makeJsonPostRequest(makeSamplePayload()),
      env,
    });
    assert.equal(res1.status, 200);
    const data1 = await res1.json();
    assert.equal(data1.ok, true);
    assert.equal(data1.cached, false);
    assert.deepEqual(data1.alignments, {
      '0': ['En el principio'],
      '1': ['creó'],
      '2': ['Dios'],
      '4': ['los cielos'],
      '6': ['la tierra'],
    });
    assert.equal(fetchCalls, 1);
    assert.equal(kvPutCalls.length, 1);
    assert.equal(kvPutCalls[0].opts?.expirationTtl, 2592000);
    assert.equal(edgePutCalls.length, 1);
    assert.equal(edgePutCalls[0].url, 'https://align-es.internal/v1/rv1909/genesis/1/1');
    assert.equal(edgePutCalls[0].cacheControl, 'public, max-age=2592000');

    // 2. Cache hit from KV -> does not call Gemini again
    const res2 = await onRequestPost({
      request: makeJsonPostRequest(makeSamplePayload()),
      env,
    });
    assert.equal(res2.status, 200);
    const data2 = await res2.json();
    assert.equal(data2.ok, true);
    assert.equal(data2.cached, true);
    assert.deepEqual(data2.alignments, data1.alignments);
    assert.equal(fetchCalls, 1);

    // 3. Cache hit from Cloudflare edge cache when KV is absent
    const res3 = await onRequestPost({
      request: makeJsonPostRequest(makeSamplePayload()),
      env: {},
    });
    assert.equal(res3.status, 200);
    const data3 = await res3.json();
    assert.equal(data3.ok, true);
    assert.equal(data3.cached, true);
    assert.deepEqual(data3.alignments, data1.alignments);
    assert.equal(fetchCalls, 1);
  } finally {
    globalThis.fetch = originalFetch;
    globalThis.caches = originalCaches;
  }
});

test('public/lexicon-es/ shards exist and contain valid Spanish glosses for Genesis 1:1 and John 3:16', () => {
  const lexiconEsDir = pathResolve(REPO_ROOT, 'public/lexicon-es');
  assert.ok(existsSync(lexiconEsDir), 'public/lexicon-es directory must exist');

  const shardNames = [
    ...Array.from({ length: 10 }, (_, i) => `G${i}.json`),
    ...Array.from({ length: 10 }, (_, i) => `H${i}.json`),
  ];

  const shards = {};
  for (const name of shardNames) {
    const shardPath = pathResolve(lexiconEsDir, name);
    assert.ok(existsSync(shardPath), `Missing Spanish lexicon shard: ${name}`);
    const parsed = JSON.parse(readFileSync(shardPath, 'utf8'));
    assert.equal(typeof parsed, 'object');
    assert.notEqual(parsed, null);
    shards[name] = parsed;
  }

  const requiredCodes = [
    // Genesis 1:1
    'H7225',
    'H1254',
    'H0430',
    'H8064',
    'H0776',
    // John 3:16
    'G0025',
    'G2316',
    'G2889',
    'G5207',
  ];

  for (const code of requiredCodes) {
    const shardName = `${code.slice(0, 2)}.json`;
    const entry = shards[shardName]?.[code];
    assert.ok(entry, `Missing entry ${code} in ${shardName}`);
    assert.equal(typeof entry.shortDef, 'string', `${code}.shortDef must be a string`);
    assert.ok(entry.shortDef.trim().length > 0, `${code}.shortDef must be non-empty`);
    assert.ok(Array.isArray(entry.glosses), `${code}.glosses must be an array`);
    assert.ok(entry.glosses.length > 0, `${code}.glosses must be non-empty`);
  }
});
