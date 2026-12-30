import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks, stripTypeScriptTypes } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve as pathResolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REPO_ROOT = pathResolve(dirname(fileURLToPath(import.meta.url)), '..');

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

const pixelLookup = await import('../src/hooks/usePixelLookup.ts');
const hebrewMorph = await import('../src/utils/hebrewMorphology.ts');

test('Issue #12: Isaiah 1:1 repeated Yehudah (H3063) stays separated into two independent occurrences', () => {
  const isa1 = JSON.parse(readFileSync(pathResolve(REPO_ROOT, 'public/pixel-map/isaiah/1.json'), 'utf8'));
  const qisa = isa1.verses['1'].find((w) => w.manuscriptId === '1qisa-a');
  const leningrad = isa1.verses['1'].find((w) => w.manuscriptId === 'leningrad-codex');
  assert.ok(qisa, '1QIsa-a Isaiah 1:1 witness should exist');
  assert.ok(leningrad, 'Leningrad Codex Isaiah 1:1 witness should exist');

  for (const witness of [qisa, leningrad]) {
    const occs = pixelLookup.findMatchingWordOccurrences(witness, {
      strongs: 'H3063',
      orig: 'יְהוּדָ֖ה',
      ancient: 'יהודה',
      gloss: 'Judah',
    });
    assert.equal(occs.length, 2, `${witness.manuscriptId} should find 2 distinct Yehudah occurrences`);
    assert.deepEqual(occs[0].indices, [7]);
    assert.deepEqual(occs[1].indices, [15]);

    // Default (no occurrenceIndex) must return ONLY ONE occurrence, never [7, 15] glued together
    const defaultMatch = pixelLookup.findBestMatchingWordIndices(witness, {
      strongs: 'H3063',
      orig: 'יְהוּדָ֖ה',
      ancient: 'יהודה',
      gloss: 'Judah',
    });
    assert.deepEqual(defaultMatch, [7]);

    // Explicit occurrenceIndex selects each Yehudah independently
    const firstMatch = pixelLookup.findBestMatchingWordIndices(witness, {
      strongs: 'H3063',
      gloss: 'Judah',
      occurrenceIndex: 0,
    });
    const secondMatch = pixelLookup.findBestMatchingWordIndices(witness, {
      strongs: 'H3063',
      gloss: 'Judah',
      occurrenceIndex: 1,
    });
    assert.deepEqual(firstMatch, [7]);
    assert.deepEqual(secondMatch, [15]);

    // English query disambiguation
    assert.deepEqual(
      pixelLookup.findBestMatchingWordIndices(witness, { englishWord: 'judah', occurrenceIndex: 0 }),
      [7],
    );
    assert.deepEqual(
      pixelLookup.findBestMatchingWordIndices(witness, { englishWord: 'judah', occurrenceIndex: 1 }),
      [15],
    );

    // Occurrence ordinal helper
    assert.equal(pixelLookup.getWordOccurrenceIndex(witness, 7), 0);
    assert.equal(pixelLookup.getWordOccurrenceIndex(witness, 15), 1);
  }
});

test('Issue #12 regression: genuine multi-line split word in Matthew 17:2 Sinaiticus stays bundled as 1 occurrence', () => {
  const mat17 = JSON.parse(readFileSync(pathResolve(REPO_ROOT, 'public/pixel-map/matthew/17.json'), 'utf8'));
  const sinaiticus = mat17.verses['2'].find((w) => w.manuscriptId === 'codex-sinaiticus');
  assert.ok(sinaiticus);

  const occs = pixelLookup.findMatchingWordOccurrences(sinaiticus, {
    orig: 'μετεμορφώθη',
    ancient: 'ΜΕΤΕΜΟΡΦΩΘΗ',
  });
  assert.equal(occs.length, 1);
  assert.deepEqual(occs[0].indices, [1, 2]);
});

