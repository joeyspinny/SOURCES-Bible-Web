const GEMINI_MODEL = 'gemini-2.5-flash-lite';
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;
const CACHE_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days
const MAX_VERSE_TEXT_LENGTH = 2000;
const MAX_WORDS_COUNT = 120;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      Pragma: 'no-cache',
      ...CORS_HEADERS,
      ...extraHeaders,
    },
  });
}

function normalizeForMatch(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function buildCacheUrl(translationId, bookId, chapter, verse) {
  const t = encodeURIComponent(String(translationId).trim().toLowerCase());
  const b = encodeURIComponent(String(bookId).trim().toLowerCase());
  const c = encodeURIComponent(String(chapter).trim());
  const v = encodeURIComponent(String(verse).trim());
  return `https://align-es.internal/v1/${t}/${b}/${c}/${v}`;
}

function buildKvKey(translationId, bookId, chapter, verse) {
  const t = String(translationId).trim().toLowerCase();
  const b = String(bookId).trim().toLowerCase();
  const c = String(chapter).trim();
  const v = String(verse).trim();
  return `align-es:v1:${t}:${b}:${c}:${v}`;
}

function validateRequestPayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { error: 'Request body must be a JSON object.' };
  }

  const translationId = String(payload.translationId || '').trim();
  const bookId = String(payload.bookId || '').trim();
  const chapter = payload.chapter;
  const verse = payload.verse;
  const verseText = typeof payload.verseText === 'string' ? payload.verseText.trim() : '';
  const words = payload.words;

  if (!translationId || translationId.length > 64) {
    return { error: 'Invalid or missing "translationId".' };
  }
  if (!bookId || bookId.length > 64) {
    return { error: 'Invalid or missing "bookId".' };
  }
  if (
    chapter === undefined ||
    chapter === null ||
    String(chapter).trim() === '' ||
    String(chapter).length > 16
  ) {
    return { error: 'Invalid or missing "chapter".' };
  }
  if (
    verse === undefined ||
    verse === null ||
    String(verse).trim() === '' ||
    String(verse).length > 16
  ) {
    return { error: 'Invalid or missing "verse".' };
  }
  if (!verseText || verseText.length > MAX_VERSE_TEXT_LENGTH) {
    return {
      error: `"verseText" must be a non-empty string of at most ${MAX_VERSE_TEXT_LENGTH} characters.`,
    };
  }
  if (!Array.isArray(words) || words.length === 0 || words.length > MAX_WORDS_COUNT) {
    return {
      error: `"words" must be a non-empty array of at most ${MAX_WORDS_COUNT} items.`,
    };
  }

  const normalizedWords = [];
  for (let i = 0; i < words.length; i += 1) {
    const item = words[i];
    if (!item || typeof item !== 'object') {
      return { error: `Invalid word entry at index ${i}.` };
    }
    const idx = Number(item.index);
    if (!Number.isInteger(idx) || idx < 0) {
      return { error: `Word entry at ${i} must have a non-negative integer "index".` };
    }
    const orig = typeof item.orig === 'string' ? item.orig.trim() : '';
    if (!orig || orig.length > 120) {
      return { error: `Word entry at ${i} must have a non-empty "orig" string.` };
    }
    normalizedWords.push({
      index: idx,
      orig,
      ...(typeof item.strongs === 'string' && item.strongs.trim()
        ? { strongs: item.strongs.trim() }
        : {}),
      ...(typeof item.gloss === 'string' && item.gloss.trim()
        ? { gloss: item.gloss.trim() }
        : {}),
    });
  }

  return {
    translationId,
    bookId,
    chapter: String(chapter).trim(),
    verse: String(verse).trim(),
    verseText,
    words: normalizedWords,
  };
}

/**
 * Validates and sanitizes alignments returned by Gemini so every phrase
 * actually appears in `verseText` (case- and accent-insensitive).
 */
export function sanitizeAlignments(rawAlignments, verseText, words) {
  const sanitized = {};
  const validIndices = new Set(words.map((w) => String(w.index)));
  const normalizedVerse = normalizeForMatch(verseText);

  if (!rawAlignments || typeof rawAlignments !== 'object' || Array.isArray(rawAlignments)) {
    return sanitized;
  }

  for (const [key, value] of Object.entries(rawAlignments)) {
    const cleanKey = String(key).trim();
    if (!validIndices.has(cleanKey)) continue;

    const candidates = Array.isArray(value)
      ? value
      : typeof value === 'string'
        ? [value]
        : [];

    const seen = new Set();
    const validPhrases = [];

    for (const candidate of candidates) {
      if (typeof candidate !== 'string') continue;
      const trimmed = candidate.replace(/\s+/g, ' ').trim();
      if (!trimmed) continue;

      const normPhrase = normalizeForMatch(trimmed);
      if (!normPhrase || !normalizedVerse.includes(normPhrase)) continue;

      if (!seen.has(normPhrase)) {
        seen.add(normPhrase);
        validPhrases.push(trimmed);
      }
    }

    if (validPhrases.length > 0) {
      sanitized[cleanKey] = validPhrases;
    }
  }

  return sanitized;
}

