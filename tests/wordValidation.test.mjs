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
const deepLink = await import('../src/utils/deepLink.ts');
const campaignApi = await import('../src/utils/campaignApi.ts');
const opsCache = await import('../src/utils/opsCache.ts');

const AI_BOX = { x: 10, y: 20, w: 8, h: 2 };
const VALIDATED_BOX = { x: 11, y: 20.5, w: 8.2, h: 2.1 };
const USER_FIX_BOX = { x: 12.5, y: 21, w: 7.5, h: 1.9 };
const PEER_PROPOSAL_BOX = { x: 14.2, y: 22.4, w: 7.8, h: 2.2 };

test('resolveWordBoxValidation resolves all 5 canonical states including 1st-person proposal visibility', () => {
  // 1. Default AI / Gemini labeled
  const aiRes = api.resolveWordBoxValidation(undefined, undefined, AI_BOX, 'viewer_me');
  assert.equal(aiRes.state, 'ai');
  assert.equal(aiRes.cssClass, 'is-box-ai');
  assert.equal(aiRes.badgeLabel, 'Gemini labeled');
  assert.deepEqual(aiRes.box, AI_BOX);

  // 2. Flagged (user clicked thumbs down)
  const downRes = api.resolveWordBoxValidation(
    { wordKey: 'k', manuscriptId: '1qisa-a', wordIdx: 0, status: 'pending_consensus', flagged: true, noVotes: 1 },
    { verdict: 'down', ts: 1 },
    AI_BOX,
    'viewer_me',
  );
  assert.equal(downRes.state, 'flagged');
  assert.equal(downRes.cssClass, 'is-box-flagged');
  assert.equal(downRes.badgeLabel, 'Flagged');

  // 2b. Flagged from server noVotes even without local vote
  const serverFlagged = api.resolveWordBoxValidation(
    { wordKey: 'k', manuscriptId: '1qisa-a', wordIdx: 0, status: 'pending_consensus', flagged: true, noVotes: 1 },
    undefined,
    AI_BOX,
    'viewer_me',
  );
  assert.equal(serverFlagged.state, 'flagged');
  assert.equal(serverFlagged.cssClass, 'is-box-flagged');

  // 3. Validated by you (thumbs up)
  const yesRes = api.resolveWordBoxValidation(
    { wordKey: 'k', manuscriptId: '1qisa-a', wordIdx: 0, status: 'pending_consensus', flagged: true, noVotes: 1 },
    { verdict: 'yes', ts: 2 },
    AI_BOX,
    'viewer_me',
  );
  assert.equal(yesRes.state, 'user_validated');
  assert.equal(yesRes.cssClass, 'is-box-user-validated');
  assert.equal(yesRes.badgeLabel, 'Validated by you');

  // 3b. Validated by you (Suggest Fix renders user's proposed box)
  const fixRes = api.resolveWordBoxValidation(
    { wordKey: 'k', manuscriptId: '1qisa-a', wordIdx: 0, status: 'pending_consensus' },
    { verdict: 'fix', proposedBoxPct: USER_FIX_BOX, ts: 3 },
    AI_BOX,
    'viewer_me',
  );
  assert.equal(fixRes.state, 'user_validated');
  assert.equal(fixRes.cssClass, 'is-box-user-validated');
  assert.equal(fixRes.badgeLabel, 'Validated by you');
  assert.deepEqual(fixRes.box, USER_FIX_BOX);

  // 4. 1st-person proposal from another contributor is shown by default for 2nd-witness confirmation
  const peerProposalRes = api.resolveWordBoxValidation(
    {
      wordKey: 'k',
      manuscriptId: 'codex-vaticanus',
      wordIdx: 5,
      status: 'proposed',
      displayState: 'proposed',
      displayBoxPct: PEER_PROPOSAL_BOX,
      latestProposalBoxPct: PEER_PROPOSAL_BOX,
      proposedByName: 'Sarah K.',
      proposedByUid: 'voter_sarah',
      needsSecondWitness: true,
      neuralConfidence: 0.62,
      moeTier: 'tier2_needs_review',
      exceptionReason: 'Low neural confidence',
    },
    undefined,
    AI_BOX,
    'viewer_me',
  );
  assert.equal(peerProposalRes.state, 'proposed');
  assert.equal(peerProposalRes.cssClass, 'is-box-proposed');
  assert.equal(peerProposalRes.badgeLabel, 'Proposed by Sarah K.');
  assert.equal(peerProposalRes.proposedByName, 'Sarah K.');
  assert.equal(peerProposalRes.needsSecondWitness, true);
  assert.equal(peerProposalRes.neuralConfidence, 0.62);
  assert.equal(peerProposalRes.moeTier, 'tier2_needs_review');
  assert.equal(peerProposalRes.exceptionReason, 'Low neural confidence');
  assert.deepEqual(peerProposalRes.box, PEER_PROPOSAL_BOX);

  // 4b. Own proposal resolves as user_validated (Purple Yours)
  const ownProposalRes = api.resolveWordBoxValidation(
    {
      wordKey: 'k',
      manuscriptId: 'codex-vaticanus',
      wordIdx: 5,
      status: 'proposed',
      displayBoxPct: PEER_PROPOSAL_BOX,
      proposedByName: 'Me',
      proposedByUid: 'viewer_me',
    },
    undefined,
    AI_BOX,
    'viewer_me',
  );
  assert.equal(ownProposalRes.state, 'user_validated');
  assert.equal(ownProposalRes.cssClass, 'is-box-user-validated');

  // 5. Confirmed (super_user or community_consensus) takes precedence with validatedBoxPct
  const confirmedRes = api.resolveWordBoxValidation(
    {
      wordKey: 'k',
      manuscriptId: 'codex-sinaiticus',
      wordIdx: 2,
      status: 'validated',
      validatedBy: 'community_consensus',
      validatedBoxPct: VALIDATED_BOX,
      confirmedByNames: ['Sarah K.', 'Joey S.'],
    },
    { verdict: 'yes', ts: 4 },
    AI_BOX,
    'viewer_me',
  );
  assert.equal(confirmedRes.state, 'confirmed');
  assert.equal(confirmedRes.cssClass, 'is-box-confirmed');
  assert.equal(confirmedRes.badgeLabel, 'Confirmed');
  assert.deepEqual(confirmedRes.box, VALIDATED_BOX);
  assert.deepEqual(confirmedRes.confirmedByNames, ['Sarah K.', 'Joey S.']);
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

test('parseDeepLink supports ?game=campaign and ?campaign=<slug>', () => {
  const parsed = deepLink.parseDeepLink('?game=campaign&campaign=finish-jonah', '/');
  assert.equal(parsed.game, 'campaign');
  assert.equal(parsed.campaign, 'finish-jonah');
  assert.equal(parsed.hasDeepLink, true);

  const implicit = deepLink.parseDeepLink('?campaign=finish-1john', '/');
  assert.equal(implicit.game, 'campaign');
  assert.equal(implicit.campaign, 'finish-1john');
  assert.equal(implicit.hasDeepLink, true);
});

test('parseDeepLink supports ?codex=<id> and optional &folio=<folio>', () => {
  const vat = deepLink.parseDeepLink('?codex=codex-vaticanus&folio=p.1349', '/');
  assert.equal(vat.codex, 'codex-vaticanus');
  assert.equal(vat.folio, 'p.1349');
  assert.equal(vat.hasDeepLink, true);

  const len = deepLink.parseDeepLink('?codex=LENINGRAD-CODEX&folio=312v', '/');
  assert.equal(len.codex, 'leningrad-codex');
  assert.equal(len.folio, '312v');
  assert.equal(len.hasDeepLink, true);

  const sin = deepLink.parseDeepLink('?codex=codex-sinaiticus', '/');
  assert.equal(sin.codex, 'codex-sinaiticus');
  assert.equal(sin.folio, undefined);
  assert.equal(sin.hasDeepLink, true);

  const invalid = deepLink.parseDeepLink('?codex=unknown-ms&folio=1r', '/');
  assert.equal(invalid.codex, undefined);
  assert.equal(invalid.folio, undefined);
  assert.equal(invalid.hasDeepLink, false);
});

test('campaignApi helpers sanitize contributor names and format spix patch export URLs', () => {
  assert.equal(campaignApi.sanitizeContributorName('  Sarah\n<K.>  '), 'Sarah K.');
  assert.match(campaignApi.deriveScholarHandle('ss_test_123'), /^Scribe #\d{3}$/);
  assert.equal(
    campaignApi.getSpixPatchExportUrl('finish-jonah'),
    'https://sources-bible-ops.sources-bible.workers.dev/api/campaigns/export-spix-patch?campaign=finish-jonah',
  );
  assert.deepEqual(
    campaignApi.clampBoxPct({ x: -5, y: 120, w: 0.2, h: 4 }),
    { x: 0, y: 96, w: 0.8, h: 4 },
  );
  assert.deepEqual(
    campaignApi.clampBoxPct({ x: 10, y: 20, w: 0.2, h: 0.35 }, 0.35),
    { x: 10, y: 20, w: 0.35, h: 0.35 },
  );
});

test('resolveWordBoxValidation surfaces Kraken CTC label and AI needs_review flags cleanly', () => {
  const krakenClean = api.resolveWordBoxValidation(undefined, undefined, AI_BOX, 'viewer_me', {
    status: 'moe_consensus',
    alignerMethod: 'kraken_ctc_wfst_v1',
    confidence: 0.948,
    precision: 'kraken-ctc-verified',
  });
  assert.equal(krakenClean.state, 'ai');
  assert.equal(krakenClean.badgeLabel, 'Kraken CTC');
  assert.equal(krakenClean.neuralConfidence, 0.948);

  const krakenFlagged = api.resolveWordBoxValidation(undefined, undefined, AI_BOX, 'viewer_me', {
    status: 'needs_review',
    alignerMethod: 'kraken_ctc_wfst_v1',
    confidence: 0.64,
    precision: 'kraken-ctc-verified',
  });
  assert.equal(krakenFlagged.state, 'flagged');
  assert.equal(krakenFlagged.cssClass, 'is-box-flagged');
  assert.equal(krakenFlagged.badgeLabel, 'Needs review');

  // Human confirmation always overrides AI needs_review
  const humanConfirmed = api.resolveWordBoxValidation(
    { wordKey: 'k', manuscriptId: 'codex-vaticanus', wordIdx: 0, status: 'validated', validatedBy: 'community_consensus', validatedBoxPct: VALIDATED_BOX },
    undefined,
    AI_BOX,
    'viewer_me',
    { status: 'needs_review', alignerMethod: 'kraken_ctc_wfst_v1', confidence: 0.64 },
  );
  assert.equal(humanConfirmed.state, 'confirmed');
  assert.equal(humanConfirmed.badgeLabel, 'Confirmed');
});

function createMockSessionStorage() {
  const store = new Map();
  return {
    get length() {
      return store.size;
    },
    key(index) {
      return Array.from(store.keys())[index] ?? null;
    },
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
  };
}

test('campaignApi caches GET /api/campaigns in memory + sessionStorage, deduplicates concurrent calls, and invalidates on mutations', async () => {
  const origFetch = globalThis.fetch;
  const origDateNow = Date.now;
  const hadSessionStorage = 'sessionStorage' in globalThis;
  const origSessionStorage = globalThis.sessionStorage;

  const mockStorage = createMockSessionStorage();
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: mockStorage,
  });

  let fakeNow = 1_700_000_000_000;
  Date.now = () => fakeNow;
  opsCache.invalidateOpsCache();

  let campaignsFetchCount = 0;
  let detailFetchCount = 0;
  let profileFetchCount = 0;
  let shouldFailCampaigns = false;

  globalThis.fetch = async (url, init) => {
    const u = String(url);
    if (u.endsWith('/api/campaigns') && (!init?.method || init.method === 'GET')) {
      campaignsFetchCount += 1;
      await new Promise((r) => setTimeout(r, 10));
      if (shouldFailCampaigns) {
        return new Response(JSON.stringify({ error: 'Upstream error' }), { status: 500 });
      }
      return new Response(
        JSON.stringify({
          ok: true,
          campaigns: [
            {
              ...campaignApi.DEFAULT_FEATURED_CAMPAIGN,
              slug: 'advent-nativity',
              featured: true,
              awaitingSecondWitnessCount: campaignsFetchCount,
            },
          ],
          globalStats: {
            totalWords: 10,
            confirmedWords: campaignsFetchCount,
            proposedWords: 0,
            flaggedWords: 0,
            aiWords: 9,
            pctComplete: 10,
            contributorCount: 1,
            totalVotes: campaignsFetchCount,
          },
          leaderboard: [],
          activity: [],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (u.includes('/api/campaigns/advent-nativity')) {
      detailFetchCount += 1;
      return new Response(
        JSON.stringify({
          ok: true,
          campaign: campaignApi.DEFAULT_FEATURED_CAMPAIGN,
          verses: [],
          queue: [],
          leaderboard: [],
          globalLeaderboard: [],
          recentActivity: [],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (u.includes('/api/contributors/profile') && (!init?.method || init.method === 'GET')) {
      profileFetchCount += 1;
      return new Response(
        JSON.stringify({
          ok: true,
          profile: {
            voterUid: 'viewer_1',
            displayName: `Scribe ${profileFetchCount}`,
            verificationsCount: 1,
            proposalsCount: 0,
            confirmationsCount: 0,
            xp: 10,
            lastCampaign: 'advent-nativity',
            updatedAt: fakeNow,
            createdAt: fakeNow,
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (u.endsWith('/api/contributors/profile') && init?.method === 'POST') {
      return new Response(
        JSON.stringify({
          ok: true,
          profile: {
            voterUid: 'viewer_1',
            displayName: 'Updated Scribe',
            verificationsCount: 1,
            proposalsCount: 0,
            confirmationsCount: 0,
            xp: 10,
            lastCampaign: 'advent-nativity',
            updatedAt: fakeNow,
            createdAt: fakeNow,
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (u.endsWith('/api/validations/vote') && init?.method === 'POST') {
      return new Response(
        JSON.stringify({
          ok: true,
          wordKey: 'w1',
          status: 'validated',
          displayState: 'validated',
          displayBoxPct: AI_BOX,
          effectiveBoxPct: AI_BOX,
          aiBoxPct: AI_BOX,
          yesVotes: 2,
          noVotes: 0,
          damagedVotes: 0,
          flagged: false,
          userVerdict: 'yes',
          userProposedBoxPct: null,
          proposals: [],
          latestProposalBoxPct: null,
          proposedByName: null,
          proposedByUid: null,
          confirmedByNames: ['Updated Scribe'],
          needsSecondWitness: false,
          validatedBoxPct: AI_BOX,
          validatedBy: 'community_consensus',
          xpEarned: 15,
          promoted: true,
          campaignSlug: 'advent-nativity',
          contributor: null,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (u.endsWith('/api/validations/approve-verse') && init?.method === 'POST') {
      return new Response(
        JSON.stringify({
          ok: true,
          approvedCount: 3,
          promotedCount: 1,
          xpEarned: 30,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    throw new Error(`Unexpected fetch URL: ${u}`);
  };

  try {
    // 1. Failed fetch must not poison cache
    shouldFailCampaigns = true;
    await assert.rejects(() => campaignApi.fetchCampaignsList(), /Upstream error/);
    assert.equal(campaignsFetchCount, 1);
    shouldFailCampaigns = false;

    // 2. Concurrent calls (fetchCampaignsList + fetchCampaignsSummary) deduplicate to 1 network request
    const [list1, list2, summary] = await Promise.all([
      campaignApi.fetchCampaignsList(),
      campaignApi.fetchCampaignsList(),
      campaignApi.fetchCampaignsSummary(),
    ]);
    assert.equal(campaignsFetchCount, 2);
    assert.equal(list1.campaigns[0].awaitingSecondWitnessCount, 2);
    assert.equal(list2.campaigns[0].awaitingSecondWitnessCount, 2);
    assert.equal(summary.awaitingSecondWitnessCount, 2);

    // 3. Repeat calls within 60s hit memory cache
    await campaignApi.fetchCampaignsList();
    await campaignApi.fetchCampaignDetail('advent-nativity', 'viewer_1', 'exceptions', 80);
    await campaignApi.fetchCampaignDetail('advent-nativity', 'viewer_1', 'exceptions', 80);
    await campaignApi.fetchContributorProfile('viewer_1');
    await campaignApi.fetchContributorProfile('viewer_1');
    assert.equal(campaignsFetchCount, 2);
    assert.equal(detailFetchCount, 1);
    assert.equal(profileFetchCount, 1);

    // 4. Clearing memory-only via simulated page reload still hits sessionStorage within 60s
    // (Verify sessionStorage holds cached entries and expires after 61s)
    assert.ok(mockStorage.length >= 3);
    fakeNow += 61_000;
    await campaignApi.fetchCampaignsList();
    assert.equal(campaignsFetchCount, 3);

    // 5. Mutation: submitCampaignVote invalidates campaigns + detail + profile caches immediately
    await campaignApi.fetchCampaignDetail('advent-nativity', 'viewer_1', 'exceptions', 80);
    await campaignApi.fetchContributorProfile('viewer_1');
    assert.equal(detailFetchCount, 2);
    assert.equal(profileFetchCount, 2);

    await campaignApi.submitCampaignVote({
      wordKey: 'w1',
      verdict: 'yes',
      voterUid: 'viewer_1',
      contributorName: 'Tester',
      campaignSlug: 'advent-nativity',
    });

    const listAfterVote = await campaignApi.fetchCampaignsList();
    await campaignApi.fetchCampaignDetail('advent-nativity', 'viewer_1', 'exceptions', 80);
    await campaignApi.fetchContributorProfile('viewer_1');
    assert.equal(campaignsFetchCount, 4);
    assert.equal(listAfterVote.campaigns[0].awaitingSecondWitnessCount, 4);
    assert.equal(detailFetchCount, 3);
    assert.equal(profileFetchCount, 3);

    // 6. Mutation: approveCleanVerse invalidates caches
    await campaignApi.approveCleanVerse({
      bookId: 'isaiah',
      chapter: 7,
      verse: 14,
      manuscriptId: '1qisa-a',
      voterUid: 'viewer_1',
      contributorName: 'Tester',
      campaignSlug: 'advent-nativity',
    });
    await campaignApi.fetchCampaignsList();
    assert.equal(campaignsFetchCount, 5);

    // 7. Mutation: saveContributorProfile invalidates profile + campaign caches
    await campaignApi.saveContributorProfile('Updated Scribe', 'advent-nativity');
    await campaignApi.fetchContributorProfile('viewer_1');
    await campaignApi.fetchCampaignsList();
    assert.equal(profileFetchCount, 4);
    assert.equal(campaignsFetchCount, 6);
  } finally {
    opsCache.invalidateOpsCache();
    globalThis.fetch = origFetch;
    Date.now = origDateNow;
    if (hadSessionStorage) {
      Object.defineProperty(globalThis, 'sessionStorage', {
        configurable: true,
        value: origSessionStorage,
      });
    } else {
      delete globalThis.sessionStorage;
    }
  }
});

test('wordValidationApi deduplicates verse word GETs across StrictMode AbortSignal and invalidates on vote', async () => {
  const origFetch = globalThis.fetch;
  const hadSessionStorage = 'sessionStorage' in globalThis;
  const origSessionStorage = globalThis.sessionStorage;
  const mockStorage = createMockSessionStorage();
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: mockStorage,
  });

  opsCache.invalidateOpsCache();

  let wordGetCount = 0;
  let campaignsGetCount = 0;

  globalThis.fetch = async (url, init) => {
    const u = String(url);
    if (u.includes('/api/validations/word?')) {
      wordGetCount += 1;
      await new Promise((r) => setTimeout(r, 15));
      return new Response(
        JSON.stringify({
          ok: true,
          items: [
            {
              wordKey: 'gen:1:1:1qisa-a:0',
              manuscriptId: '1qisa-a',
              wordIdx: 0,
              status: wordGetCount === 1 ? 'unvalidated' : 'validated',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    if (u.endsWith('/api/campaigns')) {
      campaignsGetCount += 1;
      return new Response(
        JSON.stringify({
          ok: true,
          campaigns: [campaignApi.DEFAULT_FEATURED_CAMPAIGN],
          globalStats: {
            totalWords: 0,
            confirmedWords: 0,
            proposedWords: 0,
            flaggedWords: 0,
            aiWords: 0,
            pctComplete: 0,
            contributorCount: 0,
            totalVotes: 0,
          },
          leaderboard: [],
          activity: [],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    if (u.endsWith('/api/validations/vote') && init?.method === 'POST') {
      return new Response(
        JSON.stringify({
          ok: true,
          wordKey: 'gen:1:1:1qisa-a:0',
          status: 'validated',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    throw new Error(`Unexpected fetch URL: ${u}`);
  };

  try {
    // Prime campaigns cache
    await campaignApi.fetchCampaignsList();
    assert.equal(campaignsGetCount, 1);

    // Concurrent mount simulation (StrictMode mount 1 aborts while mount 2 waits on same in-flight fetch)
    const c1 = new AbortController();
    const c2 = new AbortController();
    const p1 = api.fetchVerseWordValidations('genesis', 1, 1, 'viewer_2', c1.signal);
    const p2 = api.fetchVerseWordValidations('genesis', 1, 1, 'viewer_2', c2.signal);
    c1.abort();

    await assert.rejects(() => p1, (err) => err?.name === 'AbortError');
    const res2 = await p2;
    assert.equal(wordGetCount, 1);
    assert.equal(res2['gen:1:1:1qisa-a:0']?.status, 'unvalidated');

    // Subsequent call within TTL hits cache
    const resCached = await api.fetchVerseWordValidations('genesis', 1, 1, 'viewer_2');
    assert.equal(wordGetCount, 1);
    assert.equal(resCached['gen:1:1:1qisa-a:0']?.status, 'unvalidated');

    // Mutation via submitWordValidationVote invalidates both word validation & campaigns caches
    const voteRes = await api.submitWordValidationVote({
      wordKey: 'gen:1:1:1qisa-a:0',
      verdict: 'yes',
      voterUid: 'viewer_2',
      contributorName: 'Tester',
      wordMeta: {
        wordKey: 'gen:1:1:1qisa-a:0',
        manuscriptId: '1qisa-a',
        manuscriptName: '1QIsa-a',
        siglum: '1QIsa-a',
        dateDisplay: '125 BCE',
        language: 'Hebrew',
        folio: '1',
        imagePath: '/img.jpg',
        imageWidth: 1000,
        imageHeight: 800,
        bookId: 'genesis',
        bookName: 'Genesis',
        chapter: 1,
        verse: 1,
        wordIdx: 0,
        origWord: 'בְּרֵאשִׁית',
        ancientWord: 'בראשית',
        translit: 'bereshit',
        gloss: 'in the beginning',
        fullVerseEn: 'In the beginning',
        englishPhrase: 'In the beginning',
        precisionSource: 'ai',
        aiBoxPct: AI_BOX,
      },
    });
    assert.equal(voteRes?.ok, true);

    const resFresh = await api.fetchVerseWordValidations('genesis', 1, 1, 'viewer_2');
    assert.equal(wordGetCount, 2);
    assert.equal(resFresh['gen:1:1:1qisa-a:0']?.status, 'validated');

    await campaignApi.fetchCampaignsList();
    assert.equal(campaignsGetCount, 2);
  } finally {
    opsCache.invalidateOpsCache();
    globalThis.fetch = origFetch;
    if (hadSessionStorage) {
      Object.defineProperty(globalThis, 'sessionStorage', {
        configurable: true,
        value: origSessionStorage,
      });
    } else {
      delete globalThis.sessionStorage;
    }
  }
});

test('opsCache does not poison cache when invalidated while an earlier GET is still in flight', async () => {
  const origDateNow = Date.now;
  Date.now = () => 1_700_000_000_000;
  opsCache.invalidateOpsCache();

  let resolveFirstFetch;
  let fetchCalls = 0;

  try {
    const firstPromise = opsCache.getOrFetchCached(
      'campaigns:list:test',
      () => {
        fetchCalls += 1;
        return new Promise((resolve) => {
          resolveFirstFetch = resolve;
        });
      },
      { ttlMs: 60_000, persistSession: false },
    );

    // Mutation happens before first GET settles
    opsCache.invalidateOpsCache('campaigns:');

    // Stale first GET settles after invalidation
    resolveFirstFetch({ version: 'stale' });
    const firstResult = await firstPromise;
    assert.deepEqual(firstResult, { version: 'stale' });

    // Next read MUST NOT get the stale value from cache
    const secondResult = await opsCache.getOrFetchCached(
      'campaigns:list:test',
      async () => {
        fetchCalls += 1;
        return { version: 'fresh' };
      },
      { ttlMs: 60_000, persistSession: false },
    );
    assert.equal(fetchCalls, 2);
    assert.deepEqual(secondResult, { version: 'fresh' });
  } finally {
    opsCache.invalidateOpsCache();
    Date.now = origDateNow;
  }
});


