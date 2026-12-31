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
        url: 'data:text/javascript,export function useState(v) { return [v, () => {}]; } export function useEffect() {} export function useMemo(f) { return f(); } export function useCallback(f) { return f; } export function useRef(v) { return { current: v }; } export default { useState, useEffect, useMemo, useCallback, useRef };',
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
      const candidateTsx = pathResolve(dirname(parentPath), `${specifier}.tsx`);
      if (existsSync(candidate)) {
        return { shortCircuit: true, url: pathToFileURL(candidate).href };
      }
      if (existsSync(candidateTsx)) {
        return { shortCircuit: true, url: pathToFileURL(candidateTsx).href };
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.endsWith('.ts') || url.endsWith('.tsx')) {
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

// Import computeLoupeGeometry from loupeGeometry
const { computeLoupeGeometry } = await import(
  '../src/utils/loupeGeometry.ts'
);

test('Issue #28: computeLoupeGeometry removes 2.5% minimum box width restriction for small single characters', () => {
  // Revelation 1:1 word 6: 'ὁ' (Omicron) in Codex Sinaiticus has width: 1.3%, height: 2.41%
  const singleCharBox = {
    x: 40.0,
    y: 20.0,
    width: 1.3,
    height: 2.41,
  };
  const imgAspect = 1000 / 1051;
  const loupeAspect = 16 / 7.5;

  const result = computeLoupeGeometry(singleCharBox, imgAspect, loupeAspect);

  // Center should be exact center of the character (40.0 + 1.3/2 = 40.65), NOT shifted to 40.0 + 2.5/2 = 41.25
  assert.equal(Math.round(result.cx * 100) / 100, 40.65, 'Center cx must match actual character center');
  assert.equal(Math.round(result.cy * 100) / 100, 21.21, 'Center cy must match actual character center');

  // Reticle width must reflect actual character width scaled, NOT an arbitrary 2.5% clamp
  // At scale ~9.66x, 1.3% * 9.66 = ~12.56%.
  // Previously with safeW = 2.5, it was 2.5 * 9.66 = ~24.15%, covering adjacent characters.
  assert.ok(result.reticleWidthPct < 15, `Reticle width (${result.reticleWidthPct}%) must be < 15% and tightly frame single char`);
  assert.ok(Math.abs(result.reticleWidthPct - singleCharBox.width * result.scale) < 0.05, 'Reticle width must equal box.width * scale');
});

test('Issue #28: computeLoupeGeometry correctly handles real Revelation 1:1 single-character words in Codex Sinaiticus', () => {
  const rev1 = JSON.parse(
    readFileSync(pathResolve(REPO_ROOT, 'public/pixel-map/revelation/1.json'), 'utf8'),
  );
  const sinaiticus = rev1.verses['1'].find((w) => w.manuscriptId === 'codex-sinaiticus');
  assert.ok(sinaiticus, 'Codex Sinaiticus witness must exist for Revelation 1:1');

  // Word 6: ὁ (single letter omicron)
  const word6 = sinaiticus.words[6];
  assert.equal(word6.orig, 'ὁ');
  assert.equal(word6.ancient, 'Ο');
  assert.ok(word6.pct.w < 2.0, 'Omicron width is less than 2.0%');

  const loupeWord6 = computeLoupeGeometry(
    { x: word6.pct.x, y: word6.pct.y, width: word6.pct.w, height: word6.pct.h },
    sinaiticus.imageWidth / sinaiticus.imageHeight,
    16 / 7.5,
  );
  assert.ok(
    loupeWord6.reticleWidthPct < 15,
    `Word 6 reticle width ${loupeWord6.reticleWidthPct}% must cleanly isolate single character`,
  );

  // Word 13: α (single letter alpha)
  const word13 = sinaiticus.words[13];
  assert.equal(word13.orig, 'α');
  assert.equal(word13.ancient, 'Α');
  assert.ok(word13.pct.w < 2.0, 'Alpha width is less than 2.0%');

  const loupeWord13 = computeLoupeGeometry(
    { x: word13.pct.x, y: word13.pct.y, width: word13.pct.w, height: word13.pct.h },
    sinaiticus.imageWidth / sinaiticus.imageHeight,
    16 / 7.5,
  );
  assert.ok(
    loupeWord13.reticleWidthPct < 15,
    `Word 13 reticle width ${loupeWord13.reticleWidthPct}% must cleanly isolate single character`,
  );
});

test('Issue #28: computeLoupeGeometry handles tiny character fragments down to 0.2% safely without zero division', () => {
  const tinyBox = {
    x: 50.0,
    y: 50.0,
    width: 0.2,
    height: 0.6,
  };
  const result = computeLoupeGeometry(tinyBox, 1.0, 16 / 9);
  assert.ok(Number.isFinite(result.scale), 'Scale must be finite');
  assert.ok(Number.isFinite(result.cx), 'cx must be finite');
  assert.ok(Number.isFinite(result.cy), 'cy must be finite');
  assert.ok(Number.isFinite(result.reticleWidthPct), 'reticleWidthPct must be finite');
  assert.ok(Number.isFinite(result.reticleHeightPct), 'reticleHeightPct must be finite');
  assert.ok(result.scale <= 11.5, 'Scale must not exceed max zoom');
  assert.ok(result.reticleWidthPct < 5, 'Tiny fragment must have tight reticle width');
});

test('Issue #28: computeLoupeGeometry gracefully handles degenerate or zero-width boxes without crashing', () => {
  const zeroBox = {
    x: 10.0,
    y: 10.0,
    width: 0,
    height: 0,
  };
  const result = computeLoupeGeometry(zeroBox, 1.0, 16 / 9);
  assert.ok(Number.isFinite(result.scale), 'Scale must be finite on zero box');
  assert.ok(Number.isFinite(result.reticleWidthPct), 'reticleWidthPct must be finite on zero box');
  assert.ok(result.scale >= 1.8 && result.scale <= 11.5);
});
