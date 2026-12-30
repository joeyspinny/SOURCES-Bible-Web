import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks, stripTypeScriptTypes } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve as pathResolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REPO_ROOT = pathResolve(dirname(fileURLToPath(import.meta.url)), '..');

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'react') {
      return {
        shortCircuit: true,
        url: 'data:text/javascript,export function useState(v) { return [v, () => {}]; } export function useEffect() {} export default { useState, useEffect };',
      };
    }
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

// Import usePixelLookup helpers
const {
  findBestMatchingWordIndices,
  findBestMatchingWordIndicesWithScore,
  getSplitSiblingIndices,
} = await import('../src/hooks/usePixelLookup.ts');

test('Issue #12: Isaiah 1:1 1QIsa-a first Yehudah coordinates are correctly positioned on line 2 far left', () => {
  const ch1 = JSON.parse(
    readFileSync(pathResolve(REPO_ROOT, 'public/pixel-map/isaiah/1.json'), 'utf8'),
  );
  const v1Witnesses = ch1.verses['1'];
  assert.ok(Array.isArray(v1Witnesses) && v1Witnesses.length >= 1);

  const dss = v1Witnesses.find((w) => w.manuscriptId === '1qisa-a');
  assert.ok(dss, '1QIsa-a witness must exist for Isaiah 1:1');

  const firstYehudah = dss.words[7];
  assert.equal(firstYehudah.idx, 7);
  assert.equal(firstYehudah.ancient, 'יהודה');
  assert.equal(firstYehudah.gloss, 'Judah');

  // Verify line and coordinates moved away from fake line 1 spot (584, 127) to line 2 (349, 148)
  assert.equal(firstYehudah.line, 2);
  assert.equal(firstYehudah.px.x, 349);
  assert.equal(firstYehudah.px.y, 148);
  assert.equal(firstYehudah.px.w, 53);
  assert.equal(firstYehudah.px.h, 46);
  assert.equal(firstYehudah.pct.x, 40.77);
  assert.equal(firstYehudah.pct.y, 9.25);
  assert.equal(firstYehudah.pct.w, 6.19);
  assert.equal(firstYehudah.pct.h, 2.88);

  const secondYehudah = dss.words[15];
  assert.equal(secondYehudah.idx, 15);
  assert.equal(secondYehudah.ancient, 'יהודה');
  assert.equal(secondYehudah.px.x, 276);
  assert.equal(secondYehudah.px.y, 200);
});

test('Issue #12 & #14: Duplicate words in a verse do not get stuck together or conflated in findBestMatchingWordIndices', () => {
  const ch1 = JSON.parse(
    readFileSync(pathResolve(REPO_ROOT, 'public/pixel-map/isaiah/1.json'), 'utf8'),
  );
  const dss = ch1.verses['1'].find((w) => w.manuscriptId === '1qisa-a');

  // Query for first Yehudah by wordIndex: 7
  const match1 = findBestMatchingWordIndices(dss, {
    strongs: 'H3063',
    orig: 'יְהוּדָ֖ה',
    ancient: 'יהודה',
    gloss: 'Judah',
    wordIndex: 7,
  });
  assert.deepEqual(match1, [7], 'Must resolve strictly to word 7, not [7, 15]');

  // Query for second Yehudah by wordIndex: 15
  const match2 = findBestMatchingWordIndices(dss, {
    strongs: 'H3063',
    orig: 'יְהוּדָֽה',
    ancient: 'יהודה',
    gloss: 'Judah',
    wordIndex: 15,
  });
  assert.deepEqual(match2, [15], 'Must resolve strictly to word 15, not [7, 15]');

  // Even without wordIndex specified, it must return a single word (length 1), NEVER merging both [7, 15]
  const matchNoIdx = findBestMatchingWordIndices(dss, {
    strongs: 'H3063',
    ancient: 'יהודה',
    gloss: 'Judah',
  });
  assert.equal(matchNoIdx.length, 1, 'Must never conflate two distinct verse occurrences into a single multi-box set');
});