test('Issues #16/#17: Jeremiah 1:1 hakohanim transliterates surface form and breaks down prefix + root + plural suffix', () => {
  const h3 = JSON.parse(readFileSync(pathResolve(REPO_ROOT, 'public/lexicon/H3.json'), 'utf8'));
  const kohenLex = h3['H3548'];
  assert.ok(kohenLex, 'H3548 lexicon entry should exist');

  const res = hebrewMorph.analyzeHebrewWord({
    orig: 'הַכֹּֽהֲנִים֙',
    ancient: 'הכהנים',
    surfaceTranslit: 'hakohanim',
    gloss: 'the priests',
    lexiconEntry: kohenLex,
  });

  assert.ok(res);
  assert.equal(res.isInflectedFromLemma, true);
  assert.equal(res.surfaceTranslit, 'hakohanim');
  assert.match(res.surfacePronunciation, /^ha-ko-ha-NIM$/i);
  assert.equal(res.segments.length, 3);
  assert.equal(res.segments[0].role, 'prefix');
  assert.equal(res.segments[0].translit, 'ha-');
  assert.match(res.segments[0].label, /Definite article/i);
  assert.equal(res.segments[1].role, 'root');
  assert.equal(res.segments[1].hebrew, 'כֹּהֵן');
  assert.equal(res.segments[1].translit, 'kohen');
  assert.equal(res.segments[2].role, 'suffix');
  assert.equal(res.segments[2].translit, '-im');
  assert.match(res.segments[2].label, /Masculine plural/i);
  assert.ok(res.grammarTags.includes('Definite'));
  assert.ok(res.grammarTags.includes('Masc. Plural'));
  assert.match(res.derivation || '', /H3547/);
});

