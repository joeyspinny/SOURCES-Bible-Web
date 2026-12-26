#!/usr/bin/env node
/**
 * Repeatable Wave 3 QA Gate for Web Engagement, Optional OAuth & Visual UX
 *
 * Verifies across 1440x900, 1280x800, and 375x667 (with sb.lang = 'en'):
 *   1. Zero Login Wall on Reading (home launch, Scripture reading, Codex Reader, Unified Search)
 *   2. Header Slop Audit (single-row <= 80px desktop header, 0px horizontal overflow,
 *      web-profile-pill & web-notifications-bell visible & non-overlapping)
 *   3. First-Time-Only Optional Login Prompt (shows optional copy + Google/GitHub/Email +
 *      Continue without signing in -> immediately opens Feedback Composer; 2nd click skips prompt)
 *   4. Engagement Profile Drawer (Journey 5-tier ladder + onboarding checklist, Leaderboard
 *      default-OFF opt-in toggle -> PATCH /api/auth/profile { showOnLeaderboard: true }, Escape)
 *   5. Notifications Drawer (mapping_accepted +50 XP & feedback_acted_on +100 XP Co-Creator,
 *      Mark all read -> unread count 0, Escape closes cleanly)
 *   6. Zero JS page errors & zero console errors
 *
 * Usage:
 *   node scripts/qa_web_engagement.mjs
 *   node scripts/qa_web_engagement.mjs --dist=/path/to/dist --screenshots=/path/to/out
 */

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WEB_ROOT = path.resolve(__dirname, '..');
const DEFAULT_DIST = path.join(WEB_ROOT, 'dist');
const COORDINATOR_SCRATCH =
  '/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/f24b6755-fa7f-4b7d-9ffa-78eac41f209e/scratch';
const DEFAULT_SCREENSHOTS = fs.existsSync(path.dirname(COORDINATOR_SCRATCH))
  ? COORDINATOR_SCRATCH
  : path.join(WEB_ROOT, '.qa-screenshots', 'engagement');

const OPS_ORIGIN = 'https://sources-bible-ops.sources-bible.workers.dev';

const VIEWPORTS = [
  { name: 'desktop-1440', vw: 1440, vh: 900, isDesktop: true },
  { name: 'desktop-1280', vw: 1280, vh: 800, isDesktop: true },
  { name: 'mobile-375', vw: 375, vh: 667, isDesktop: false },
];

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.wasm': 'application/wasm',
  '.glb': 'model/gltf-binary',
  '.txt': 'text/plain; charset=utf-8',
};

function parseArgs(argv) {
  const opts = {
    distDir: DEFAULT_DIST,
    screenshotsDir: DEFAULT_SCREENSHOTS,
    jsonOut: null,
  };
  for (const arg of argv) {
    if (arg.startsWith('--dist=')) opts.distDir = path.resolve(arg.slice('--dist='.length));
    else if (arg.startsWith('--screenshots=')) {
      opts.screenshotsDir = path.resolve(arg.slice('--screenshots='.length));
    } else if (arg.startsWith('--json=')) {
      opts.jsonOut = path.resolve(arg.slice('--json='.length));
    }
  }
  return opts;
}

async function loadPlaywright() {
  const require = createRequire(import.meta.url);
  for (const pkg of ['playwright', 'playwright-core']) {
    try {
      const resolved = require.resolve(pkg, { paths: [WEB_ROOT, process.cwd()] });
      const mod = await import(pathToFileURL(resolved).href);
      return mod.default ?? mod;
    } catch {
      // try next
    }
  }
  const pyenvDriver =
    '/opt/pyenv/versions/3.12.16/lib/python3.12/site-packages/playwright/driver/package/index.mjs';
  if (fs.existsSync(pyenvDriver)) {
    const mod = await import(pathToFileURL(pyenvDriver).href);
    return mod.default ?? mod;
  }
  throw new Error('Unable to locate Playwright or playwright-core.');
}

function findChromiumExecutable() {
  const directCandidates = [
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
    process.env.CHROME_PATH,
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);

  if (fs.existsSync('/opt/ms-playwright')) {
    const entries = fs.readdirSync('/opt/ms-playwright').sort().reverse();
    for (const entry of entries) {
      if (entry.startsWith('chromium-')) {
        directCandidates.unshift(path.join('/opt/ms-playwright', entry, 'chrome-linux64', 'chrome'));
      }
      if (entry.startsWith('chromium_headless_shell-')) {
        directCandidates.push(
          path.join('/opt/ms-playwright', entry, 'chrome-headless-shell-linux64', 'chrome-headless-shell'),
        );
      }
    }
  }

  for (const candidate of directCandidates) {
    if (candidate && fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return undefined;
}

async function startStaticServer(distDir) {
  if (!fs.existsSync(distDir)) {
    throw new Error(`dist directory does not exist: ${distDir}`);
  }
  const resolvedRoot = path.resolve(distDir);
  const indexPath = path.join(resolvedRoot, 'index.html');
  if (!fs.existsSync(indexPath)) {
    throw new Error(`Missing index.html in ${resolvedRoot}`);
  }

  const server = http.createServer((req, res) => {
    try {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
      const relPath = decodeURIComponent(reqUrl.pathname).replace(/^\/+/, '');
      let filePath = path.resolve(resolvedRoot, relPath);

      if (!filePath.startsWith(resolvedRoot)) {
        res.statusCode = 403;
        res.end('Forbidden');
        return;
      }

      if (relPath === '' || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = indexPath;
      }

      const ext = path.extname(filePath).toLowerCase();
      res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
      res.setHeader('Cache-Control', 'no-store');
      fs.createReadStream(filePath).pipe(res);
    } catch (err) {
      res.statusCode = 500;
      res.end(String(err));
    }
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve());
  });

  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Failed to bind ephemeral port');
  }
  return {
    server,
    baseUrl: `http://127.0.0.1:${address.port}`,
  };
}

async function stopStaticServer(server) {
  if (!server) return;
  try {
    if (typeof server.closeAllConnections === 'function') {
      server.closeAllConnections();
    }
    await new Promise((resolve) => server.close(() => resolve()));
  } catch {
    // ignore
  }
}

function rectsOverlap(a, b, tolerance = 1) {
  if (!a || !b) return false;
  const xOverlap = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const yOverlap = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return xOverlap > tolerance && yOverlap > tolerance;
}

