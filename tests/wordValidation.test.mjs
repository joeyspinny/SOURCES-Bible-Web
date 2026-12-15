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