test('Issues #16/#17: Hebrew morphology accurately parses prepositions, constructs, possessives, and verb tenses', () => {
  // 1. Preposition + noun: בְּרֵאשִׁ֖ית (Genesis 1:1)
  const bereshit = hebrewMorph.analyzeHebrewWord({
    orig: 'בְּרֵאשִׁ֖ית',
    surfaceTranslit: 'bereshit',
    gloss: 'in beginning',
    lexiconEntry: {
      strongs: 'H7225',
      language: 'Hebrew',
      lemma: 'רֵאשִׁית',
      translit: 're.shit',
      partOfSpeech: 'Noun (Feminine)',
      shortDef: 'first, beginning',
      fullDef: '',
    },
  });
  assert.ok(bereshit);
  assert.equal(bereshit.segments[0].role, 'prefix');
  assert.equal(bereshit.segments[0].translit, 'be-');
  assert.equal(bereshit.segments[1].role, 'root');

  // 2. Masculine plural construct: דִּבְרֵ֥י (Jeremiah 1:1)
  const divrei = hebrewMorph.analyzeHebrewWord({
    orig: 'דִּבְרֵ֥י',
    surfaceTranslit: 'divrei',
    gloss: '[the] words of',
    lexiconEntry: {
      strongs: 'H1697',
      language: 'Hebrew',
      lemma: 'דָּבָר',
      translit: 'da.var',
      partOfSpeech: 'Noun (Masculine)',
      shortDef: 'word',
      fullDef: '',
    },
  });
  assert.ok(divrei);
  assert.ok(divrei.segments.some((s) => s.role === 'suffix' && s.translit === '-ei'));
  assert.ok(divrei.grammarTags.includes('Construct ("of")'));

  // 3. Proper noun with preposition: בַּעֲנָת֔וֹת (Jeremiah 1:1) must NOT add "Definite"
  const baanatot = hebrewMorph.analyzeHebrewWord({
    orig: 'בַּעֲנָת֔וֹת',
    surfaceTranslit: "ba'anatot",
    gloss: '[were] at Anathoth',
    lexiconEntry: {
      strongs: 'H6068',
      language: 'Hebrew',
      lemma: 'עֲנָתוֹת',
      translit: 'a.na.tot',
      partOfSpeech: 'Proper Noun',
      shortDef: 'Anathoth',
      fullDef: '',
    },
  });
  assert.ok(baanatot);
  assert.equal(baanatot.segments[0].role, 'prefix');
  assert.ok(!baanatot.grammarTags.includes('Definite'));

  // 4. Imperfect 1st sg verb: אֶחְסָֽר (Psalm 23:1)
  const echsar = hebrewMorph.analyzeHebrewWord({
    orig: 'אֶחְסָֽר',
    surfaceTranslit: "'echsar",
    gloss: 'I lack',
    lexiconEntry: {
      strongs: 'H2637',
      language: 'Hebrew',
      lemma: 'חָסֵר',
      translit: 'cha.ser',
      partOfSpeech: 'Verb',
      shortDef: 'to lack',
      fullDef: '',
    },
  });
  assert.ok(echsar);
  assert.equal(echsar.segments[0].role, 'prefix');
  assert.ok(echsar.grammarTags.includes('Imperfect (Future / Incomplete)'));
  assert.ok(echsar.grammarTags.includes('1st sg ("I")'));

  // 5. Wayyiqtol narrative past: וַֽיְהִי֙ (Jonah 1:1)
  const vayhi = hebrewMorph.analyzeHebrewWord({
    orig: 'וַֽיְהִי֙',
    surfaceTranslit: 'vayhi',
    gloss: 'and it came',
    lexiconEntry: {
      strongs: 'H1961',
      language: 'Hebrew',
      lemma: 'הָיָה',
      translit: 'ha.yah',
      partOfSpeech: 'Verb',
      shortDef: 'to be',
      fullDef: '',
    },
  });
  assert.ok(vayhi);
  assert.ok(vayhi.grammarTags.includes('Wayyiqtol (Narrative Past)'));

  // 6. Active participle + 1st sg possessive suffix: רֹ֝עִ֗י (Psalm 23:1)
  const roi = hebrewMorph.analyzeHebrewWord({
    orig: 'רֹ֝עִ֗י',
    surfaceTranslit: "ro'i",
    gloss: '[is] shepherd my',
    lexiconEntry: {
      strongs: 'H7462',
      language: 'Hebrew',
      lemma: 'רָעָה',
      translit: 'ra.ah',
      partOfSpeech: 'Verb',
      shortDef: 'to pasture, tend, shepherd',
      fullDef: '',
    },
  });
  assert.ok(roi);
  assert.ok(roi.grammarTags.includes('Active Participle'));
  assert.ok(roi.segments.some((s) => s.role === 'suffix' && s.translit === '-i'));

  // 7. Infinitive construct: לֵאמֹֽר (Jonah 1:1)
  const lemor = hebrewMorph.analyzeHebrewWord({
    orig: 'לֵאמֹֽר',
    surfaceTranslit: 'lemor',
    gloss: '(to) saying',
    lexiconEntry: {
      strongs: 'H0559',
      language: 'Hebrew',
      lemma: 'אָמַר',
      translit: 'a.mar',
      partOfSpeech: 'Verb',
      shortDef: 'to say',
      fullDef: '',
    },
  });
  assert.ok(lemor);
  assert.ok(lemor.grammarTags.includes('Infinitive Construct'));

  // 8. Graceful fallback when lexiconEntry is unavailable/loading (e.g. הַכֹּֽהֲנִים֙)
  const priestsOffline = hebrewMorph.analyzeHebrewWord({
    orig: 'הַכֹּֽהֲנִים֙',
    surfaceTranslit: 'hakohanim',
    gloss: 'the priests',
    lexiconEntry: null,
  });
  assert.ok(priestsOffline);
  assert.equal(priestsOffline.surfaceTranslit, 'hakohanim');
  assert.equal(priestsOffline.segments.length, 3);
  assert.equal(priestsOffline.segments[0].translit, 'ha-');
  assert.equal(priestsOffline.segments[2].translit, '-im');
  assert.ok(priestsOffline.grammarTags.includes('Definite'));
  assert.ok(priestsOffline.grammarTags.includes('Masc. Plural'));
});
