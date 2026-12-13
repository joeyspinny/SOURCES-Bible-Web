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
      const candidateTs = pathResolve(dirname(parentPath), `${specifier}.ts`);
      if (existsSync(candidateTs)) {
        return { shortCircuit: true, url: pathToFileURL(candidateTs).href };
      }
      const candidateJs = pathResolve(dirname(parentPath), `${specifier}.js`);
      if (existsSync(candidateJs)) {
        return { shortCircuit: true, url: pathToFileURL(candidateJs).href };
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

const store = await import('../src/utils/spixStore.ts');
const exporters = await import('../src/utils/spixExporters.js');

test('findSpixDatasetForPassage matches covered passages and excludes uncovered ones', () => {
  assert.equal(store.findSpixDatasetForPassage('jonah', 1, 1)?.id, 'leningrad-jonah');
  assert.equal(store.findSpixDatasetForPassage('jonah', 4, 11)?.id, 'leningrad-jonah');
  assert.equal(store.findSpixDatasetForPassage('1-john', 1, 1)?.id, 'vaticanus-1jn');
  assert.equal(store.findSpixDatasetForPassage('1-john', 5, 21)?.id, 'vaticanus-1jn');
  assert.equal(store.findSpixDatasetForPassage('genesis', 1, 5)?.id, 'leningrad-gen-1');
  assert.equal(store.findSpixDatasetForPassage('genesis', 1, 6), null);
  assert.equal(store.findSpixDatasetForPassage('john', 1, 8)?.id, 'vaticanus-jhn-1');
  assert.equal(store.findSpixDatasetForPassage('john', 1, 9), null);
  assert.equal(store.findSpixDatasetForPassage('romans', 8, 28), null);
});

test('parseSpixVerseRef and computeSpixBBox handle USFM refs and normalized polygons', () => {
  assert.deepEqual(store.parseSpixVerseRef('1JN 3:16'), {
    usfmBook: '1JN',
    chapter: 3,
    verse: 16,
  });
  assert.deepEqual(store.parseSpixVerseRef('JON 2:1'), {
    usfmBook: 'JON',
    chapter: 2,
    verse: 1,
  });
  assert.deepEqual(
    store.computeSpixBBox([
      [0.1, 0.2],
      [0.3, 0.2],
      [0.3, 0.25],
      [0.1, 0.25],
    ]),
    [0.1, 0.2, 0.2, 0.05],
  );
});

test('bundled .spix.json datasets validate cleanly and build PR patches', () => {
  for (const ds of store.SPIX_DATASETS) {
    const filePath = pathResolve(REPO_ROOT, 'public/data/scripture-pixels', ds.jsonFile);
    assert.equal(existsSync(filePath), true, `Missing ${ds.jsonFile}`);
    const doc = JSON.parse(readFileSync(filePath, 'utf8'));
    const errors = exporters.validateSpix(doc);
    assert.deepEqual(errors, [], `Schema errors in ${ds.jsonFile}: ${errors.join('; ')}`);

    const w3c = exporters.exportW3CWebAnnotation(doc);
    assert.equal(w3c.type, 'AnnotationPage');
    assert.ok(Array.isArray(w3c.items) && w3c.items.length > 0);

    const tei = exporters.exportTeiXml(doc);
    assert.ok(tei.includes('<TEI xmlns="http://www.tei-c.org/ns/1.0"'));

    const modified = JSON.parse(JSON.stringify(doc));
    modified.words[0].provenance.status = 'human_verified';
    modified.words[0].provenance.method = 'human_verified';
    const patch = store.buildSpixPrPatch(modified, doc);
    assert.equal(patch.repository, 'https://github.com/joeyspinny/scripture-pixels');
    assert.equal(patch.edits_count >= 0, true);
  }
});
