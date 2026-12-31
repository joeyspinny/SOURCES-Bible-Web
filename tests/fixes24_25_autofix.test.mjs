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

const storageMap = new Map();
globalThis.window = {
  location: { href: 'https://sources-bible.pages.dev/', origin: 'https://sources-bible.pages.dev', hostname: 'sources-bible.pages.dev' },
  history: { state: null, replaceState() {} },
  localStorage: {
    getItem(k) {
      return storageMap.has(k) ? storageMap.get(k) : null;
    },
    setItem(k, v) {
      storageMap.set(k, String(v));
    },
    removeItem(k) {
      storageMap.delete(k);
    },
  },
};

const authApi = await import('../src/utils/authEngagementApi.ts');
const wordValidationApi = await import('../src/utils/wordValidationApi.ts');
const campaignApi = await import('../src/utils/campaignApi.ts');
const pixelLookup = await import('../src/hooks/usePixelLookup.ts');
const autoFix = await import('../scripts/auto-fix-feedback.mjs');

test('Issue #25: monotonic merge prevents stale server refresh from regressing completed Next Steps', () => {
  storageMap.clear();
  let profile = authApi.getAuthEngagementSnapshot().engagement;

  profile = authApi.applyOptimisticEngagementEvent(profile, 'validate_word');
  profile = authApi.applyOptimisticEngagementEvent(profile, 'propose_mapping_fix');
  profile = authApi.applyOptimisticEngagementEvent(profile, 'submit_feedback');

  assert.equal(profile.milestones.find((m) => m.key === 'validate_word')?.completed, true);
  assert.equal(profile.milestones.find((m) => m.key === 'propose_mapping_fix')?.completed, true);
  assert.equal(profile.milestones.find((m) => m.key === 'submit_feedback')?.completed, true);
  assert.equal(profile.xp, 65);

  // Simulate stale /api/auth/me payload returning completed: false for those milestones
  const staleServer = {
    ...authApi.getAuthEngagementSnapshot().engagement,
    userId: 'user_42',
    xp: 15,
    counts: {
      explorations: 1,
      validations: 0,
      proposedFixes: 0,
      acceptedFixes: 0,
      feedbackSubmitted: 0,
      feedbackActedOn: 0,
    },
    milestones: profile.milestones.map((m) => ({
      ...m,
      completed: m.key === 'explore_3d_bible',
      count: m.key === 'explore_3d_bible' ? 1 : 0,
    })),
  };

  const merged = authApi.mergeEngagementProfilesMonotonic(profile, staleServer);
  assert.equal(merged.milestones.find((m) => m.key === 'explore_3d_bible')?.completed, true);
  assert.equal(merged.milestones.find((m) => m.key === 'validate_word')?.completed, true);
  assert.equal(merged.milestones.find((m) => m.key === 'propose_mapping_fix')?.completed, true);
  assert.equal(merged.milestones.find((m) => m.key === 'submit_feedback')?.completed, true);
  assert.equal(merged.xp, 65);
  assert.equal(merged.counts.validations, 1);
  assert.equal(merged.counts.proposedFixes, 1);
  assert.equal(merged.counts.feedbackSubmitted, 1);

  // approve_clean_verse also marks validate_word milestone completed
  const cleanApproved = authApi.applyOptimisticEngagementEvent(
    authApi.getAuthEngagementSnapshot().engagement,
    'approve_clean_verse',
  );
  assert.equal(cleanApproved.milestones.find((m) => m.key === 'validate_word')?.completed, true);
});

