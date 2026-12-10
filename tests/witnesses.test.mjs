import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks, stripTypeScriptTypes } from 'node:module';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve as pathResolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REPO_ROOT = pathResolve(dirname(fileURLToPath(import.meta.url)), '..');

// Zero-dependency TypeScript loader using Node 22 built-in registerHooks + stripTypeScriptTypes.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      !/\.(ts|tsx|js|mjs|json)$/i.test(specifier)
    ) {
      const parentPath = context.parentURL
        ? fileURLToPath(context.parentURL)
        : pathResolve(REPO_ROOT, 'index.js');
      const candidate = pathResolve(dirname(parentPath), `${specifier}.ts`);
      if (existsSync(candidate)) {
        return { shortCircuit: true, url: pathToFileURL(candidate).href };
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.endsWith('.ts')) {
      let source = readFileSync(fileURLToPath(url), 'utf8');
      source = stripTypeScriptTypes(source, { mode: 'strip' });
      if (source.includes('import.meta.env')) {
        source = source.replace(/\bimport\.meta\.env\b/g, '({ BASE_URL: "/" })');
      }
      return { shortCircuit: true, format: 'module', source };
    }
    return nextLoad(url, context);
  },
});

const witnessesApi = await import('../src/utils/witnessesApi.ts');
const curatedWitnesses = await import('../src/data/curatedWitnesses.ts');
const witnessCounts = await import('../src/data/witnessCounts.ts');
const commentaryRefs = await import('../src/utils/commentaryRefs.ts');
const livingEchoesLinks = await import('../src/data/livingEchoesLinks.ts');

test('parseHelloAoCommentaryChapter + pickVerseCommentary: sparse vs pericope and [[...]] stripping', () => {
  // Sparse commentary (Geneva): v. 1, v. 4, v. 9 -> v. 7 must NOT match v. 4
  const genevaData = {
    chapter: {
      number: 4,
      content: [
        { type: 'verse', number: 1, content: ['First verse note.'] },
        { type: 'verse', number: 4, content: ['And Penuel (see Jos 19:2-5) note on v. 4.'] },
        { type: 'verse', number: 9, content: ['Jabez note on v. 9.'] },
      ],
    },
  };
  const genevaParsed = witnessesApi.parseHelloAoCommentaryChapter(genevaData, {
    pericopeGrouped: false,
  });
  assert.equal(witnessesApi.pickVerseCommentary(genevaParsed, 4)?.verseRangeLabel, 'v. 4');
  assert.equal(witnessesApi.pickVerseCommentary(genevaParsed, 4)?.isExactVerse, true);
  assert.equal(witnessesApi.pickVerseCommentary(genevaParsed, 7), null);
  assert.equal(witnessesApi.pickVerseCommentary(genevaParsed, 9)?.verseRangeLabel, 'v. 9');

  // Explicit header range even on sparse commentary (e.g., Psalm 22:12-16)
  const explicitRangeData = {
    chapter: {
      number: 22,
      content: [{ type: 'verse', number: 12, content: ['Psalm 22:12-16 Commentary text.'] }],
    },
  };
  const explicitParsed = witnessesApi.parseHelloAoCommentaryChapter(explicitRangeData, {
    pericopeGrouped: false,
  });
  const v14 = witnessesApi.pickVerseCommentary(explicitParsed, 14);
  assert.equal(v14?.verseRangeLabel, 'vv. 12–16');
  assert.equal(v14?.isExactVerse, false);
  assert.equal(witnessesApi.pickVerseCommentary(explicitParsed, 17), null);

  // Pericope-grouped commentary (Matthew Henry): v. 1, v. 11, v. 22 -> v. 7 matches vv. 1-10, v. 28 is null
  const mhData = {
    chapter: {
      number: 22,
      content: [
        { type: 'verse', number: 1, content: ['[[Electronic meta note]]\nOpening pericope vv. 1-10.'] },
        { type: 'verse', number: 11, content: ['Middle [[inline bracket note]] pericope vv. 11-21.'] },
        { type: 'verse', number: 22, content: ['Closing note on v. 22.'] },
      ],
    },
  };
  const mhParsed = witnessesApi.parseHelloAoCommentaryChapter(mhData, {
    pericopeGrouped: true,
  });
  const v7 = witnessesApi.pickVerseCommentary(mhParsed, 7);
  assert.equal(v7?.verseRangeLabel, 'vv. 1–10');
  assert.equal(v7?.isExactVerse, false);
  assert.equal(v7?.text, 'Opening pericope vv. 1-10.');
  assert.ok(!v7?.text.includes('[['));

  const v15 = witnessesApi.pickVerseCommentary(mhParsed, 15);
  assert.equal(v15?.text, 'Middle pericope vv. 11-21.');
  assert.ok(!v15?.text.includes('[['));

  // Out-of-range v. 28 returns null
  assert.equal(witnessesApi.pickVerseCommentary(mhParsed, 28), null);
});

