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

const api = await import('../src/utils/wordValidationApi.ts');

const AI_BOX = { x: 10, y: 20, w: 8, h: 2 };
const VALIDATED_BOX = { x: 11, y: 20.5, w: 8.2, h: 2.1 };
const USER_FIX_BOX = { x: 12.5, y: 21, w: 7.5, h: 1.9 };

test('resolveWordBoxValidation resolves all 4 canonical states accurately', () => {
  // 1. Default AI / Gemini labeled
  const aiRes = api.resolveWordBoxValidation(undefined, undefined, AI_BOX);
  assert.equal(aiRes.state, 'ai');
  assert.equal(aiRes.cssClass, 'is-box-ai');
  assert.equal(aiRes.badgeLabel, 'Gemini labeled');
  assert.deepEqual(aiRes.box, AI_BOX);

  // 2. Flagged (user clicked thumbs down)
  const downRes = api.resolveWordBoxValidation(
    { wordKey: 'k', manuscriptId: '1qisa-a', wordIdx: 0, status: 'pending_consensus', flagged: true, noVotes: 1 },
    { verdict: 'down', ts: 1 },
    AI_BOX,
  );
  assert.equal(downRes.state, 'flagged');
  assert.equal(downRes.cssClass, 'is-box-flagged');
  assert.equal(downRes.badgeLabel, 'Flagged');

  // 2b. Flagged from server noVotes even without local vote
  const serverFlagged = api.resolveWordBoxValidation(
    { wordKey: 'k', manuscriptId: '1qisa-a', wordIdx: 0, status: 'pending_consensus', flagged: true, noVotes: 1 },
    undefined,
    AI_BOX,
  );
  assert.equal(serverFlagged.state, 'flagged');
  assert.equal(serverFlagged.cssClass, 'is-box-flagged');

  // 3. Validated by you (thumbs up)
  const yesRes = api.resolveWordBoxValidation(
    { wordKey: 'k', manuscriptId: '1qisa-a', wordIdx: 0, status: 'pending_consensus', flagged: true, noVotes: 1 },
    { verdict: 'yes', ts: 2 },
    AI_BOX,
  );
  assert.equal(yesRes.state, 'user_validated');
  assert.equal(yesRes.cssClass, 'is-box-user-validated');
  assert.equal(yesRes.badgeLabel, 'Validated by you');

  // 3b. Validated by you (Suggest Fix renders user's proposed box)
  const fixRes = api.resolveWordBoxValidation(
    { wordKey: 'k', manuscriptId: '1qisa-a', wordIdx: 0, status: 'pending_consensus' },
    { verdict: 'fix', proposedBoxPct: USER_FIX_BOX, ts: 3 },
    AI_BOX,
  );
  assert.equal(fixRes.state, 'user_validated');
  assert.equal(fixRes.cssClass, 'is-box-user-validated');
  assert.equal(fixRes.badgeLabel, 'Validated by you');
  assert.deepEqual(fixRes.box, USER_FIX_BOX);

  // 4. Confirmed (super_user or community_consensus) takes precedence with validatedBoxPct
  const confirmedRes = api.resolveWordBoxValidation(
    {
      wordKey: 'k',
      manuscriptId: 'codex-sinaiticus',
      wordIdx: 2,
      status: 'validated',
      validatedBy: 'super_user',
      validatedBoxPct: VALIDATED_BOX,
    },
    { verdict: 'yes', ts: 4 },
    AI_BOX,
  );
  assert.equal(confirmedRes.state, 'confirmed');
  assert.equal(confirmedRes.cssClass, 'is-box-confirmed');
  assert.equal(confirmedRes.badgeLabel, 'Confirmed');
  assert.deepEqual(confirmedRes.box, VALIDATED_BOX);
});

test('formatManuscriptWordScript uppercases uncial Greek codices and papyri without diacritics', () => {
  assert.equal(api.formatManuscriptWordScript('ἄνθρωπος', 'codex-sinaiticus', 'Greek'), 'ΑΝΘΡΩΠΟΣ');
  assert.equal(api.formatManuscriptWordScript('ἀρχῇ', 'codex-vaticanus', 'Greek'), 'ΑΡΧΗ');
  assert.equal(api.formatManuscriptWordScript('Τὸν', 'p66', 'Greek'), 'ΤΟΝ');
  assert.equal(api.formatManuscriptWordScript('θεοῦ', 'p46', 'Greek'), 'ΘΕΟΥ');

  // Minuscule and Hebrew/Latin remain untouched
  assert.equal(api.formatManuscriptWordScript('ἄνθρωπος', 'minuscule-33', 'Greek'), 'ἄνθρωπος');
  assert.equal(api.formatManuscriptWordScript('בְּרֵאשִׁית', 'leningrad-codex', 'Hebrew'), 'בְּרֵאשִׁית');
  assert.equal(api.formatManuscriptWordScript('principio', 'codex-amiatinus', 'Latin'), 'principio');
});