test('Issue #25: wordValidationApi and campaignApi send Authorization Bearer token when signed in', async () => {
  storageMap.clear();
  storageMap.set(wordValidationApi.AUTH_TOKEN_STORAGE_KEY, 'tok_signed_in_123');

  const seenAuthHeaders = [];
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (_url, init) => {
    seenAuthHeaders.push(init?.headers?.Authorization ?? null);
    return {
      ok: true,
      status: 200,
      async text() {
        return JSON.stringify({ ok: true, wordKey: 'k', status: 'proposed', yesVotes: 1, noVotes: 0, damagedVotes: 0, flagged: false, proposals: [], confirmedByNames: [], needsSecondWitness: true, userVerdict: 'fix', xpEarned: 30, promoted: false, campaignSlug: null, contributor: null });
      },
      async json() {
        return { ok: true, wordKey: 'k', status: 'proposed' };
      },
    };
  };

  try {
    await wordValidationApi.submitWordValidationVote({
      wordKey: 'codex-sinaiticus:matthew:17:2:1',
      verdict: 'yes',
      voterUid: 'ss_test',
      wordMeta: {
        wordKey: 'codex-sinaiticus:matthew:17:2:1',
        manuscriptId: 'codex-sinaiticus',
        manuscriptName: 'Codex Sinaiticus',
        siglum: 'א',
        dateDisplay: 'c. 350 CE',
        language: 'Greek',
        folio: '209r',
        imagePath: '/images/sinaiticus/folio_209r.jpg',
        imageWidth: 1000,
        imageHeight: 1074,
        bookId: 'matthew',
        bookName: 'Matthew',
        chapter: 17,
        verse: 2,
        wordIdx: 1,
        origWord: 'μετεμορφώθη',
        ancientWord: 'ΜΕΤΕΜΟΡΦΩΘΗ',
        translit: 'metemorphothe',
        gloss: 'He was transfigured',
        fullVerseEn: 'And He was transfigured before them.',
        englishPhrase: 'was transfigured',
        precisionSource: 'kraken-ctc-verified',
        aiBoxPct: { x: 47.6, y: 65.27, w: 8.5, h: 2.33 },
      },
    });

    await campaignApi.submitCampaignVote({
      wordKey: 'codex-sinaiticus:matthew:17:2:1',
      verdict: 'fix',
      proposedBoxPct: { x: 47.8, y: 65.3, w: 8.5, h: 2.33 },
      voterUid: 'ss_test',
    });

    assert.deepEqual(seenAuthHeaders, ['Bearer tok_signed_in_123', 'Bearer tok_signed_in_123']);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('Issue #24: Matthew 17:2 Sinaiticus ΜΕΤΕΜΟΡΦΩΘΗ resolves split siblings and loupe CSS has no 9999px spread shadow', () => {
  const ch17 = JSON.parse(readFileSync(pathResolve(REPO_ROOT, 'public/pixel-map/matthew/17.json'), 'utf8'));
  const sinaiticus = ch17.verses['2'].find((w) => w.manuscriptId === 'codex-sinaiticus');
  assert.ok(sinaiticus);

  const siblingsFromPart1 = pixelLookup.getSplitSiblingIndices(sinaiticus, 1);
  const siblingsFromPart2 = pixelLookup.getSplitSiblingIndices(sinaiticus, 2);
  assert.deepEqual(siblingsFromPart1, [1, 2]);
  assert.deepEqual(siblingsFromPart2, [1, 2]);

  const css = readFileSync(pathResolve(REPO_ROOT, 'src/styles/verseScrollFlow.css'), 'utf8');
  assert.ok(!css.includes('9999px'), 'vsf-loupe-reticle must not use 9999px box-shadow spread');
  assert.match(css, /\.vsf-zoom-connector-svg\s*\{[^}]*pointer-events:\s*none/s);
  assert.match(css, /\.vsf-multiline-split-badge\s*\{/);
});

test('Task 3: auto-fix-feedback.mjs parses payload, matches real src/ files, and runs AGY-quota-first mode cleanly', async () => {
  const payload = autoFix.parseFeedbackPayload({
    PAYLOAD_JSON: JSON.stringify({
      feedbackId: 'fb_test_24',
      title: 'Dotted-line multi-line word boxes in VerseScrollFlowInspector loupe',
      summary: 'Multi-line split words in Matthew 17:2 need movable segments and clean loupe',
      text: 'The loupe has a black rectangle and dotted line segments cannot be dragged',
      actionPlan: 'Inspect VerseScrollFlowInspector and verseScrollFlow.css',
      suggestedFiles: ['src/nonexistent/GhostFile.tsx', 'src/styles/verseScrollFlow.css'],
      issueNumber: 24,
      issueUrl: 'https://github.com/joeyspinny/SOURCES-Bible-Web/issues/24',
    }),
  });

  const realFiles = autoFix.discoverRealSourceFiles(REPO_ROOT);
  const matched = autoFix.matchRelevantFiles(payload, realFiles, REPO_ROOT);
  assert.ok(matched.missingSuggested.includes('src/nonexistent/GhostFile.tsx'));
  assert.ok(matched.matchedFiles.includes('src/styles/verseScrollFlow.css'));
  assert.ok(matched.matchedFiles.includes('src/components/VerseScrollFlowInspector.tsx'));

  const ghCalls = [];
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    ghCalls.push({ url, method: init?.method, body: init?.body ? JSON.parse(init.body) : null });
    return {
      ok: true,
      status: 200,
      async text() {
        return JSON.stringify({ ok: true });
      },
    };
  };

  try {
    const res = await autoFix.runAutoFix(
      {
        PAYLOAD_JSON: JSON.stringify({
          feedbackId: 'fb_test_24',
          title: 'Loupe reticle black box',
          summary: 'Fix loupe reticle in VerseScrollFlowInspector',
          suggestedFiles: ['src/does/not/exist.tsx'],
          issueNumber: 24,
        }),
        GITHUB_TOKEN: 'gh_test_token',
        GITHUB_REPOSITORY: 'joeyspinny/SOURCES-Bible-Web',
        GITHUB_RUN_ID: '12345',
        GITHUB_SERVER_URL: 'https://github.com',
      },
      REPO_ROOT,
    );
    assert.equal(res.mode, 'agy-quota-first');
    assert.equal(ghCalls.length, 2);
    assert.match(ghCalls[0].url, /\/issues\/24\/labels$/);
    assert.deepEqual(ghCalls[0].body, { labels: ['agy-auto-fix-ready'] });
    assert.match(ghCalls[1].url, /\/issues\/24\/comments$/);
    assert.match(ghCalls[1].body.body, /agy-auto-fix-ready/);
  } finally {
    globalThis.fetch = origFetch;
  }
});