function parseGeminiJsonText(rawText) {
  if (typeof rawText !== 'string') return null;
  let cleaned = rawText.trim();
  if (!cleaned) return null;

  // Strip optional markdown code fences if present
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function readFromCaches(env, cacheUrl, kvKey) {
  // 1. Check KV cache if bound
  if (env?.ALIGN_CACHE && typeof env.ALIGN_CACHE.get === 'function') {
    try {
      const kvRaw = await env.ALIGN_CACHE.get(kvKey, 'json');
      if (kvRaw && typeof kvRaw === 'object' && kvRaw.alignments) {
        return kvRaw.alignments;
      }
    } catch {
      // Ignore KV read errors and fall through
    }
  }

  // 2. Check Cloudflare edge cache
  if (typeof caches !== 'undefined' && caches?.default) {
    try {
      const cacheKey = new Request(cacheUrl, { method: 'GET' });
      const cachedRes = await caches.default.match(cacheKey);
      if (cachedRes) {
        const data = await cachedRes.json();
        if (data && typeof data === 'object' && data.alignments) {
          return data.alignments;
        }
      }
    } catch {
      // Ignore edge cache read errors
    }
  }

  return null;
}

async function writeToCaches(env, cacheUrl, kvKey, alignments) {
  const payload = { alignments };
  const tasks = [];

  if (env?.ALIGN_CACHE && typeof env.ALIGN_CACHE.put === 'function') {
    tasks.push(
      Promise.resolve()
        .then(() =>
          env.ALIGN_CACHE.put(kvKey, JSON.stringify(payload), {
            expirationTtl: CACHE_TTL_SECONDS,
          }),
        )
        .catch(() => {}),
    );
  }

  if (typeof caches !== 'undefined' && caches?.default) {
    tasks.push(
      Promise.resolve()
        .then(() => {
          const cacheKey = new Request(cacheUrl, { method: 'GET' });
          const cacheResponse = new Response(JSON.stringify(payload), {
            status: 200,
            headers: {
              'Content-Type': 'application/json; charset=utf-8',
              'Cache-Control': `public, max-age=${CACHE_TTL_SECONDS}`,
            },
          });
          return caches.default.put(cacheKey, cacheResponse);
        })
        .catch(() => {}),
    );
  }

  await Promise.allSettled(tasks);
}

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      ...CORS_HEADERS,
      'Access-Control-Max-Age': '86400',
    },
  });
}

export async function onRequestPost(context) {
  const env = context?.env || {};

  let body;
  try {
    body = await context.request.json();
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid JSON request body.' }, 400);
  }

  const parsed = validateRequestPayload(body);
  if (parsed.error) {
    return jsonResponse({ ok: false, error: parsed.error }, 400);
  }

  const { translationId, bookId, chapter, verse, verseText, words } = parsed;
  const cacheUrl = buildCacheUrl(translationId, bookId, chapter, verse);
  const kvKey = buildKvKey(translationId, bookId, chapter, verse);

  const cachedAlignments = await readFromCaches(env, cacheUrl, kvKey);
  if (cachedAlignments) {
    return jsonResponse({
      ok: true,
      cached: true,
      alignments: cachedAlignments,
    });
  }

  const apiKey = String(env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return jsonResponse(
      {
        ok: false,
        cached: false,
        alignments: {},
        reason: 'unconfigured',
      },
      200,
    );
  }

  const wordLines = words
    .map((w) => {
      const parts = [`index=${w.index}`, `orig="${w.orig}"`];
      if (w.strongs) parts.push(`strongs=${w.strongs}`);
      if (w.gloss) parts.push(`gloss="${w.gloss}"`);
      return `- ${parts.join(', ')}`;
    })
    .join('\n');

  const prompt = [
    'Align each Hebrew/Greek source word below to the exact Spanish word(s) or short phrase(s) from the Spanish verse text.',
    'Return ONLY a valid JSON object mapping each word index (as a string key, e.g. "0") to an array of exact substrings copied verbatim from the Spanish verse text.',
    'If a source word has no direct Spanish equivalent (such as an untranslated particle), map it to [].',
    'Never invent words that are not in the Spanish verse text.',
    '',
    `Reference: ${bookId} ${chapter}:${verse} (${translationId})`,
    `Spanish verse text: "${verseText}"`,
    'Source words:',
    wordLines,
  ].join('\n');

  let geminiRes;
  try {
    geminiRes = await fetch(GEMINI_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [{ text: prompt }],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
        },
      }),
    });
  } catch {
    return jsonResponse(
      {
        ok: false,
        cached: false,
        alignments: {},
        reason: 'upstream_unreachable',
      },
      502,
    );
  }

  if (!geminiRes.ok) {
    return jsonResponse(
      {
        ok: false,
        cached: false,
        alignments: {},
        reason: `upstream_http_${geminiRes.status}`,
      },
      502,
    );
  }

  let geminiData;
  try {
    geminiData = await geminiRes.json();
  } catch {
    return jsonResponse(
      {
        ok: false,
        cached: false,
        alignments: {},
        reason: 'invalid_upstream_json',
      },
      502,
    );
  }

  const candidateText = geminiData?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  const rawAlignments = parseGeminiJsonText(candidateText);
  if (!rawAlignments || typeof rawAlignments !== 'object' || Array.isArray(rawAlignments)) {
    return jsonResponse(
      {
        ok: false,
        cached: false,
        alignments: {},
        reason: 'invalid_alignment_payload',
      },
      502,
    );
  }

  const alignments = sanitizeAlignments(rawAlignments, verseText, words);

  const cacheWritePromise = writeToCaches(env, cacheUrl, kvKey, alignments);
  if (typeof context?.waitUntil === 'function') {
    context.waitUntil(cacheWritePromise);
  } else {
    await cacheWritePromise;
  }

  return jsonResponse({
    ok: true,
    cached: false,
    alignments,
  });
}