test('fetchLiveCommentariesForVerse: static coverage prevents 404s and transient errors do not poison cache', async () => {
  const originalFetch = globalThis.fetch;
  const manifestJson = readFileSync(
    pathResolve(REPO_ROOT, 'public/commentary-coverage.json'),
    'utf8',
  );
  const requestedUrls = [];
  let failBarnesOnce = true;

  globalThis.fetch = async (url) => {
    const u = String(url);
    requestedUrls.push(u);

    if (u.endsWith('commentary-coverage.json')) {
      return new Response(manifestJson, {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }

    if (u.includes('/barnes/ROM/5.json') && failBarnesOnce) {
      failBarnesOnce = false;
      return new Response('Too Many Requests', { status: 429 });
    }

    if (u.includes('/barnes/ROM/5.json')) {
      return new Response(
        JSON.stringify({
          chapter: {
            number: 5,
            content: [{ type: 'verse', number: 1, content: ['Barnes on Rom 5:1.'] }],
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }

    // Other ROM/5.json calls return empty valid chapter JSON for isolation
    return new Response(
      JSON.stringify({ chapter: { number: 5, content: [] } }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  };

  try {
    // 1. Check Obadiah 1:9 — luther/OBA/1.json MUST NOT be requested because manifest excludes OBA
    const obaResult = await witnessesApi.fetchLiveCommentariesForVerse('obadiah', 1, 9);
    assert.equal(obaResult.failedCount, 0);
    assert.ok(
      !requestedUrls.some((u) => u.includes('/luther/OBA/')),
      'luther/OBA/1.json should be excluded by static manifest',
    );
    assert.ok(
      !requestedUrls.some((u) => u.endsWith('/books.json')),
      'books.json should not be fetched when commentary-coverage.json is present',
    );

    // 2. Check transient 429 on Barnes ROM 5:1 -> failedCount >= 1, NOT poisoned in cache
    const firstRom = await witnessesApi.fetchLiveCommentariesForVerse('romans', 5, 1);
    assert.equal(firstRom.failedCount, 1);
    assert.equal(
      firstRom.entries.some((e) => e.source.id === 'barnes'),
      false,
    );

    // 3. Retry with forceRetry: true -> Barnes succeeds now!
    const retryRom = await witnessesApi.fetchLiveCommentariesForVerse('romans', 5, 1, {
      forceRetry: true,
    });
    assert.equal(retryRom.failedCount, 0);
    assert.equal(
      retryRom.entries.some((e) => e.source.id === 'barnes'),
      true,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('getCuratedWitnessesForVerse: exact/range matches only, no fallbacks, zero PD in citations', () => {
  // Exact curated verse
  const isa5311 = curatedWitnesses.getCuratedWitnessesForVerse('isaiah', 53, 11);
  assert.ok(isa5311);
  assert.equal(isa5311.verseKey, 'isaiah:53:11');

  // Range curated verse (isaiah 53:4-6 -> isaiah:53:5, john 8:1-11 -> john:7:53)
  assert.equal(
    curatedWitnesses.getCuratedWitnessesForVerse('isaiah', 53, 4)?.verseKey,
    'isaiah:53:5',
  );
  assert.equal(
    curatedWitnesses.getCuratedWitnessesForVerse('john', 8, 5)?.verseKey,
    'john:7:53',
  );

  // Uncurated verses must return null (no chapter or book fallback!)
  assert.equal(curatedWitnesses.getCuratedWitnessesForVerse('isaiah', 53, 3), null);
  assert.equal(curatedWitnesses.getCuratedWitnessesForVerse('genesis', 36, 15), null);
  assert.equal(curatedWitnesses.getCuratedWitnessesForVerse('1-chronicles', 4, 7), null);

  // Zero "PD" shorthand in any citation string
  for (const [key, set] of Object.entries(curatedWitnesses.CURATED_PASSAGE_WITNESSES)) {
    for (const w of set.witnesses) {
      assert.equal(
        /\bPD\b/.test(w.citation),
        false,
        `Found "PD" in citation for ${key}/${w.id}: ${w.citation}`,
      );
    }
  }
});

test('witnessCounts.ts: <2KB standalone module and 100% parity with curatedWitnesses.ts', () => {
  const countsPath = pathResolve(REPO_ROOT, 'src/data/witnessCounts.ts');
  const fileSize = statSync(countsPath).size;
  assert.ok(fileSize < 2048, `Expected witnessCounts.ts < 2048 bytes, got ${fileSize}`);
  const countsSrc = readFileSync(countsPath, 'utf8');
  assert.equal(
    /^\s*import\b/m.test(countsSrc),
    false,
    'witnessCounts.ts must contain zero import statements',
  );

  // Check every exact curated entry
  for (const [key, set] of Object.entries(curatedWitnesses.CURATED_PASSAGE_WITNESSES)) {
    const [bookId, chStr, vStr] = key.split(':');
    const ch = Number(chStr);
    const v = Number(vStr);
    assert.equal(
      witnessCounts.getCuratedWitnessCountForVerse(bookId, ch, v),
      set.witnesses.length,
      `Count mismatch on ${key}`,
    );
    assert.equal(
      witnessCounts.getCuratedWitnessCountForVerse(bookId, ch, v),
      curatedWitnesses.getCuratedWitnessCountForVerse(bookId, ch, v),
    );
  }

  // Check every range entry + immediate boundary neighbors
  for (const r of curatedWitnesses.VERSE_RANGE_WITNESS_TARGETS) {
    for (const v of [r.startVerse, Math.floor((r.startVerse + r.endVerse) / 2), r.endVerse]) {
      assert.equal(
        witnessCounts.getCuratedWitnessCountForVerse(r.bookId, r.chapter, v),
        curatedWitnesses.getCuratedWitnessCountForVerse(r.bookId, r.chapter, v),
        `Range count mismatch on ${r.bookId}:${r.chapter}:${v}`,
      );
    }
    assert.equal(
      witnessCounts.getCuratedWitnessCountForVerse(r.bookId, r.chapter, r.startVerse - 1),
      curatedWitnesses.getCuratedWitnessCountForVerse(r.bookId, r.chapter, r.startVerse - 1),
    );
    assert.equal(
      witnessCounts.getCuratedWitnessCountForVerse(r.bookId, r.chapter, r.endVerse + 1),
      curatedWitnesses.getCuratedWitnessCountForVerse(r.bookId, r.chapter, r.endVerse + 1),
    );
  }

  // Check getCuratedWitnessVersesForBookChapter parity across every book/chapter
  for (const [bookId, meta] of Object.entries(livingEchoesLinks.BOOK_LINK_META)) {
    for (let ch = 1; ch <= meta.chapters; ch++) {
      assert.deepEqual(
        witnessCounts.getCuratedWitnessVersesForBookChapter(bookId, ch),
        curatedWitnesses.getCuratedWitnessVersesForBookChapter(bookId, ch),
        `Chapter verses mismatch on ${bookId}:${ch}`,
      );
    }
  }
});

test('tokenizeCommentaryRefs + formatScriptureRefDisplay: rejects lowercase 2-letter English words & formats SWORD codes', () => {
  // Lowercase 2-letter English words must NEVER match
  for (const phrase of [
    'he 3:4 waited there',
    'what is 1:2 of the sum',
    'at am 10:30 in the morning',
    'see ps 23:1 without period or cap',
  ]) {
    const segs = commentaryRefs.tokenizeCommentaryRefs(phrase);
    assert.equal(
      segs.some((s) => s.type === 'ref'),
      false,
      `Expected no ref match in "${phrase}"`,
    );
  }

  // Capitalized or period-suffixed 2-letter aliases DO match
  const validTwoLetter = commentaryRefs.tokenizeCommentaryRefs('See Is 1:2, he. 3:4, and Ps 23:1.');
  const twoLetterRefs = validTwoLetter.filter((s) => s.type === 'ref');
  assert.equal(twoLetterRefs.length, 3);
  assert.equal(twoLetterRefs[0].ref.bookId, 'isaiah');
  assert.equal(twoLetterRefs[1].ref.bookId, 'hebrews');
  assert.equal(twoLetterRefs[2].ref.bookId, 'psalms');

  // Rom 5:19 & SWORD codes like Ch1 4:8, Co1 1:3, Sa1 2:1
  const swordText = 'Compare Rom 5:19 with Ch1 4:8, Co1 1:3, and Sa1 2:1.';
  const swordRefs = commentaryRefs
    .tokenizeCommentaryRefs(swordText)
    .filter((s) => s.type === 'ref');
  assert.equal(swordRefs.length, 4);
  assert.equal(
    commentaryRefs.formatScriptureRefDisplay(swordRefs[0].text, swordRefs[0].ref),
    'Rom 5:19',
  );
  assert.equal(
    commentaryRefs.formatScriptureRefDisplay(swordRefs[1].text, swordRefs[1].ref),
    '1 Chr 4:8',
  );
  assert.equal(
    commentaryRefs.formatScriptureRefDisplay(swordRefs[2].text, swordRefs[2].ref),
    '1 Cor 1:3',
  );
  assert.equal(
    commentaryRefs.formatScriptureRefDisplay(swordRefs[3].text, swordRefs[3].ref),
    '1 Sam 2:1',
  );
});

test('livingEchoesLinks + preacherArchiveLinks: every link tagged with specificity', () => {
  const samplePassages = [
    ['genesis', 1],
    ['psalms', 23],
    ['isaiah', 53],
    ['1-chronicles', 4],
    ['matthew', 5],
    ['romans', 8],
    ['revelation', 21],
  ];
  for (const [bookId, ch] of samplePassages) {
    const links = livingEchoesLinks.getLivingEchoesForPassage(bookId, ch, [
      {
        id: 'curated-sample',
        speakerOrMinistry: 'Test',
        ministryLabel: 'Test',
        title: 'Test',
        year: '2020',
        format: 'Essay',
        url: 'https://example.com/curated',
      },
    ]);
    assert.ok(links.length > 0);
    for (const link of links) {
      assert.ok(
        link.specificity === 'verse' ||
          link.specificity === 'chapter' ||
          link.specificity === 'book',
        `Missing or invalid specificity on ${link.id}: ${link.specificity}`,
      );
    }
  }
});