function attachErrorListeners(page) {
  const pageErrors = [];
  const consoleErrors = [];
  page.on('pageerror', (err) => {
    pageErrors.push(err?.message || String(err));
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  return { pageErrors, consoleErrors };
}

async function waitForSettledAnimation(page, selector) {
  await page.waitForFunction(
    (sel) => {
      const el = document.querySelector(sel);
      if (!el) return false;
      const anims = typeof el.getAnimations === 'function' ? el.getAnimations({ subtree: true }) : [];
      return anims.every((a) => a.playState === 'finished' || a.playState === 'idle');
    },
    selector,
    { timeout: 5000 },
  ).catch(() => {});
}

function createOpsMockState() {
  const now = Date.now();
  const state = {
    authenticated: false,
    user: null,
    displayName: 'Scholar Miriam',
    showOnLeaderboard: false,
    xp: 280,
    tierLevel: 3,
    tierName: 'Scribe',
    counts: {
      explorations: 3,
      validations: 5,
      proposedFixes: 2,
      acceptedFixes: 1,
      feedbackSubmitted: 1,
      feedbackActedOn: 0,
    },
    completedMilestones: new Set(['explore_3d_bible', 'open_codex_reader', 'validate_word']),
    notifications: [
      {
        id: 'notif-mapping-accepted-1',
        kind: 'mapping_accepted',
        title: 'Manuscript alignment fix accepted',
        body: 'A second witness confirmed your bounding box adjustment for Matthew 1:1 (ΒΙΒΛΟΣ) in Codex Vaticanus.',
        deepLink: '?codex=codex-vaticanus&folio=p.1235',
        relatedId: 'fix-matt-1-1',
        xpAwarded: 50,
        isRead: false,
        createdAt: new Date(now - 14 * 60 * 1000).toISOString(),
      },
      {
        id: 'notif-feedback-acted-1',
        kind: 'feedback_acted_on',
        title: 'Product feedback acted on — Co-Creator credit',
        body: 'Your suggestion to pair folio keyboard arrows with inline Strong’s lexicon chips shipped in the Continuous Codex Reader.',
        deepLink: '?codex=codex-vaticanus&folio=p.1235',
        relatedId: 'fb-codex-1',
        xpAwarded: 100,
        isRead: false,
        createdAt: new Date(now - 2 * 60 * 60 * 1000).toISOString(),
      },
    ],
    publicBoardBase: [
      {
        rank: 1,
        id: 'usr-elena',
        actorUid: 'anon-elena-v',
        userId: 'usr-elena',
        displayName: 'Elena Vance',
        isAnonymous: false,
        showOnLeaderboard: true,
        isSelf: false,
        avatarUrl: null,
        xp: 1120,
        tier: { level: 5, name: 'Co-Creator' },
        tierLevel: 5,
        tierName: 'Co-Creator',
        acceptedMappings: 9,
        acceptedFixes: 9,
        feedbackActedOn: 3,
        validations: 41,
        validationsCount: 41,
      },
      {
        rank: 2,
        id: 'usr-marcus',
        actorUid: 'anon-marcus-k',
        userId: 'usr-marcus',
        displayName: 'Marcus K.',
        isAnonymous: false,
        showOnLeaderboard: true,
        isSelf: false,
        avatarUrl: null,
        xp: 640,
        tier: { level: 4, name: 'Steward' },
        tierLevel: 4,
        tierName: 'Steward',
        acceptedMappings: 4,
        acceptedFixes: 4,
        feedbackActedOn: 1,
        validations: 22,
        validationsCount: 22,
      },
      {
        rank: 3,
        id: 'anon-scribe-853',
        actorUid: 'anon-scribe-853',
        userId: null,
        displayName: 'Anonymous Scribe #853',
        isAnonymous: true,
        showOnLeaderboard: false,
        isSelf: false,
        avatarUrl: null,
        xp: 340,
        tier: { level: 3, name: 'Scribe' },
        tierLevel: 3,
        tierName: 'Scribe',
        acceptedMappings: 2,
        acceptedFixes: 2,
        feedbackActedOn: 0,
        validations: 14,
        validationsCount: 14,
      },
      {
        rank: 4,
        id: 'anon-witness-482',
        actorUid: 'anon-witness-482',
        userId: null,
        displayName: 'Anonymous Witness #482',
        isAnonymous: true,
        showOnLeaderboard: false,
        isSelf: false,
        avatarUrl: null,
        xp: 155,
        tier: { level: 2, name: 'Witness' },
        tierLevel: 2,
        tierName: 'Witness',
        acceptedMappings: 0,
        acceptedFixes: 0,
        feedbackActedOn: 0,
        validations: 8,
        validationsCount: 8,
      },
    ],
    feedStats: {
      mappingsVerified: 142,
      mappingsProposed: 9,
      feedbackShipped: 18,
      pullRequestsShipped: 4,
      totalAppChanges: 22,
      totalLikes: 40,
    },
    feedItems: [
      {
        id: 'commit:web:8ba40a6',
        kind: 'app_commit',
        category: 'app',
        title: 'Fix English/Spanish language persistence & Brave browser intro toggle',
        summary: 'Persists EN/ES language selections cleanly across sessions and fixes the intro overlay toggle in Brave.',
        needsSecondWitness: false,
        deepLink: null,
        reviewDeepLink: null,
        itemDeepLink: '?improvements=1&item=commit%3Aweb%3A8ba40a6',
        githubUrl: 'https://github.com/joeyspinny/SOURCES-Bible-Web/commit/8ba40a6',
        prNumber: null,
        commitSha: '8ba40a6',
        repoName: 'Web',
        authorName: 'SOURCES Team',
        authorIsPublic: true,
        likeCount: 6,
        likedByMe: false,
        createdAt: new Date(now - 10 * 60 * 1000).toISOString(),
      },
      {
        id: 'val:matt-1-1-biblos',
        kind: 'mapping_proposed',
        category: 'mapping',
        title: 'Matthew 1:1 — ΒΙΒΛΟΣ',
        summary: 'Tightened upper ascender bounds on Codex Vaticanus p.1235; awaiting 2nd witness confirmation.',
        book: 'Matthew',
        chapter: 1,
        verse: 1,
        verseRef: 'Matthew 1:1',
        manuscriptId: 'codex-vaticanus',
        manuscriptName: 'Codex Vaticanus',
        wordText: 'ΒΙΒΛΟΣ',
        campaignId: 'community-second-witness',
        needsSecondWitness: true,
        deepLink: '?book=matthew&chapter=1&verse=1&ms=codex-vaticanus&wi=0&review=1',
        reviewDeepLink: '?book=matthew&chapter=1&verse=1&ms=codex-vaticanus&wi=0&review=1',
        itemDeepLink: '?improvements=1&item=val%3Amatt-1-1-biblos',
        githubUrl: null,
        prNumber: null,
        commitSha: null,
        repoName: null,
        authorName: 'Elena Vance',
        authorIsPublic: true,
        likeCount: 4,
        likedByMe: false,
        createdAt: new Date(now - 18 * 60 * 1000).toISOString(),
      },
      {
        id: 'pr:web:15',
        kind: 'pull_request',
        category: 'app',
        title: 'PR #15: Client TTL cache, request dedup, and bounded polling',
        summary: 'Deduplicates overlapping manuscript and campaign fetches with a client TTL cache and bounded polling.',
        needsSecondWitness: false,
        deepLink: null,
        reviewDeepLink: null,
        itemDeepLink: '?improvements=1&item=pr%3Aweb%3A15',
        githubUrl: 'https://github.com/joeyspinny/SOURCES-Bible-Web/pull/15',
        prNumber: 15,
        commitSha: null,
        repoName: 'Web',
        authorName: 'SOURCES Team',
        authorIsPublic: true,
        likeCount: 15,
        likedByMe: false,
        createdAt: new Date(now - 45 * 60 * 1000).toISOString(),
      },
      {
        id: 'fix:john-1-14-logos',
        kind: 'mapping_shipped',
        category: 'mapping',
        title: 'John 1:14 — ΛΟΓΟΣ',
        summary: 'Second witness confirmed ink margin alignment on Codex Sinaiticus folio 48v.',
        book: 'John',
        chapter: 1,
        verse: 14,
        verseRef: 'John 1:14',
        manuscriptId: 'codex-sinaiticus',
        manuscriptName: 'Codex Sinaiticus',
        wordText: 'ΛΟΓΟΣ',
        campaignId: null,
        needsSecondWitness: false,
        deepLink: '?book=john&chapter=1&verse=14',
        reviewDeepLink: null,
        itemDeepLink: '?improvements=1&item=fix%3Ajohn-1-14-logos',
        githubUrl: null,
        prNumber: null,
        commitSha: null,
        repoName: null,
        authorName: 'Hidden Scholar',
        authorIsPublic: false,
        likeCount: 7,
        likedByMe: false,
        createdAt: new Date(now - 75 * 60 * 1000).toISOString(),
      },
      {
        id: 'pr:web:13',
        kind: 'pull_request',
        category: 'app',
        title: 'PR #13: Spanish translations + EN/ES language switcher',
        summary: 'Adds full Spanish localization across the reader, manuscript catalog, and validation workspace.',
        needsSecondWitness: false,
        deepLink: null,
        reviewDeepLink: null,
        itemDeepLink: '?improvements=1&item=pr%3Aweb%3A13',
        githubUrl: 'https://github.com/joeyspinny/SOURCES-Bible-Web/pull/13',
        prNumber: 13,
        commitSha: null,
        repoName: 'Web',
        authorName: 'SOURCES Team',
        authorIsPublic: true,
        likeCount: 12,
        likedByMe: false,
        createdAt: new Date(now - 5 * 60 * 60 * 1000).toISOString(),
      },
      {
        id: 'fb:codex-nav-1',
        kind: 'feedback_shipped',
        category: 'app',
        title: 'Keyboard arrow folio navigation + inline Strong’s chips',
        summary: 'Community suggestion shipped in the Continuous Codex Reader for faster Greek & Hebrew leaf review.',
        manuscriptId: 'codex-vaticanus',
        manuscriptName: 'Codex Vaticanus',
        needsSecondWitness: false,
        deepLink: '?codex=codex-vaticanus&folio=p.1235',
        reviewDeepLink: null,
        itemDeepLink: '?improvements=1&item=fb%3Acodex-nav-1',
        githubUrl: null,
        prNumber: null,
        commitSha: null,
        repoName: 'Web',
        authorName: null,
        authorIsPublic: false,
        likeCount: 11,
        likedByMe: false,
        createdAt: new Date(now - 9 * 60 * 60 * 1000).toISOString(),
      },
    ],
    recordedRequests: {
      profilePatches: [],
      engagementEvents: [],
      markReadCalls: [],
      markAllReadCalls: 0,
      magicLinks: [],
      feedLikes: [],
    },
  };

  function computeTier(xp, counts) {
    if (xp >= 900 || (counts.acceptedFixes >= 1 && counts.feedbackActedOn >= 1)) {
      return { level: 5, name: 'Co-Creator' };
    }
    if (xp >= 500 || counts.acceptedFixes >= 2) {
      return { level: 4, name: 'Steward' };
    }
    if (xp >= 250 || counts.proposedFixes >= 1) {
      return { level: 3, name: 'Scribe' };
    }
    if (xp >= 100 || counts.validations >= 2) {
      return { level: 2, name: 'Witness' };
    }
    return { level: 1, name: 'Explorer' };
  }

  function buildEngagement(anonUid) {
    const tier = computeTier(state.xp, state.counts);
    state.tierLevel = tier.level;
    state.tierName = tier.name;
    const unreadNotifications = state.notifications.filter((n) => !n.isRead).length;
    const milestoneDefs = [
      { key: 'explore_3d_bible', xp: 15 },
      { key: 'open_codex_reader', xp: 15 },
      { key: 'tap_original_word', xp: 15 },
      { key: 'validate_word', xp: 15 },
      { key: 'propose_mapping_fix', xp: 30 },
      { key: 'submit_feedback', xp: 20 },
    ];
    return {
      actorUid: anonUid || 'anon-qa-scholar',
      userId: state.user?.id ?? null,
      displayName: state.displayName,
      showOnLeaderboard: state.showOnLeaderboard,
      xp: state.xp,
      tierLevel: state.tierLevel,
      tierName: state.tierName,
      counts: { ...state.counts },
      milestones: milestoneDefs.map((m) => ({
        key: m.key,
        xp: m.xp,
        completed: state.completedMilestones.has(m.key),
        count: state.completedMilestones.has(m.key) ? 1 : 0,
      })),
      unreadNotifications,
      rank: state.showOnLeaderboard ? 3 : null,
    };
  }

  function buildLeaderboard(anonUid) {
    const uid = anonUid || 'anon-qa-scholar';
    const selfEntry = {
      rank: 4,
      id: state.user?.id ?? uid,
      actorUid: uid,
      userId: state.user?.id ?? null,
      displayName: state.showOnLeaderboard
        ? state.displayName
        : `Anonymous ${state.tierName} #719`,
      isAnonymous: !state.showOnLeaderboard,
      showOnLeaderboard: state.showOnLeaderboard,
      isSelf: true,
      avatarUrl: null,
      xp: state.xp,
      tier: { level: state.tierLevel, name: state.tierName },
      tierLevel: state.tierLevel,
      tierName: state.tierName,
      acceptedMappings: state.counts.acceptedFixes,
      acceptedFixes: state.counts.acceptedFixes,
      feedbackActedOn: state.counts.feedbackActedOn,
      validations: state.counts.validations,
      validationsCount: state.counts.validations,
    };
    const entries = [...state.publicBoardBase, selfEntry]
      .sort((a, b) => b.xp - a.xp)
      .map((item, idx) => ({ ...item, rank: idx + 1 }));
    const resolvedSelf = entries.find((item) => item.isSelf) || selfEntry;

    return {
      ok: true,
      entries,
      self: resolvedSelf,
      totalParticipants: entries.length,
      totalOptedIn: entries.filter((item) => !item.isAnonymous && item.showOnLeaderboard).length,
    };
  }

  return { state, buildEngagement, buildLeaderboard };
}

async function installOpsMockRoutes(page, mock) {
  await page.route(`${OPS_ORIGIN}/api/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const pathname = url.pathname;
    const method = request.method().toUpperCase();
    const anonUid = url.searchParams.get('anonUid') || 'anon-qa-scholar';

    const reqOrigin = request.headers()['origin'] || '*';
    const corsHeaders = {
      'Access-Control-Allow-Origin': reqOrigin,
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    };

    const sendJson = (status, data) =>
      route.fulfill({
        status,
        contentType: 'application/json; charset=utf-8',
        headers: corsHeaders,
        body: JSON.stringify(data),
      });

    if (method === 'OPTIONS') {
      return route.fulfill({
        status: 204,
        headers: corsHeaders,
      });
    }

    let body = {};
    try {
      const raw = request.postData();
      if (raw) body = JSON.parse(raw);
    } catch {
      body = {};
    }

    if (pathname === '/api/auth/providers' && method === 'GET') {
      return sendJson(200, {
        ok: true,
        providers: { google: true, github: true, magicLink: true },
        nativeCallbackScheme: 'sourcesbible://auth/callback',
        authOptional: true,
      });
    }

    if (pathname === '/api/auth/me' && method === 'GET') {
      return sendJson(200, {
        ok: true,
        authenticated: mock.state.authenticated,
        user: mock.state.user,
        engagement: mock.buildEngagement(anonUid),
      });
    }

    if (pathname === '/api/auth/magic-link' && method === 'POST') {
      mock.state.recordedRequests.magicLinks.push(body);
      return sendJson(200, {
        ok: true,
        sent: true,
        email: body.email || 'scholar@example.com',
        message: '1-click sign-in link sent.',
      });
    }

    if (pathname === '/api/auth/logout' && method === 'POST') {
      mock.state.authenticated = false;
      mock.state.user = null;
      return sendJson(200, { ok: true });
    }

    if (pathname === '/api/auth/profile' && method === 'PATCH') {
      mock.state.recordedRequests.profilePatches.push(body);
      if (typeof body.displayName === 'string' && body.displayName.trim().length >= 2) {
        mock.state.displayName = body.displayName.trim();
      }
      if (typeof body.showOnLeaderboard === 'boolean') {
        mock.state.showOnLeaderboard = body.showOnLeaderboard;
      }
      return sendJson(200, {
        ok: true,
        user: mock.state.user,
        engagement: mock.buildEngagement(body.anonUid || anonUid),
      });
    }

    if (pathname === '/api/engagement/me' && method === 'GET') {
      return sendJson(200, {
        ok: true,
        engagement: mock.buildEngagement(anonUid),
      });
    }

    if (pathname === '/api/engagement/event' && method === 'POST') {
      mock.state.recordedRequests.engagementEvents.push(body);
      const eventKey = String(body.eventKey || '');
      if (eventKey && !mock.state.completedMilestones.has(eventKey)) {
        mock.state.completedMilestones.add(eventKey);
        mock.state.xp += 15;
      }
      const engagement = mock.buildEngagement(body.anonUid || anonUid);
      return sendJson(200, {
        ok: true,
        engagement,
        unreadNotifications: engagement.unreadNotifications,
      });
    }

    if (pathname === '/api/engagement/leaderboard' && method === 'GET') {
      return sendJson(200, mock.buildLeaderboard(anonUid));
    }

    if (pathname === '/api/notifications' && method === 'GET') {
      const unreadCount = mock.state.notifications.filter((n) => !n.isRead).length;
      return sendJson(200, {
        ok: true,
        unreadCount,
        notifications: mock.state.notifications,
      });
    }

    if (pathname === '/api/notifications/read' && method === 'POST') {
      mock.state.recordedRequests.markReadCalls.push(body);
      for (const n of mock.state.notifications) {
        if (n.id === body.id) n.isRead = true;
      }
      const unreadCount = mock.state.notifications.filter((n) => !n.isRead).length;
      return sendJson(200, { ok: true, unreadCount });
    }

    if (pathname === '/api/notifications/read-all' && method === 'POST') {
      mock.state.recordedRequests.markAllReadCalls += 1;
      for (const n of mock.state.notifications) {
        n.isRead = true;
      }
      return sendJson(200, { ok: true, unreadCount: 0 });
    }

    if (pathname === '/api/telemetry') {
      return sendJson(200, { ok: true });
    }

    if (pathname === '/api/improvements/feed' && method === 'GET') {
      const rawFilter = url.searchParams.get('filter') || 'all';
      const filter = rawFilter === 'product' ? 'app' : rawFilter;
      const sort = url.searchParams.get('sort') || 'newest';
      const itemId = url.searchParams.get('item') || null;
      const limit = Math.max(1, Number(url.searchParams.get('limit') || 40) || 40);
      let items = [...mock.state.feedItems];
      if (filter === 'needs_review') {
        items = items.filter((item) => item.needsSecondWitness);
      } else if (filter === 'mappings') {
        items = items.filter(
          (item) =>
            item.category === 'mapping' ||
            item.kind === 'mapping_proposed' ||
            item.kind === 'mapping_shipped',
        );
      } else if (filter === 'app') {
        items = items.filter(
          (item) =>
            item.category === 'app' ||
            item.kind === 'feedback_shipped' ||
            item.kind === 'pull_request' ||
            item.kind === 'app_commit' ||
            item.kind === 'app_release',
        );
      }

      items.sort((a, b) => {
        if (sort === 'most_liked' && b.likeCount !== a.likeCount) {
          return b.likeCount - a.likeCount;
        }
        if (sort === 'needs_review' && a.needsSecondWitness !== b.needsSecondWitness) {
          return a.needsSecondWitness ? -1 : 1;
        }
        return Date.parse(b.createdAt) - Date.parse(a.createdAt);
      });

      let sliced = items.slice(0, limit);
      if (itemId && !sliced.some((i) => i.id === itemId)) {
        const pinned = mock.state.feedItems.find((i) => i.id === itemId);
        if (pinned) {
          sliced = [pinned, ...sliced.slice(0, Math.max(0, limit - 1))];
        }
      }

      const nextReviewItem = mock.state.feedItems.find((i) => i.needsSecondWitness);
      return sendJson(200, {
        ok: true,
        stats: mock.state.feedStats,
        nextReviewDeepLink:
          nextReviewItem?.reviewDeepLink ||
          nextReviewItem?.deepLink ||
          '?campaign=community-second-witness',
        highlightedItemId: itemId,
        items: sliced,
      });
    }

    if (pathname === '/api/improvements/like' && method === 'POST') {
      mock.state.recordedRequests.feedLikes.push(body);
      const itemId = String(body.itemId || '');
      const target = mock.state.feedItems.find((i) => i.id === itemId);
      if (target) {
        target.likedByMe = !target.likedByMe;
        target.likeCount = Math.max(0, target.likeCount + (target.likedByMe ? 1 : -1));
        mock.state.feedStats.totalLikes = Math.max(
          0,
          mock.state.feedStats.totalLikes + (target.likedByMe ? 1 : -1),
        );
      }
      const nextReviewItem = mock.state.feedItems.find((i) => i.needsSecondWitness);
      const suggestedReviewDeepLink =
        (target?.needsSecondWitness ? target.reviewDeepLink || target.deepLink : null) ||
        nextReviewItem?.reviewDeepLink ||
        '?campaign=community-second-witness';

      return sendJson(200, {
        ok: true,
        itemId,
        liked: target ? target.likedByMe : true,
        likeCount: target ? target.likeCount : 1,
        isItemNeedingReview: Boolean(target?.needsSecondWitness),
        suggestedReviewDeepLink,
      });
    }

    if (pathname === '/api/validations/word' && method === 'GET') {
      const bookParam = (url.searchParams.get('book') || '').toLowerCase();
      const chParam = Number(url.searchParams.get('chapter') || 0);
      const vParam = Number(url.searchParams.get('verse') || 0);
      if (bookParam === 'matthew' && chParam === 1 && vParam === 1) {
        return sendJson(200, {
          ok: true,
          items: [
            {
              wordKey: 'codex-vaticanus:matthew:1:1:0',
              manuscriptId: 'codex-vaticanus',
              wordIdx: 0,
              status: 'proposed',
              displayState: 'proposed',
              yesVotes: 0,
              noVotes: 0,
              damagedVotes: 0,
              flagged: false,
              proposedByName: 'Elena Vance',
              proposedByUid: 'anon-elena-v',
              needsSecondWitness: true,
              latestProposalBoxPct: { x: 11.2, y: 16.36, w: 8.5, h: 2.73 },
              displayBoxPct: { x: 11.2, y: 16.36, w: 8.5, h: 2.73 },
            },
          ],
        });
      }
      if (bookParam === 'isaiah' && chParam === 1 && vParam === 5) {
        return sendJson(200, {
          ok: true,
          items: [
            {
              wordKey: '1qisa-a:isaiah:1:5:1',
              manuscriptId: '1qisa-a',
              wordIdx: 1,
              status: 'proposed',
              displayState: 'proposed',
              yesVotes: 0,
              noVotes: 0,
              damagedVotes: 0,
              flagged: false,
              proposedByName: 'Elena Vance',
              proposedByUid: 'anon-elena-v',
              needsSecondWitness: true,
              latestProposalBoxPct: { x: 12.1, y: 22.25, w: 4.5, h: 2.25 },
              displayBoxPct: { x: 12.1, y: 22.25, w: 4.5, h: 2.25 },
            },
          ],
        });
      }
      return sendJson(200, { ok: true, items: [] });
    }

    if (pathname === '/api/campaigns' && method === 'GET') {
      return sendJson(200, {
        ok: true,
        campaigns: [
          {
            slug: 'community-second-witness',
            title: 'Approve Proposed Mappings',
            seasonTag: 'Community 2nd Witness',
            subtitle: 'Confirm or refine word boxes proposed by fellow readers',
            description:
              'Review user-proposed word alignments across ancient manuscripts and confirm as a 2nd witness.',
            featured: true,
            status: 'active',
            manuscripts: ['codex-vaticanus', '1qisa-a', 'codex-sinaiticus', 'leningrad-codex'],
            targetVersesCount: 1,
            totalWords: 120,
            confirmedWords: 80,
            proposedWords: 9,
            flaggedWords: 0,
            aiWords: 31,
            pctComplete: 67,
            contributorCount: 14,
            awaitingSecondWitnessCount: 9,
          },
          {
            slug: 'vaticanus-nt-witness',
            title: 'Codex Vaticanus NT Alignment',
            seasonTag: 'New Testament Uncial',
            subtitle: '4th-century parchment witness',
            description: 'Verify Codex Vaticanus NT word alignments.',
            featured: false,
            status: 'active',
            manuscripts: ['codex-vaticanus'],
            targetVersesCount: 10,
            totalWords: 100,
            confirmedWords: 60,
            proposedWords: 3,
            flaggedWords: 0,
            aiWords: 37,
            pctComplete: 60,
            contributorCount: 8,
            awaitingSecondWitnessCount: 3,
          },
        ],
      });
    }

    if (pathname.startsWith('/api/campaigns/') && method === 'GET') {
      const slug = decodeURIComponent(pathname.slice('/api/campaigns/'.length));
      const proposedWord = {
        wordKey: 'codex-vaticanus:matthew:1:1:0',
        manuscriptId: 'codex-vaticanus',
        manuscriptName: 'Codex Vaticanus',
        siglum: 'Codex B',
        dateDisplay: 'c. 325 CE',
        language: 'Koine Greek',
        folio: 'p.1235',
        imagePath: '/images/vaticanus/p_1235.jpg',
        imageWidth: 1000,
        imageHeight: 1094,
        bookId: 'matthew',
        bookName: 'Matthew',
        chapter: 1,
        verse: 1,
        wordIdx: 0,
        origWord: 'Βίβλος',
        ancientWord: 'ΒΙΒΛΟΣ',
        translit: 'biblos',
        gloss: 'book',
        fullVerseEn: 'The book of the genealogy of Jesus Christ, the son of David, the son of Abraham.',
        englishPhrase: 'book',
        precisionSource: 'kraken-ctc-verified',
        aiBoxPct: { x: 11.2, y: 16.36, w: 8.5, h: 2.73 },
        validatedBoxPct: null,
        latestProposalBoxPct: { x: 11.2, y: 16.36, w: 8.5, h: 2.73 },
        displayBoxPct: { x: 11.2, y: 16.36, w: 8.5, h: 2.73 },
        effectiveBoxPct: { x: 11.2, y: 16.36, w: 8.5, h: 2.73 },
        displayState: 'proposed',
        status: 'proposed',
        yesVotes: 0,
        noVotes: 0,
        damagedVotes: 0,
        flagged: false,
        proposals: [],
        proposedByName: 'Elena Vance',
        proposedByUid: 'anon-elena-v',
        proposedAt: Date.now() - 18 * 60 * 1000,
        confirmedByNames: [],
        needsSecondWitness: true,
        campaignSlug: slug,
        validatedBy: null,
        validatedAt: null,
        createdAt: Date.now() - 18 * 60 * 1000,
        updatedAt: Date.now() - 18 * 60 * 1000,
        userVerdict: null,
        userProposedBoxPct: null,
      };
      return sendJson(200, {
        ok: true,
        campaign: {
          slug,
          title: slug === 'community-second-witness' ? 'Approve Proposed Mappings' : slug,
          seasonTag: 'Community 2nd Witness',
          subtitle: 'Confirm or refine word boxes proposed by fellow readers',
          description:
            'Review user-proposed word alignments across ancient manuscripts and confirm as a 2nd witness.',
          featured: true,
          status: 'active',
          manuscripts: ['codex-vaticanus', '1qisa-a', 'codex-sinaiticus', 'leningrad-codex'],
          targetVersesCount: 1,
          totalWords: 120,
          confirmedWords: 80,
          proposedWords: 9,
          flaggedWords: 0,
          aiWords: 31,
          pctComplete: 67,
          contributorCount: 14,
          awaitingSecondWitnessCount: 9,
        },
        verses: [
          {
            ref: 'Matthew 1:1',
            bookId: 'matthew',
            bookName: 'Matthew',
            chapter: 1,
            verse: 1,
            fullVerseEn: 'The book of the genealogy of Jesus Christ, the son of David, the son of Abraham.',
            confirmedCount: 0,
            proposedCount: 1,
            flaggedCount: 0,
            aiCount: 0,
            totalCount: 1,
            pctComplete: 0,
            words: [proposedWord],
          },
        ],
        queue: [proposedWord],
        leaderboard: [],
        globalLeaderboard: [],
        recentActivity: [],
      });
    }

    if (pathname === '/api/contributors/profile' && method === 'GET') {
      return sendJson(200, {
        ok: true,
        found: true,
        profile: {
          voterUid: anonUid,
          displayName: mock.state.displayName,
          verificationsCount: mock.state.counts.validations,
          proposalsCount: mock.state.counts.proposedFixes,
          rank: 3,
        },
      });
    }

    return route.continue();
  });
}

async function measureHeaderGeometry(page) {
  return page.evaluate(() => {
    const rectOf = (el) => {
      if (!el) return null;
      const st = window.getComputedStyle(el);
      if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0) return null;
      const r = el.getBoundingClientRect();
      if (r.width <= 0.5 || r.height <= 0.5) return null;
      return {
        top: Number(r.top.toFixed(1)),
        left: Number(r.left.toFixed(1)),
        right: Number(r.right.toFixed(1)),
        bottom: Number(r.bottom.toFixed(1)),
        width: Number(r.width.toFixed(1)),
        height: Number(r.height.toFixed(1)),
      };
    };

    const headerEl = document.querySelector('.app-header');
    const brandEl = document.querySelector('.brand-group');
    const navEl = document.querySelector('.view-switcher');
    const controlsEl = document.querySelector('.header-controls');
    const searchEl = document.querySelector('[data-testid="unified-search-container"]');
    const langEl = document.querySelector('[data-testid="lang-switcher"]');
    const feedbackEl = document.querySelector('[data-testid="header-feedback-btn"]');
    const pillEl = document.querySelector('[data-testid="web-profile-pill"]');
    const unreadBadgeEl = document.querySelector('[data-testid="profile-unread-badge"]');

    return {
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      overflowX: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
      introCount: document.querySelectorAll('[data-testid="header-intro-btn"]').length,
      bellCount: document.querySelectorAll('[data-testid="web-notifications-bell"]').length,
      header: rectOf(headerEl),
      brand: rectOf(brandEl),
      nav: rectOf(navEl),
      controls: rectOf(controlsEl),
      search: rectOf(searchEl),
      lang: rectOf(langEl),
      feedbackBtn: rectOf(feedbackEl),
      profilePill: rectOf(pillEl),
      unreadBadge: rectOf(unreadBadgeEl),
      feedbackBtnText: feedbackEl?.textContent?.trim() || '',
      profilePillText: pillEl?.textContent?.trim() || '',
      unreadBadgeText: unreadBadgeEl?.textContent?.trim() || '',
    };
  });
}

async function runViewportSuite(browser, baseUrl, vp, screenshotsDir) {
  const ctx = await browser.newContext({
    viewport: { width: vp.vw, height: vp.vh },
    deviceScaleFactor: 1,
  });
  await ctx.addInitScript(() => {
    window.localStorage.setItem('sb.lang', 'en');
  });

  const page = await ctx.newPage();
  const { pageErrors, consoleErrors } = attachErrorListeners(page);
  const mock = createOpsMockState();
  await installOpsMockRoutes(page, mock);

  const checks = [];
  const recordCheck = (name, passed, detail) => {
    checks.push({ name, passed, detail });
  };

  const t0 = Date.now();
  const logStep = (msg) => {
    const dt = ((Date.now() - t0) / 1000).toFixed(1);
    console.log(`[${vp.name} +${dt}s] ${msg}`);
  };

  try {
    // 1. Home Launch + Zero Login Wall + Header Slop Audit
    logStep('goto /');
    await page.goto(`${baseUrl}/`, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForSelector('.app-header', { state: 'visible', timeout: 90000 });
    await page.waitForSelector('[data-testid="header-feedback-btn"]', { state: 'visible', timeout: 90000 });
    await page.waitForSelector('[data-testid="web-profile-pill"]', { state: 'visible', timeout: 90000 });
    await page.waitForSelector('[data-testid="profile-unread-badge"]', { state: 'visible', timeout: 90000 });
    await page.waitForTimeout(300);

    const launchPromptCount = await page.locator('[data-testid="optional-login-prompt"]').count();
    recordCheck(
      'zero_login_wall_launch',
      launchPromptCount === 0,
      `optional-login-prompt count=${launchPromptCount}`,
    );

    const orientOverlay = page.locator('[data-testid="web-orientation-overlay"]');
    if (await orientOverlay.isVisible().catch(() => false)) {
      await page.locator('[data-testid="web-orient-skip-btn"]').click({ timeout: 30000 });
      await orientOverlay.waitFor({ state: 'detached', timeout: 25000 });
      await page.waitForTimeout(220);
    }

    const hdr = await measureHeaderGeometry(page);
    const headerIssues = [];
    if (hdr.overflowX > 0) headerIssues.push(`overflowX=${hdr.overflowX}px`);
    if (hdr.introCount !== 0) headerIssues.push(`header-intro-btn should be removed, found ${hdr.introCount}`);
    if (hdr.bellCount !== 0) headerIssues.push(`web-notifications-bell should be removed, found ${hdr.bellCount}`);
    if (!hdr.header) headerIssues.push('header missing');
    else if (vp.isDesktop && hdr.header.height > 80) {
      headerIssues.push(`desktop header height=${hdr.header.height}px > 80px`);
    }
    if (!hdr.feedbackBtn) {
      headerIssues.push('header-feedback-btn not visible');
    } else {
      if (hdr.feedbackBtn.left < 0 || hdr.feedbackBtn.right > vp.vw) {
        headerIssues.push(`header-feedback-btn clipped horizontally (${hdr.feedbackBtn.left}..${hdr.feedbackBtn.right} vs 0..${vp.vw})`);
      }
      if (hdr.header && hdr.feedbackBtn.bottom > hdr.header.bottom + 2) {
        headerIssues.push(`header-feedback-btn overflows header bottom`);
      }
    }
    if (!hdr.profilePill) {
      headerIssues.push('web-profile-pill not visible');
    } else {
      if (hdr.profilePill.left < 0 || hdr.profilePill.right > vp.vw) {
        headerIssues.push(`web-profile-pill clipped horizontally (${hdr.profilePill.left}..${hdr.profilePill.right} vs 0..${vp.vw})`);
      }
      if (hdr.header && hdr.profilePill.bottom > hdr.header.bottom + 2) {
        headerIssues.push(`web-profile-pill overflows header bottom`);
      }
    }
    if (hdr.profilePill && hdr.feedbackBtn && rectsOverlap(hdr.profilePill, hdr.feedbackBtn, 1)) {
      headerIssues.push('web-profile-pill overlaps header-feedback-btn');
    }
    if (hdr.profilePill && hdr.lang && rectsOverlap(hdr.profilePill, hdr.lang, 1)) {
      headerIssues.push('web-profile-pill overlaps lang-switcher');
    }
    if (hdr.profilePill && hdr.search && rectsOverlap(hdr.profilePill, hdr.search, 1)) {
      headerIssues.push('web-profile-pill overlaps unified-search');
    }
    if (vp.isDesktop && hdr.brand && hdr.nav && rectsOverlap(hdr.brand, hdr.nav, 1)) {
      headerIssues.push('brand overlaps view-switcher');
    }
    if (vp.isDesktop && hdr.nav && hdr.controls && rectsOverlap(hdr.nav, hdr.controls, 1)) {
      headerIssues.push('view-switcher overlaps header-controls');
    }
    if (!hdr.unreadBadge || hdr.unreadBadgeText !== '2') {
      headerIssues.push(`expected profile unread badge "2", got "${hdr.unreadBadgeText}"`);
    }

    recordCheck(
      'header_slop_audit',
      headerIssues.length === 0,
      headerIssues.length === 0
        ? `headerH=${hdr.header?.height}px overflowX=${hdr.overflowX}px feedback="${hdr.feedbackBtnText}" pill="${hdr.profilePillText}" badge="${hdr.unreadBadgeText}"`
        : headerIssues.join('; '),
    );

    if (screenshotsDir && vp.vw === 1440) {
      logStep('screenshot header');
      await page.screenshot({ path: path.join(screenshotsDir, 'web-qa-new-header-1440.png') });
    }

    // 2. Unified Search + Reading Scripture (Zero Login Wall)
    logStep('unified search');
    const searchInput = page.locator('[data-testid="unified-search-input"]');
    await searchInput.click({ timeout: 60000 });
    await searchInput.fill('Matthew 1:1', { timeout: 30000 });
    await page.waitForSelector('[data-testid="unified-search-dropdown"]', { state: 'visible', timeout: 45000 });
    await page.waitForSelector('[data-testid="unified-result-passage"]', { state: 'visible', timeout: 45000 });

    const searchPromptCount = await page.locator('[data-testid="optional-login-prompt"]').count();
    recordCheck(
      'unified_search_zero_login_wall',
      searchPromptCount === 0,
      `dropdown visible, optional-login-prompt count=${searchPromptCount}`,
    );

    logStep('click unified-result-passage');
    await page.locator('[data-testid="unified-result-passage"]').first().click({ timeout: 30000 });
    await page.waitForSelector('[data-testid="book-verse-view"], [data-testid="book-read-view"]', {
      state: 'visible',
      timeout: 45000,
    });
    await page.waitForTimeout(250);

    const readingCheck = await page.evaluate(() => ({
      promptCount: document.querySelectorAll('[data-testid="optional-login-prompt"]').length,
      overflowX: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
      hasVerseText:
        (document.querySelector('[data-testid="book-verse-view"], [data-testid="book-read-view"]')?.textContent?.trim().length || 0) > 40,
    }));
    recordCheck(
      'reading_scripture_zero_login_wall',
      readingCheck.promptCount === 0 && readingCheck.hasVerseText && readingCheck.overflowX === 0,
      `promptCount=${readingCheck.promptCount} hasVerseText=${readingCheck.hasVerseText} overflowX=${readingCheck.overflowX}px`,
    );

    // 3. Codex Reader (Zero Login Wall)
    logStep('codex reader');
    await page.goto(`${baseUrl}/?codex=codex-vaticanus&folio=p.1235`, {
      waitUntil: 'domcontentloaded',
      timeout: 60000,
    });
    await page.waitForSelector('[data-testid="codex-reader-view"]', { state: 'visible', timeout: 45000 });
    await page.waitForFunction(
      () => {
        const img = document.querySelector('[data-testid="codex-canvas"] img.codex-folio-img');
        return Boolean(img && img.complete && img.naturalWidth > 0 && document.querySelectorAll('.codex-word-box').length >= 1);
      },
      { timeout: 45000 },
    );
    await page.waitForTimeout(250);

    const codexCheck = await page.evaluate(() => ({
      promptCount: document.querySelectorAll('[data-testid="optional-login-prompt"]').length,
      overflowX: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
      wordBoxCount: document.querySelectorAll('.codex-word-box').length,
    }));
    recordCheck(
      'codex_reader_zero_login_wall',
      codexCheck.promptCount === 0 && codexCheck.wordBoxCount >= 1 && codexCheck.overflowX === 0,
      `promptCount=${codexCheck.promptCount} wordBoxCount=${codexCheck.wordBoxCount} overflowX=${codexCheck.overflowX}px`,
    );

    // Return home for First-Time-Only Optional Login Prompt and Consolidated Profile + Notifications Drawer
    logStep('return home for feedback/profile');
    await page.goto(`${baseUrl}/`, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForSelector('[data-testid="header-feedback-btn"]', { state: 'visible', timeout: 90000 });
    await page.waitForSelector('[data-testid="profile-unread-badge"]', { state: 'visible', timeout: 90000 });
    const tableBtn = page.locator('[data-testid="explore-mode-table"]');
    if (await tableBtn.isVisible().catch(() => false)) {
      await tableBtn.click({ timeout: 60000 });
      await page.waitForTimeout(220);
    }
    await page.waitForTimeout(200);

    // 4. First-Time-Only Optional Login Prompt via header-feedback-btn
    logStep('first header-feedback-btn click');
    await page.locator('[data-testid="header-feedback-btn"]').click();
    await page.waitForSelector('[data-testid="optional-login-prompt"]', { state: 'visible', timeout: 10000 });
    await waitForSettledAnimation(page, '[data-testid="optional-login-prompt"]');

    const modalAudit = await page.evaluate(() => {
      const el = document.querySelector('[data-testid="optional-login-prompt"]');
      const card = el?.querySelector('.eh-modal-card');
      const cardRect = card?.getBoundingClientRect();
      const text = el?.textContent || '';
      return {
        visible: Boolean(el && cardRect && cardRect.width > 0),
        hasOptionalCopy: /Sign in \(Optional\)/i.test(text) && /always optional/i.test(text),
        hasGoogle: Boolean(el?.querySelector('[data-testid="auth-oauth-google-btn"]')),
        hasGithub: Boolean(el?.querySelector('[data-testid="auth-oauth-github-btn"]')),
        hasEmail: Boolean(
          el?.querySelector('[data-testid="auth-magic-email-input"]') &&
            el?.querySelector('[data-testid="auth-magic-submit-btn"]'),
        ),
        hasContinueGuest: Boolean(el?.querySelector('[data-testid="auth-continue-guest-btn"]')),
        overflowX: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
        fitsViewport: Boolean(
          cardRect &&
            cardRect.left >= 0 &&
            cardRect.right <= window.innerWidth + 1 &&
            cardRect.top >= 0 &&
            cardRect.bottom <= window.innerHeight + 1,
        ),
      };
    });

    recordCheck(
      'optional_login_prompt_first_time',
      modalAudit.visible &&
        modalAudit.hasOptionalCopy &&
        modalAudit.hasGoogle &&
        modalAudit.hasGithub &&
        modalAudit.hasEmail &&
        modalAudit.hasContinueGuest &&
        modalAudit.overflowX === 0 &&
        modalAudit.fitsViewport,
      JSON.stringify(modalAudit),
    );

    // Click "Continue without signing in" -> dismisses modal AND immediately opens Feedback Composer
    logStep('continue guest -> feedback');
    await page.locator('[data-testid="auth-continue-guest-btn"]').click();
    await page.waitForSelector('[data-testid="optional-login-prompt"]', { state: 'detached', timeout: 25000 });
    await page.waitForSelector('[data-testid="feedback-text-input"]', { state: 'visible', timeout: 25000 });

    recordCheck(
      'continue_guest_opens_feedback_immediately',
      true,
      'optional-login-prompt dismissed and Feedback Composer opened with zero dead-end',
    );

    // Close Feedback Composer
    await page.locator('button[aria-label="Close feedback studio"]').click();
    await page.waitForSelector('[data-testid="feedback-text-input"]', { state: 'detached', timeout: 25000 });
    await page.waitForSelector('[data-testid="header-feedback-btn"]', { state: 'visible', timeout: 25000 });

    // Click header-feedback-btn a 2nd time -> MUST NOT show OptionalLoginPrompt again
    logStep('second header-feedback-btn click');
    await page.locator('[data-testid="header-feedback-btn"]').click();
    await page.waitForSelector('[data-testid="feedback-text-input"]', { state: 'visible', timeout: 25000 });
    const secondPromptCount = await page.locator('[data-testid="optional-login-prompt"]').count();

    recordCheck(
      'optional_login_never_shown_second_time',
      secondPromptCount === 0,
      `second feedback open optional-login-prompt count=${secondPromptCount}`,
    );

    await page.locator('button[aria-label="Close feedback studio"]').click();
    await page.waitForSelector('[data-testid="feedback-text-input"]', { state: 'detached', timeout: 25000 });

    // 5. Consolidated Engagement Profile Drawer (Explorer/Tier bar + Embedded Notifications + Leaderboard)
    logStep('profile drawer with embedded notifications');
    await page.locator('[data-testid="web-profile-pill"]').click();
    await page.waitForSelector('[data-testid="engagement-profile-drawer"]', { state: 'visible', timeout: 10000 });
    await page.waitForSelector('[data-testid="profile-notifications-section"]', { state: 'visible', timeout: 10000 });
    await page.waitForSelector('[data-testid="notification-item-notif-mapping-accepted-1"]', {
      state: 'visible',
      timeout: 10000,
    });
    await page.waitForSelector('[data-testid="notification-item-notif-feedback-acted-1"]', {
      state: 'visible',
      timeout: 10000,
    });
    await waitForSettledAnimation(page, '[data-testid="engagement-profile-drawer"]');

    const profileNotifAudit = await page.evaluate(() => {
      const drawer = document.querySelector('[data-testid="engagement-profile-drawer"] .eh-drawer');
      const rect = drawer?.getBoundingClientRect();
      const text = drawer?.textContent || '';
      const ladderText = drawer?.querySelector('.eh-ladder-list')?.textContent || '';
      const requiredTiers = ['Explorer', 'Witness', 'Scribe', 'Steward', 'Co-Creator'];
      const missingTiers = requiredTiers.filter((t) => !ladderText.includes(t));
      const checklistItems = drawer?.querySelectorAll('.eh-checklist .eh-check-item').length || 0;
      const journeyTabSelected =
        drawer?.querySelector('[data-testid="engagement-tab-journey"]')?.getAttribute('aria-selected') === 'true';
      const notifSection = drawer?.querySelector('[data-testid="profile-notifications-section"]');
      const notifText = notifSection?.textContent || '';

      return {
        journeyTabSelected,
        hasTierChip: /Tier\s+3\s*·\s*Scribe/i.test(text),
        missingTiers,
        checklistItems,
        hasNotificationsSection: Boolean(notifSection),
        hasMappingAcceptedXp: /\+50\s*XP/i.test(notifText),
        hasFeedbackActedOnCoCreator: /\+100\s*XP/i.test(notifText) && /Co-Creator/i.test(notifText),
        unreadCardCount: notifSection?.querySelectorAll('.eh-notif-card.is-unread').length || 0,
        hasOpenImprovementsBtn: Boolean(drawer?.querySelector('[data-testid="profile-open-improvements-btn"]')),
        overflowX: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
        fitsViewport: Boolean(
          rect &&
            rect.left >= -1 &&
            rect.right <= window.innerWidth + 1 &&
            rect.top >= -1 &&
            rect.bottom <= window.innerHeight + 1,
        ),
      };
    });

    if (screenshotsDir && vp.vw === 1440) {
      await page.screenshot({ path: path.join(screenshotsDir, 'web-qa-profile-notifs-1440.png') });
    }
    if (screenshotsDir && vp.vw === 375) {
      await page.screenshot({ path: path.join(screenshotsDir, 'web-qa-mobile-375.png') });
    }

    await page.locator('[data-testid="notifications-mark-all-read"]').click();
    await page.waitForFunction(
      () =>
        document.querySelectorAll('[data-testid="profile-unread-badge"]').length === 0 &&
        document.querySelectorAll('.eh-notif-card.is-unread').length === 0,
      { timeout: 10000 },
    );

    recordCheck(
      'profile_drawer_tier_and_embedded_notifications',
      profileNotifAudit.journeyTabSelected &&
        profileNotifAudit.hasTierChip &&
        profileNotifAudit.missingTiers.length === 0 &&
        profileNotifAudit.checklistItems >= 6 &&
        profileNotifAudit.hasNotificationsSection &&
        profileNotifAudit.hasMappingAcceptedXp &&
        profileNotifAudit.hasFeedbackActedOnCoCreator &&
        profileNotifAudit.unreadCardCount === 2 &&
        profileNotifAudit.hasOpenImprovementsBtn &&
        profileNotifAudit.overflowX === 0 &&
        profileNotifAudit.fitsViewport &&
        mock.state.recordedRequests.markAllReadCalls >= 1,
      JSON.stringify(profileNotifAudit),
    );

    // Switch to Leaderboard tab
    logStep('leaderboard tab');
    await page.locator('[data-testid="engagement-tab-leaderboard"]').click();
    await page.waitForSelector('[data-testid="leaderboard-optin-toggle"]', { state: 'visible', timeout: 10000 });
    await page.waitForSelector('.eh-board-list', { state: 'visible', timeout: 10000 });
    await page.waitForFunction(
      () => document.querySelectorAll('.eh-board-row').length === 5,
      { timeout: 10000 },
    );
    await waitForSettledAnimation(page, '[data-testid="engagement-profile-drawer"]');

    const beforeToggleChecked = await page
      .locator('[data-testid="leaderboard-optin-toggle"]')
      .getAttribute('aria-checked');
    const privateStandingVisible = await page
      .locator('[data-testid="leaderboard-private-standing"]')
      .isVisible();

    const boardAuditBefore = await page.evaluate(() => {
      const drawer = document.querySelector('[data-testid="engagement-profile-drawer"] .eh-drawer');
      const rect = drawer?.getBoundingClientRect();
      const text = drawer?.textContent || '';
      const rows = Array.from(drawer?.querySelectorAll('.eh-board-row') || []);
      const anonPills = drawer?.querySelectorAll('[data-testid="leaderboard-anon-pill"]').length || 0;
      const selfRows = drawer?.querySelectorAll('.eh-board-row.is-self') || [];
      const selfPills = drawer?.querySelectorAll('[data-testid="leaderboard-self-pill"]').length || 0;
      const countBadge =
        drawer?.querySelector('[data-testid="leaderboard-count-badge"]')?.textContent?.trim() || '';
      return {
        rowCount: rows.length,
        anonPills,
        selfRowCount: selfRows.length,
        selfPills,
        selfHasAnonBefore: Boolean(
          selfRows[0]?.querySelector('[data-testid="leaderboard-anon-pill"]'),
        ),
        countBadge,
        hasToggleCopy: /Off by default\.\s*When off, you still appear on the shared leaderboard under an anonymous placeholder\./i.test(
          text,
        ),
        hasYourStandingAnonHeader: /Your Standing \(Anonymous on Board\)/i.test(text),
        hasCommunityHeader: /Community Leaderboard/i.test(text),
        hasCombinedSubtitle: /Desktop & Mobile combined · Private members appear anonymously/i.test(
          text,
        ),
        hasNamedUsers: text.includes('Elena Vance') && text.includes('Marcus K.'),
        hasAnonymousPlaceholders:
          text.includes('Anonymous Scribe #853') && text.includes('Anonymous Witness #482'),
        hasUndefinedText: /\bundefined\b/i.test(text) || /\bNaN\b/.test(text),
        overflowX: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
        fitsViewport: Boolean(
          rect &&
            rect.left >= -1 &&
            rect.right <= window.innerWidth + 1 &&
            rect.top >= -1 &&
            rect.bottom <= window.innerHeight + 1,
        ),
      };
    });

    await page.locator('[data-testid="leaderboard-optin-toggle"]').click();
    await page.waitForFunction(
      () => {
        const toggleOn =
          document.querySelector('[data-testid="leaderboard-optin-toggle"]')?.getAttribute('aria-checked') ===
          'true';
        const standingGone = !document.querySelector('[data-testid="leaderboard-private-standing"]');
        const selfRow = document.querySelector('.eh-board-row.is-self');
        const selfShowsName = Boolean(
          selfRow &&
            (selfRow.textContent || '').includes('Scholar Miriam') &&
            !selfRow.querySelector('[data-testid="leaderboard-anon-pill"]'),
        );
        return toggleOn && standingGone && selfShowsName;
      },
      { timeout: 10000 },
    );

    const patchSent = mock.state.recordedRequests.profilePatches.some(
      (p) => p && p.showOnLeaderboard === true,
    );
    const afterToggleAudit = await page.evaluate(() => {
      const drawer = document.querySelector('[data-testid="engagement-profile-drawer"] .eh-drawer');
      const text = drawer?.textContent || '';
      const selfRows = drawer?.querySelectorAll('.eh-board-row.is-self') || [];
      return {
        selfInBoard: selfRows.length,
        anonPillsAfter: drawer?.querySelectorAll('[data-testid="leaderboard-anon-pill"]').length || 0,
        hasUndefinedAfter: /\bundefined\b/i.test(text) || /\bNaN\b/.test(text),
        overflowX: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
      };
    });

    recordCheck(
      'engagement_drawer_leaderboard_optin',
      beforeToggleChecked === 'false' &&
        privateStandingVisible &&
        boardAuditBefore.rowCount === 5 &&
        boardAuditBefore.anonPills === 3 &&
        boardAuditBefore.selfRowCount === 1 &&
        boardAuditBefore.selfPills === 1 &&
        boardAuditBefore.selfHasAnonBefore &&
        boardAuditBefore.countBadge === '5 ranked' &&
        boardAuditBefore.hasToggleCopy &&
        boardAuditBefore.hasYourStandingAnonHeader &&
        boardAuditBefore.hasCommunityHeader &&
        boardAuditBefore.hasCombinedSubtitle &&
        boardAuditBefore.hasNamedUsers &&
        boardAuditBefore.hasAnonymousPlaceholders &&
        !boardAuditBefore.hasUndefinedText &&
        boardAuditBefore.overflowX === 0 &&
        boardAuditBefore.fitsViewport &&
        patchSent &&
        afterToggleAudit.selfInBoard === 1 &&
        afterToggleAudit.anonPillsAfter === 2 &&
        !afterToggleAudit.hasUndefinedAfter &&
        afterToggleAudit.overflowX === 0,
      JSON.stringify({
        beforeToggleChecked,
        privateStandingVisible,
        boardAuditBefore,
        patchSent,
        afterToggleAudit,
      }),
    );

    // Escape closes Engagement Profile Drawer cleanly
    await page.keyboard.press('Escape');
    await page.waitForSelector('[data-testid="engagement-profile-drawer"]', {
      state: 'detached',
      timeout: 8000,
    });
    recordCheck('engagement_drawer_escape_close', true, 'Escape dismissed engagement-profile-drawer');

    // 6. ?improvements=1&item=commit:web:8ba40a6 Deep Link -> Opens CampaignHub directly on App Improvements tab
    logStep('?improvements=1&item=commit:web:8ba40a6 deep link');
    await page.goto(`${baseUrl}/?improvements=1&item=commit:web:8ba40a6`, {
      waitUntil: 'domcontentloaded',
      timeout: 90000,
    });
    await page.waitForSelector('[data-testid="campaign-hub"]', { state: 'visible', timeout: 25000 });
    await page.waitForSelector('[data-testid="ch-tab-improvements"]', { state: 'visible', timeout: 25000 });
    await page.waitForSelector('[data-testid="improvements-feed-panel"]', { state: 'visible', timeout: 25000 });
    await page.waitForSelector('[data-testid="feed-item-card"][data-item-id="commit:web:8ba40a6"]', {
      state: 'visible',
      timeout: 25000,
    });
    await page.waitForTimeout(350);

    const improvementsAudit = await page.evaluate(() => {
      const tabs = Array.from(document.querySelectorAll('[data-testid="ch-tabs"] .ch-tab-btn'));
      const tabIds = tabs.map((el) => el.getAttribute('data-testid'));
      const stewardsIdx = tabIds.indexOf('ch-tab-stewards');
      const impIdx = tabIds.indexOf('ch-tab-improvements');
      const impTabActive = document
        .querySelector('[data-testid="ch-tab-improvements"]')
        ?.classList.contains('is-active');

      const panel = document.querySelector('[data-testid="improvements-feed-panel"]');
      const panelText = panel?.textContent || '';
      const highlightedCard = document.querySelector(
        '[data-testid="feed-item-card"][data-item-id="commit:web:8ba40a6"]',
      );
      const githubHref =
        highlightedCard?.querySelector('[data-testid="feed-github-link"]')?.getAttribute('href') || '';
      const hasLinkedBadge = Boolean(
        highlightedCard?.querySelector('[data-testid="feed-linked-badge"]'),
      );
      const hasCopyBtn = Boolean(
        highlightedCard?.querySelector('[data-testid="feed-copy-link-btn"]'),
      );

      return {
        isNextToStewards: stewardsIdx >= 0 && impIdx === stewardsIdx + 1,
        impTabActive: Boolean(impTabActive),
        cardCount: panel?.querySelectorAll('[data-testid="feed-item-card"]').length || 0,
        verifiedStat: panel?.querySelector('[data-testid="feed-stat-verified"]')?.textContent?.trim(),
        proposedStat: panel?.querySelector('[data-testid="feed-stat-proposed"]')?.textContent?.trim(),
        shippedStat: panel?.querySelector('[data-testid="feed-stat-shipped"]')?.textContent?.trim(),
        isHighlightedClass: Boolean(highlightedCard?.classList.contains('is-highlighted')),
        hasLinkedBadge,
        hasCopyBtn,
        githubHref,
        hasPublicAuthor: panelText.includes('Elena Vance'),
        hasCommunityFallback: panelText.includes('Community Contributor'),
        leaksPrivateName: panelText.includes('Hidden Scholar'),
        overflowX: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
      };
    });

    if (screenshotsDir && vp.vw === 1440) {
      await page.screenshot({ path: path.join(screenshotsDir, 'web-qa-campaign-improvements-1440.png') });
    }
    if (screenshotsDir && vp.vw === 375) {
      await page.screenshot({ path: path.join(screenshotsDir, 'web-qa-campaign-improvements-375.png') });
    }

    // Test Copy Link button on highlighted item
    const copyBtn = page
      .locator('[data-testid="feed-item-card"][data-item-id="commit:web:8ba40a6"] [data-testid="feed-copy-link-btn"]');
    await copyBtn.click();
    await page.waitForFunction(
      () =>
        /Copied!/i.test(
          document.querySelector(
            '[data-testid="feed-item-card"][data-item-id="commit:web:8ba40a6"] [data-testid="feed-copy-link-btn"]',
          )?.textContent || '',
        ),
      { timeout: 5000 },
    );
    const copiedLabel = (await copyBtn.textContent())?.trim() || '';

    // Test switching filters: In-App Improvements (4) -> Verse Mappings (2) -> Needs 2nd Witness (1) -> All (6)
    await page.locator('[data-testid="feed-filter-app"]').click();
    await page.waitForFunction(
      () => document.querySelectorAll('[data-testid="feed-item-card"]').length === 4,
      { timeout: 8000 },
    );
    const appCount = await page.locator('[data-testid="feed-item-card"]').count();

    await page.locator('[data-testid="feed-filter-mappings"]').click();
    await page.waitForFunction(
      () => document.querySelectorAll('[data-testid="feed-item-card"]').length === 2,
      { timeout: 8000 },
    );
    const mappingsCount = await page.locator('[data-testid="feed-item-card"]').count();

    await page.locator('[data-testid="feed-filter-needs_review"]').click();
    await page.waitForFunction(
      () => document.querySelectorAll('[data-testid="feed-item-card"]').length === 1,
      { timeout: 8000 },
    );
    const needsReviewCount = await page.locator('[data-testid="feed-item-card"]').count();

    await page.locator('[data-testid="feed-filter-all"]').click();
    await page.waitForFunction(
      () => document.querySelectorAll('[data-testid="feed-item-card"]').length === 6,
      { timeout: 8000 },
    );

    // Test Sort selector: Most Liked puts PR #15 (15 likes) first; Needs Review First puts val:matt-1-1-biblos first
    await page.locator('[data-testid="feed-sort-select"]').selectOption('most_liked');
    await page.waitForFunction(
      () =>
        document.querySelector('[data-testid="feed-item-card"]')?.getAttribute('data-item-id') ===
        'pr:web:15',
      { timeout: 8000 },
    );
    const firstMostLikedId = await page
      .locator('[data-testid="feed-item-card"]')
      .first()
      .getAttribute('data-item-id');

    await page.locator('[data-testid="feed-sort-select"]').selectOption('needs_review');
    await page.waitForFunction(
      () =>
        document.querySelector('[data-testid="feed-item-card"]')?.getAttribute('data-item-id') ===
        'val:matt-1-1-biblos',
      { timeout: 8000 },
    );
    const firstNeedsReviewId = await page
      .locator('[data-testid="feed-item-card"]')
      .first()
      .getAttribute('data-item-id');

    // Like val:matt-1-1-biblos -> verify count increments (4 -> 5) and nudge appears
    const witnessCard = page.locator('[data-testid="feed-item-card"][data-item-id="val:matt-1-1-biblos"]');
    const witnessLikeBtn = witnessCard.locator('[data-testid="feed-like-btn"]');
    const likeBeforeText = (await witnessLikeBtn.textContent()) || '';
    await witnessLikeBtn.click();
    await page.waitForSelector('[data-testid="feed-like-review-nudge"]', { state: 'visible', timeout: 8000 });
    const likeAfterPressed = await witnessLikeBtn.getAttribute('aria-pressed');
    const likeAfterText = (await witnessLikeBtn.textContent()) || '';
    const nudgeText = (await page.locator('[data-testid="feed-like-review-nudge"]').textContent()) || '';

    recordCheck(
      'campaign_hub_app_improvements_tab_highlight_filter_sort',
      improvementsAudit.isNextToStewards &&
        improvementsAudit.impTabActive &&
        improvementsAudit.cardCount === 6 &&
        improvementsAudit.verifiedStat === '142' &&
        improvementsAudit.proposedStat === '9' &&
        improvementsAudit.shippedStat === '22' &&
        improvementsAudit.isHighlightedClass &&
        improvementsAudit.hasLinkedBadge &&
        improvementsAudit.hasCopyBtn &&
        improvementsAudit.githubHref === 'https://github.com/joeyspinny/SOURCES-Bible-Web/commit/8ba40a6' &&
        improvementsAudit.hasPublicAuthor &&
        improvementsAudit.hasCommunityFallback &&
        !improvementsAudit.leaksPrivateName &&
        improvementsAudit.overflowX === 0 &&
        /Copied!/i.test(copiedLabel) &&
        appCount === 4 &&
        mappingsCount === 2 &&
        needsReviewCount === 1 &&
        firstMostLikedId === 'pr:web:15' &&
        firstNeedsReviewId === 'val:matt-1-1-biblos' &&
        likeAfterPressed === 'true' &&
        likeBeforeText.includes('4') &&
        likeAfterText.includes('5') &&
        /2nd-witness review/i.test(nudgeText) &&
        mock.state.recordedRequests.feedLikes.length >= 1,
      JSON.stringify({
        improvementsAudit,
        copiedLabel,
        appCount,
        mappingsCount,
        needsReviewCount,
        firstMostLikedId,
        firstNeedsReviewId,
      }),
    );

    // 7. Clicking 2nd Witness Review -> Lands directly on Matthew 1:1 in VerseScrollFlowInspector (NOT CampaignHub)
    logStep('2nd witness review jump from App Improvements');
    await witnessCard.locator('[data-testid="feed-review-btn"]').click();
    await page.waitForSelector('[data-testid="book-verse-view"]', { state: 'visible', timeout: 25000 });
    await page.waitForSelector('[data-testid="vsf-pixels-section"]', { state: 'visible', timeout: 25000 });
    await page.waitForSelector('[data-testid="web-proposal-banner"]', { state: 'visible', timeout: 25000 });
    await page.waitForFunction(
      () => {
        const vatTab = document.querySelector('[data-testid="vsf-witness-tab-codex-vaticanus"]');
        const wordLabel = document.querySelector('[data-testid="web-validation-word-label"]');
        return (
          vatTab?.getAttribute('aria-selected') === 'true' &&
          /ΒΙΒΛΟΣ/i.test(wordLabel?.textContent || '')
        );
      },
      { timeout: 15000 },
    );

    const jumpAudit = await page.evaluate(() => {
      const refText = document.querySelector('.cbs-verse-slim-ref')?.textContent?.trim() || '';
      const wordText =
        document.querySelector('[data-testid="web-validation-word-label"]')?.textContent?.trim() || '';
      const vatSelected =
        document
          .querySelector('[data-testid="vsf-witness-tab-codex-vaticanus"]')
          ?.getAttribute('aria-selected') || '';
      const confirmVisible = Boolean(
        document.querySelector('[data-testid="web-confirm-proposal-btn"]'),
      );
      const adjustVisible = Boolean(
        document.querySelector('[data-testid="web-adjust-proposal-btn"]'),
      );
      const campaignHubCount = document.querySelectorAll('[data-testid="campaign-hub"]').length;
      return {
        refText,
        wordText,
        vatSelected,
        confirmVisible,
        adjustVisible,
        campaignHubCount,
        overflowX: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
      };
    });

    recordCheck(
      'feed_deep_link_and_second_witness_jump',
      jumpAudit.campaignHubCount === 0 &&
        /Matthew\s+1:1/i.test(jumpAudit.refText) &&
        jumpAudit.vatSelected === 'true' &&
        /ΒΙΒΛΟΣ/i.test(jumpAudit.wordText) &&
        jumpAudit.confirmVisible &&
        jumpAudit.adjustVisible &&
        jumpAudit.overflowX === 0,
      JSON.stringify(jumpAudit),
    );

    // 7b. Direct URL Load with ?book=isaiah&chapter=1&verse=5&ms=1qisa&wi=1&review=1
    logStep('direct URL deep link (?book=isaiah&chapter=1&verse=5&ms=1qisa&wi=1&review=1)');
    await page.goto(`${baseUrl}/?book=isaiah&chapter=1&verse=5&ms=1qisa&wi=1&review=1`, {
      waitUntil: 'domcontentloaded',
      timeout: 90000,
    });
    await page.waitForSelector('[data-testid="book-verse-view"]', { state: 'visible', timeout: 25000 });
    await page.waitForSelector('[data-testid="vsf-pixels-section"]', { state: 'visible', timeout: 25000 });
    await page.waitForSelector('[data-testid="web-proposal-banner"]', { state: 'visible', timeout: 25000 });
    await page.waitForFunction(
      () => {
        const dssTab = document.querySelector('[data-testid="vsf-witness-tab-1qisa-a"]');
        const wordLabel = document.querySelector('[data-testid="web-validation-word-label"]');
        return (
          dssTab?.getAttribute('aria-selected') === 'true' &&
          /מה/.test(wordLabel?.textContent || '')
        );
      },
      { timeout: 15000 },
    );

    const directUrlAudit = await page.evaluate(() => ({
      refText: document.querySelector('.cbs-verse-slim-ref')?.textContent?.trim() || '',
      wordText:
        document.querySelector('[data-testid="web-validation-word-label"]')?.textContent?.trim() || '',
      dssSelected:
        document.querySelector('[data-testid="vsf-witness-tab-1qisa-a"]')?.getAttribute('aria-selected') ||
        '',
      confirmVisible: Boolean(document.querySelector('[data-testid="web-confirm-proposal-btn"]')),
      adjustVisible: Boolean(document.querySelector('[data-testid="web-adjust-proposal-btn"]')),
      campaignHubCount: document.querySelectorAll('[data-testid="campaign-hub"]').length,
      overflowX: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
    }));

    recordCheck(
      'direct_url_exact_verse_ms_wi_deep_link',
      directUrlAudit.campaignHubCount === 0 &&
        /Isaiah\s+1:5/i.test(directUrlAudit.refText) &&
        directUrlAudit.dssSelected === 'true' &&
        /מה/.test(directUrlAudit.wordText) &&
        directUrlAudit.confirmVisible &&
        directUrlAudit.adjustVisible &&
        directUrlAudit.overflowX === 0,
      JSON.stringify(directUrlAudit),
    );

    // 7c. Default CampaignHub uses community-second-witness (zero Advent/Nativity holiday copy)
    logStep('default CampaignHub zero holiday copy');
    await page.locator('[data-testid="web-nav-campaigns"]').click();
    await page.waitForSelector('[data-testid="campaign-hub"]', { state: 'visible', timeout: 25000 });
    await page.waitForSelector('[data-testid="ch-verse-ref"]', { state: 'visible', timeout: 25000 });

    const campaignAudit = await page.evaluate(() => {
      const hub = document.querySelector('[data-testid="campaign-hub"]');
      const text = hub?.textContent || '';
      return {
        hasHolidayCopy: /Advent\s*&\s*Nativity|Advent\s*·\s*Dec\s*2026/i.test(text),
        hasCommunityTitle: /Approve Proposed Mappings/i.test(text),
        hasConfirmProposalBtn: Boolean(
          document.querySelector('[data-testid="ch-confirm-proposal-btn"]'),
        ),
        overflowX: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
      };
    });

    recordCheck(
      'default_campaign_community_second_witness_no_holiday',
      !campaignAudit.hasHolidayCopy &&
        campaignAudit.hasCommunityTitle &&
        campaignAudit.hasConfirmProposalBtn &&
        campaignAudit.overflowX === 0,
      JSON.stringify(campaignAudit),
    );

    // 8. Zero JS page errors & zero console errors
    recordCheck(
      'zero_page_and_console_errors',
      pageErrors.length === 0 && consoleErrors.length === 0,
      `pageErrors=${pageErrors.length} consoleErrors=${consoleErrors.length}${
        pageErrors.length ? ` | pageErrors=${JSON.stringify(pageErrors)}` : ''
      }${consoleErrors.length ? ` | consoleErrors=${JSON.stringify(consoleErrors)}` : ''}`,
    );
    logStep('done');
  } catch (err) {
    const msg = err instanceof Error ? err.stack || err.message : String(err);
    console.error(`[${vp.name} EXCEPTION]`, msg);
    recordCheck('unexpected_runtime_exception', false, msg);
  } finally {
    await ctx.close();
  }

  return {
    viewport: `${vp.vw}x${vp.vh}`,
    name: vp.name,
    passed: checks.every((c) => c.passed),
    checks,
  };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  fs.mkdirSync(opts.screenshotsDir, { recursive: true });

  const pw = await loadPlaywright();
  const executablePath = findChromiumExecutable();
  const { server, baseUrl } = await startStaticServer(opts.distDir);

  let browser;
  try {
    browser = await pw.chromium.launch({
      headless: true,
      ...(executablePath ? { executablePath } : {}),
    });

    const results = [];
    for (const vp of VIEWPORTS) {
      const res = await runViewportSuite(browser, baseUrl, vp, opts.screenshotsDir);
      results.push(res);
    }

    const summary = {
      ok: results.every((r) => r.passed),
      distDir: opts.distDir,
      screenshotsDir: opts.screenshotsDir,
      results,
    };

    if (opts.jsonOut) {
      fs.mkdirSync(path.dirname(opts.jsonOut), { recursive: true });
      fs.writeFileSync(opts.jsonOut, JSON.stringify(summary, null, 2));
    }

    console.log('\n=== Wave 3 Web Engagement QA Matrix ===');
    for (const res of results) {
      console.log(`\n[${res.passed ? 'PASS' : 'FAIL'}] ${res.name} (${res.viewport})`);
      for (const chk of res.checks) {
        console.log(`  ${chk.passed ? '✓' : '✗'} ${chk.name}: ${chk.detail}`);
      }
    }

    const expectedShots = [
      'web-qa-new-header-1440.png',
      'web-qa-profile-notifs-1440.png',
      'web-qa-campaign-improvements-1440.png',
      'web-qa-campaign-improvements-375.png',
      'web-qa-mobile-375.png',
    ];
    console.log('\nScreenshots:');
    for (const f of expectedShots) {
      const p = path.join(opts.screenshotsDir, f);
      console.log(`  ${fs.existsSync(p) ? '✓' : '✗'} ${p}`);
    }

    if (!summary.ok) {
      process.exitCode = 1;
    }
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
    await stopStaticServer(server);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
