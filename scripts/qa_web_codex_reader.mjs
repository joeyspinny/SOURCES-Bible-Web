#!/usr/bin/env node
/**
 * Repeatable UX & Functional QA Gate Script for Web Source-First Continuous Codex Reader
 * (Vaticanus + Leningrad RTL + Sinaiticus + Journey A + Journey B + Responsive Mobile Fold)
 *
 * Usage:
 *   node scripts/qa_web_codex_reader.mjs
 *   node scripts/qa_web_codex_reader.mjs --dist=/path/to/dist --screenshots=/path/to/out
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
const DEFAULT_SCREENSHOTS = '/home/antigravity/scrollseek-cinematic/v2_qa';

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
    else if (arg.startsWith('--screenshots=')) opts.screenshotsDir = path.resolve(arg.slice('--screenshots='.length));
    else if (arg.startsWith('--json=')) opts.jsonOut = path.resolve(arg.slice('--json='.length));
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

function roundRect(r) {
  if (!r) return null;
  return {
    top: Number(r.top.toFixed(1)),
    left: Number(r.left.toFixed(1)),
    right: Number(r.right.toFixed(1)),
    bottom: Number(r.bottom.toFixed(1)),
    width: Number(r.width.toFixed(1)),
    height: Number(r.height.toFixed(1)),
  };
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

async function waitForCodexReaderReady(page, expectedFolio) {
  await page.waitForSelector('[data-testid="codex-reader-view"]', { state: 'visible', timeout: 25000 });
  await page.waitForSelector('[data-testid="codex-header"]', { state: 'visible', timeout: 15000 });
  await page.waitForSelector('[data-testid="codex-canvas"]', { state: 'visible', timeout: 15000 });
  await page.waitForSelector('[data-testid="codex-tray"]', { state: 'visible', timeout: 15000 });
  await page.waitForSelector('[data-testid="codex-flip-dock"]', { state: 'visible', timeout: 15000 });

  await page.waitForFunction(
    (expFolio) => {
      const img = document.querySelector('[data-testid="codex-canvas"] img.codex-folio-img');
      if (!img || !img.complete || img.naturalWidth <= 0) return false;
      const wordBoxCount = document.querySelectorAll('.codex-word-box').length;
      if (wordBoxCount < 1) return false;
      const script =
        document.querySelector('.codex-desktop-script, .codex-spotlight-script')?.textContent?.trim() || '';
      const eng = document.querySelector('.codex-passage-english-line')?.textContent?.trim() || '';
      if (!script || !eng) return false;
      if (expFolio) {
        const counter = document.querySelector('[data-testid="codex-folio-counter"]')?.textContent || '';
        if (!counter.includes(expFolio)) return false;
      }
      return true;
    },
    expectedFolio || null,
    { timeout: 25000 },
  );

  await page.waitForTimeout(420);
}

async function measureLayout(page, vw, vh) {
  return page.evaluate(({ vw, vh }) => {
    const rectOf = (el) => {
      if (!el) return null;
      const st = window.getComputedStyle(el);
      if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0) return null;
      const r = el.getBoundingClientRect();
      if (r.width <= 0.5 || r.height <= 0.5) return null;
      return { top: r.top, left: r.left, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
    };

    const headerEl = document.querySelector('[data-testid="codex-header"]');
    const canvasEl = document.querySelector('[data-testid="codex-canvas"]');
    const trayEl = document.querySelector('[data-testid="codex-tray"]');
    const spotlightEl = document.querySelector('[data-testid="codex-word-spotlight"]');
    const passageBodyEl = document.querySelector('[data-testid="codex-passage-body"]');
    const flipDockEl = document.querySelector('[data-testid="codex-flip-dock"]');
    const prevBtnEl = document.querySelector('[data-testid="codex-prev-btn"]');
    const nextBtnEl = document.querySelector('[data-testid="codex-next-btn"]');
    const fbEl = document.querySelector('[data-testid="feedback-open-btn"], .fb-trigger-btn');
    const imgEl = document.querySelector('[data-testid="codex-canvas"] img.codex-folio-img');
    const scriptEl = document.querySelector('.codex-desktop-script, .codex-spotlight-script');
    const phoneticEl = document.querySelector('.codex-spotlight-phonetic');
    const glossEl = document.querySelector('.codex-spotlight-gloss');
    const passageEnglishEl = document.querySelector('.codex-passage-english-line');

    return {
      vw,
      vh,
      scrollY: window.scrollY,
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      overflowX: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
      codexId: document.querySelector('[data-testid="codex-reader-view"]')?.getAttribute('data-codex-id') || null,
      header: rectOf(headerEl),
      canvas: rectOf(canvasEl),
      tray: rectOf(trayEl),
      spotlight: rectOf(spotlightEl),
      passageBody: rectOf(passageBodyEl),
      flipDock: rectOf(flipDockEl),
      prevBtn: rectOf(prevBtnEl),
      nextBtn: rectOf(nextBtnEl),
      feedbackBtn: rectOf(fbEl),
      imageNaturalWidth: imgEl ? imgEl.naturalWidth : 0,
      imageNaturalHeight: imgEl ? imgEl.naturalHeight : 0,
      wordBoxCount: document.querySelectorAll('.codex-word-box').length,
      unselectedWordBoxCount: document.querySelectorAll('.codex-word-box:not(.is-selected)').length,
      boxesTogglePressed: document.querySelector('[data-testid="codex-words-toggle"]')?.getAttribute('aria-pressed') || null,
      colIndicatorText: document.querySelector('[data-testid="codex-col-indicator"]')?.textContent?.trim() || '',
      spotlightScript: scriptEl?.textContent?.trim() || '',
      spotlightDir: scriptEl?.getAttribute('dir') || null,
      spotlightPhonetic: phoneticEl?.textContent?.trim() || '',
      spotlightGloss: glossEl?.textContent?.trim() || '',
      trayRefText: document.querySelector('.codex-tray-ref')?.textContent?.trim() || '',
      folioCounterText: document.querySelector('[data-testid="codex-folio-counter"]')?.textContent?.trim() || '',
      backBtnText: document.querySelector('[data-testid="codex-back-btn"]')?.textContent?.trim() || '',
      passageEnglishUserSelect: passageEnglishEl ? window.getComputedStyle(passageEnglishEl).userSelect : '',
    };
  }, { vw, vh });
}

function assertDesktopLayout(m, { isRtl = false } = {}) {
  const failures = [];
  const { vw, vh } = m;

  if (m.overflowX > 0) failures.push(`overflowX=${m.overflowX}px`);
  if (!m.header) {
    failures.push('Header not visible');
  } else {
    if (m.header.height > 56) failures.push(`header.height=${m.header.height.toFixed(1)}px > 56px`);
  }

  if (!m.canvas) {
    failures.push('Canvas not visible');
  } else {
    if (m.canvas.width < 0.65 * vw) {
      failures.push(`canvas.width=${m.canvas.width.toFixed(1)}px < 0.65*vw (${(0.65 * vw).toFixed(1)}px)`);
    }
    if (m.canvas.height < vh - 60) {
      failures.push(`canvas.height=${m.canvas.height.toFixed(1)}px < vh-60 (${vh - 60}px)`);
    }
  }

  if (!m.tray) {
    failures.push('Right Companion Sidebar [data-testid="codex-tray"] not visible');
  } else {
    if (m.canvas && m.tray.left < m.canvas.right - 2) {
      failures.push(`tray.left=${m.tray.left.toFixed(1)} < canvas.right-2 (${(m.canvas.right - 2).toFixed(1)})`);
    }
    if (m.tray.width < 350 || m.tray.width > 430) {
      failures.push(`tray.width=${m.tray.width.toFixed(1)}px outside [350, 430]px`);
    }
  }

  if (m.header && m.canvas && rectsOverlap(m.header, m.canvas, 1)) failures.push('header overlaps canvas');
  if (m.header && m.tray && rectsOverlap(m.header, m.tray, 1)) failures.push('header overlaps tray');
  if (m.canvas && m.tray && rectsOverlap(m.canvas, m.tray, 1)) failures.push('canvas overlaps tray');

  if (m.imageNaturalWidth <= 0) failures.push('Folio image naturalWidth <= 0');
  if (m.unselectedWordBoxCount !== 0 || m.wordBoxCount < 1 || m.wordBoxCount > 3) {
    failures.push(`Expected selected-word-only default (wordBoxCount in 1..3, unselected=0), got total=${m.wordBoxCount}, unselected=${m.unselectedWordBoxCount}`);
  }
  if (m.boxesTogglePressed !== 'false') {
    failures.push(`Expected codex-words-toggle aria-pressed="false", got "${m.boxesTogglePressed}"`);
  }

  if (isRtl) {
    if (m.spotlightDir !== 'rtl') {
      failures.push(`Expected RTL spotlight dir="rtl", got "${m.spotlightDir}"`);
    }
    if (!m.nextBtn || !m.prevBtn) {
      failures.push('Missing RTL flip buttons');
    } else if (!(m.nextBtn.right <= m.prevBtn.left + 0.5 && m.nextBtn.left < m.prevBtn.left)) {
      failures.push(
        `RTL Flip Dock ordering violation: codex-next-btn (${m.nextBtn.left.toFixed(1)}..${m.nextBtn.right.toFixed(1)}) is NOT strictly left of codex-prev-btn (${m.prevBtn.left.toFixed(1)}..${m.prevBtn.right.toFixed(1)})`,
      );
    }
  }

  return failures;
}

async function testDesktopVaticanus(browser, baseUrl, vp, screenshotsDir) {
  const ctx = await browser.newContext({
    viewport: { width: vp.vw, height: vp.vh },
    deviceScaleFactor: 1,
  });
  const page = await ctx.newPage();
  const { pageErrors, consoleErrors } = attachErrorListeners(page);
  const failures = [];

  try {
    await page.goto(`${baseUrl}/?codex=codex-vaticanus&folio=p.1235`, {
      waitUntil: 'domcontentloaded',
      timeout: 30000,
    });
    await waitForCodexReaderReady(page, 'p.1235');

    const layout = await measureLayout(page, vp.vw, vp.vh);
    failures.push(...assertDesktopLayout(layout, { isRtl: false }));

    // 1. Boxes toggle ON -> >50 boxes, OFF -> <=3 boxes & 0 unselected
    const boxesToggle = page.locator('[data-testid="codex-words-toggle"]');
    await boxesToggle.click();
    await page.waitForTimeout(150);
    const boxesOn = await page.evaluate(() => ({
      total: document.querySelectorAll('.codex-word-box').length,
      pressed: document.querySelector('[data-testid="codex-words-toggle"]')?.getAttribute('aria-pressed') || null,
    }));
    if (boxesOn.total <= 50 || boxesOn.pressed !== 'true') {
      failures.push(`Boxes ON failed: ${JSON.stringify(boxesOn)}`);
    }

    await boxesToggle.click();
    await page.waitForTimeout(150);
    const boxesOff = await page.evaluate(() => ({
      total: document.querySelectorAll('.codex-word-box').length,
      unselected: document.querySelectorAll('.codex-word-box:not(.is-selected)').length,
      pressed: document.querySelector('[data-testid="codex-words-toggle"]')?.getAttribute('aria-pressed') || null,
    }));
    if (boxesOff.unselected !== 0 || boxesOff.total < 1 || boxesOff.total > 3 || boxesOff.pressed !== 'false') {
      failures.push(`Boxes OFF failed: ${JSON.stringify(boxesOff)}`);
    }

    // 2. Panel Collapse Toggle
    const panelToggle = page.locator('[data-testid="codex-panel-toggle"]');
    await panelToggle.click();
    await page.waitForTimeout(280);
    const collapsed = await page.evaluate(() => {
      const rectOf = (el) => {
        if (!el) return null;
        const st = window.getComputedStyle(el);
        if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0) return null;
        const r = el.getBoundingClientRect();
        return {
          top: Number(r.top.toFixed(1)),
          left: Number(r.left.toFixed(1)),
          right: Number(r.right.toFixed(1)),
          bottom: Number(r.bottom.toFixed(1)),
          width: Number(r.width.toFixed(1)),
          height: Number(r.height.toFixed(1)),
        };
      };
      const c = rectOf(document.querySelector('[data-testid="codex-canvas"]'));
      const t = rectOf(document.querySelector('[data-testid="codex-tray"]'));
      const fb = rectOf(document.querySelector('[data-testid="feedback-open-btn"], .fb-trigger-btn'));
      const nc = rectOf(document.querySelector('[data-testid="codex-next-col-btn"]'));
      const overlaps = Boolean(
        fb &&
          nc &&
          Math.min(fb.right, nc.right) - Math.max(fb.left, nc.left) > 1 &&
          Math.min(fb.bottom, nc.bottom) - Math.max(fb.top, nc.top) > 1,
      );
      return {
        canvasWidth: c ? c.width : 0,
        trayWidth: t ? t.width : 0,
        overflowX: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
        feedbackBtn: fb,
        nextColBtn: nc,
        fbOverlapsNextCol: overlaps,
      };
    });
    if (collapsed.canvasWidth < 0.90 * vp.vw) {
      failures.push(`Collapsed canvas.width=${collapsed.canvasWidth.toFixed(1)}px < 0.90*vw (${(0.90 * vp.vw).toFixed(1)}px)`);
    }
    if (collapsed.overflowX > 0) failures.push(`Collapsed overflowX=${collapsed.overflowX}px`);
    if (collapsed.fbOverlapsNextCol) {
      failures.push(
        `Collapsed feedbackBtn overlaps nextColBtn: fb=${JSON.stringify(collapsed.feedbackBtn)} vs nextCol=${JSON.stringify(collapsed.nextColBtn)}`,
      );
    }
    if (collapsed.feedbackBtn) {
      failures.push(`Expected feedback trigger hidden inside CodexReaderView, got ${JSON.stringify(collapsed.feedbackBtn)}`);
    }

    if (screenshotsDir && vp.vw === 1280 && vp.vh === 800) {
      await page.screenshot({ path: path.join(screenshotsDir, 'web_codex_04_collapsed_1280x800.png') });
    }

    await panelToggle.click();
    await page.waitForTimeout(280);
    const restored = await page.evaluate(() => {
      const c = document.querySelector('[data-testid="codex-canvas"]')?.getBoundingClientRect();
      const t = document.querySelector('[data-testid="codex-tray"]')?.getBoundingClientRect();
      return {
        canvasWidth: c ? c.width : 0,
        trayWidth: t ? t.width : 0,
      };
    });
    if (restored.trayWidth < 350 || restored.trayWidth > 430 || restored.canvasWidth < 0.65 * vp.vw) {
      failures.push(`Panel restore failed: ${JSON.stringify(restored)}`);
    }

    // 3. Interactive & Selectable English Text (Paired) + Inline Strong's Lexicon
    if (layout.passageEnglishUserSelect !== 'text') {
      failures.push(`Expected .codex-passage-english-line userSelect === "text", got "${layout.passageEnglishUserSelect}"`);
    }

    const genealogyWord = page.locator('.codex-passage-english-line .codex-en-word', { hasText: /^genealogy$/i }).first();
    if ((await genealogyWord.count()) === 0) {
      failures.push('Could not find "genealogy" .codex-en-word on Matthew 1:1 (p.1235)');
    } else {
      await genealogyWord.click();
      await page.waitForTimeout(380);
    }

    const pairedCheck = await page.evaluate(() => ({
      script: document.querySelector('.codex-desktop-script, .codex-spotlight-script')?.textContent?.trim() || '',
      highlightText: document.querySelector('[data-testid="codex-en-highlight"]')?.textContent?.trim() || '',
      unselected: document.querySelectorAll('.codex-word-box:not(.is-selected)').length,
      wordBoxCount: document.querySelectorAll('.codex-word-box').length,
    }));

    if (!/ΓΕΝΕΣΕΩΣ/i.test(pairedCheck.script)) {
      failures.push(`Clicking "genealogy" expected spotlight "ΓΕΝΕΣΕΩΣ", got "${pairedCheck.script}"`);
    }
    if (!pairedCheck.highlightText) {
      failures.push('Clicking "genealogy" did not render [data-testid="codex-en-highlight"]');
    }
    if (pairedCheck.unselected !== 0 || pairedCheck.wordBoxCount > 3) {
      failures.push(`Expected selected-word-only vellum after Paired English click: ${JSON.stringify(pairedCheck)}`);
    }

    // Click Strong's chip to expand inline Lexicon detail
    const strongsChip = page.locator('[data-testid="codex-strongs-chip"]');
    await strongsChip.waitFor({ state: 'visible', timeout: 8000 });
    await strongsChip.click();
    await page.waitForSelector('[data-testid="codex-lexicon-disclosure"]', { state: 'visible', timeout: 8000 });
    await page.waitForFunction(
      () => {
        const def = document.querySelector('[data-testid="codex-lexicon-disclosure"] .codex-lexicon-def')?.textContent?.trim() || '';
        return def.length > 0 && !/Loading lexicon definition/i.test(def);
      },
      { timeout: 10000 },
    );
    await page.waitForTimeout(180);

    const lexiconCheck = await page.evaluate(() => ({
      open: Boolean(document.querySelector('[data-testid="codex-lexicon-disclosure"]')),
      expandedAttr: document.querySelector('[data-testid="codex-strongs-chip"]')?.getAttribute('aria-expanded') || null,
      def: document.querySelector('[data-testid="codex-lexicon-disclosure"] .codex-lexicon-def')?.textContent?.trim() || '',
    }));
    if (!lexiconCheck.open || lexiconCheck.expandedAttr !== 'true' || !lexiconCheck.def) {
      failures.push(`Inline Strong's Lexicon expansion failed: ${JSON.stringify(lexiconCheck)}`);
    }

    if (screenshotsDir && vp.vw === 1440 && vp.vh === 900) {
      await page.screenshot({ path: path.join(screenshotsDir, 'web_codex_01_vaticanus_1440x900.png') });
    }

    // Collapse lexicon so drawer has full height for Source/ESV test
    await strongsChip.click();
    await page.waitForTimeout(150);

    // 4. Switch to Source mode (verify source stream renders cleanly)
    await page.locator('[data-testid="codex-tray-mode-toggle"] button', { hasText: 'Source' }).click();
    await page.waitForTimeout(220);
    const sourceCheck = await page.evaluate(() => ({
      verseCount: document.querySelectorAll('.codex-continuous-verse').length,
      wordBtnCount: document.querySelectorAll('.codex-continuous-verse .codex-passage-word-btn').length,
    }));
    if (sourceCheck.verseCount < 2 || sourceCheck.wordBtnCount < 10) {
      failures.push(`Source mode render failed: ${JSON.stringify(sourceCheck)}`);
    }

    // 5. Switch to ESV mode & click "Abraham" in matthew:1:2
    await page.locator('[data-testid="codex-tray-mode-toggle"] button', { hasText: 'ESV' }).click();
    await page.waitForTimeout(280);

    const esvTarget = page
      .locator('[data-verse-key="matthew:1:2"] .codex-en-word', { hasText: /^Abraham$/i })
      .first();
    if ((await esvTarget.count()) === 0) {
      failures.push('Could not find "Abraham" in [data-verse-key="matthew:1:2"] in ESV mode');
    } else {
      await esvTarget.click();
      await page.waitForTimeout(480);
    }

    const esvCheck = await page.evaluate(() => {
      const body = document.querySelector('[data-testid="codex-passage-body"]');
      const activeVerse = document.querySelector('.codex-continuous-verse.is-active');
      const activeKey = activeVerse?.getAttribute('data-verse-key') || '';
      const bodyRect = body?.getBoundingClientRect();
      const verseRect = activeVerse?.getBoundingClientRect();
      const highlightEl = activeVerse?.querySelector('[data-testid="codex-en-highlight"]');
      const inView = Boolean(
        bodyRect &&
          verseRect &&
          verseRect.bottom >= bodyRect.top - 4 &&
          verseRect.top <= bodyRect.bottom + 4,
      );
      return {
        activeKey,
        trayRef: document.querySelector('.codex-tray-ref')?.textContent?.trim() || '',
        script: document.querySelector('.codex-desktop-script, .codex-spotlight-script')?.textContent?.trim() || '',
        highlightText: highlightEl?.textContent?.trim() || '',
        inView,
      };
    });

    if (esvCheck.activeKey !== 'matthew:1:2') {
      failures.push(`ESV click on Abraham expected activeKey="matthew:1:2", got "${esvCheck.activeKey}"`);
    }
    if (!esvCheck.highlightText) {
      failures.push(`ESV click missing [data-testid="codex-en-highlight"] in matthew:1:2: ${JSON.stringify(esvCheck)}`);
    }
    if (!esvCheck.script) {
      failures.push('ESV click resulted in empty spotlight script');
    }
    if (!esvCheck.inView) {
      failures.push('ESV click did not auto-scroll matthew:1:2 into passage body view');
    }

    // 6. Keyboard Page Flip: ArrowRight flips p.1235 -> p.1236 (naturalWidth > 0)
    await page.locator('[data-testid="codex-canvas"]').click({ position: { x: 120, y: 120 } });
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(
      () => {
        const counter = document.querySelector('[data-testid="codex-folio-counter"]')?.textContent || '';
        const img = document.querySelector('[data-testid="codex-canvas"] img.codex-folio-img');
        return counter.includes('p.1236') && Boolean(img && img.complete && img.naturalWidth > 0);
      },
      { timeout: 20000 },
    );
    await page.waitForTimeout(250);

    const afterFlip = await page.evaluate(() => {
      const img = document.querySelector('[data-testid="codex-canvas"] img.codex-folio-img');
      return {
        counter: document.querySelector('[data-testid="codex-folio-counter"]')?.textContent?.trim() || '',
        naturalWidth: img ? img.naturalWidth : 0,
        overflowX: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
      };
    });
    if (!afterFlip.counter.includes('p.1236') || afterFlip.naturalWidth <= 0) {
      failures.push(`ArrowRight flip p.1235 -> p.1236 failed: ${JSON.stringify(afterFlip)}`);
    }
    if (afterFlip.overflowX > 0) failures.push(`After flip overflowX=${afterFlip.overflowX}px`);

    if (pageErrors.length > 0) failures.push(`pageErrors: ${pageErrors.join(' | ')}`);
    if (consoleErrors.length > 0) failures.push(`consoleErrors: ${consoleErrors.join(' | ')}`);

    return {
      viewport: `${vp.vw}x${vp.vh}`,
      layout: {
        header: roundRect(layout.header),
        canvas: roundRect(layout.canvas),
        tray: roundRect(layout.tray),
        overflowX: layout.overflowX,
        wordBoxCount: layout.wordBoxCount,
        unselectedWordBoxCount: layout.unselectedWordBoxCount,
        boxesTogglePressed: layout.boxesTogglePressed,
        userSelect: layout.passageEnglishUserSelect,
      },
      boxesOn,
      boxesOff,
      collapsed,
      restored,
      pairedCheck,
      lexiconCheck: { open: lexiconCheck.open, expandedAttr: lexiconCheck.expandedAttr },
      sourceCheck,
      esvCheck,
      afterFlip,
      pageErrors,
      consoleErrors,
      failures,
    };
  } finally {
    await ctx.close();
  }
}

async function testSinaiticusAndBridge1280x800(browser, baseUrl, screenshotsDir) {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
  });
  const page = await ctx.newPage();
  const { pageErrors, consoleErrors } = attachErrorListeners(page);
  const failures = [];

  try {
    // Part A: Sinaiticus 247r John 1 (4 columns) + Jump Sheet order
    await page.goto(`${baseUrl}/?codex=codex-sinaiticus&folio=247r`, {
      waitUntil: 'domcontentloaded',
      timeout: 30000,
    });
    await waitForCodexReaderReady(page, '247r');

    const sinLayout = await measureLayout(page, 1280, 800);
    failures.push(...assertDesktopLayout(sinLayout, { isRtl: false }));
    if (sinLayout.colIndicatorText !== 'Col 1 / 4') {
      failures.push(`Expected Sinaiticus "Col 1 / 4", got "${sinLayout.colIndicatorText}"`);
    }

    if (screenshotsDir) {
      await page.screenshot({ path: path.join(screenshotsDir, 'web_codex_02_sinaiticus_1280x800.png') });
    }

    await page.locator('[data-testid="codex-jump-btn"]').click();
    await page.waitForSelector('[data-testid="codex-jump-sheet"]', { state: 'visible', timeout: 8000 });
    await page.waitForTimeout(200);

    const jumpData = await page.evaluate(() => {
      const sheet = document.querySelector('[data-testid="codex-jump-sheet"]');
      const sections = Array.from(sheet?.querySelectorAll('.codex-jump-section-title') || []).map(
        (el) => el.textContent?.trim() || '',
      );
      const grids = Array.from(sheet?.querySelectorAll('.codex-jump-books-grid') || []);
      const paulIdx = sections.findIndex((s) => /paul/i.test(s));
      const paulBooks =
        paulIdx >= 0 && grids[paulIdx]
          ? Array.from(grids[paulIdx].querySelectorAll('.codex-jump-book-name')).map(
              (el) => el.textContent?.trim() || '',
            )
          : [];
      const lacunaCount = sheet?.querySelectorAll('.codex-jump-book-btn.is-lacuna').length ?? -1;
      return { sections, paulBooks, lacunaCount };
    });

    const gIdx = jumpData.sections.findIndex((s) => /gospel/i.test(s));
    const pIdx = jumpData.sections.findIndex((s) => /paul/i.test(s));
    const aIdx = jumpData.sections.findIndex((s) => /acts/i.test(s));
    const cIdx = jumpData.sections.findIndex((s) => /catholic/i.test(s));
    const rIdx = jumpData.sections.findIndex((s) => /revelation/i.test(s));
    if (!(gIdx === 0 && pIdx === 1 && aIdx === 2 && cIdx === 3 && rIdx === 4)) {
      failures.push(`Sinaiticus physical section order mismatch: ${JSON.stringify(jumpData.sections)}`);
    }
    const hebIdx = jumpData.paulBooks.findIndex((b) => /^Hebrews$/i.test(b));
    const tim1Idx = jumpData.paulBooks.findIndex((b) => /^1\s*Timothy$/i.test(b));
    if (hebIdx < 0 || tim1Idx < 0 || !(hebIdx < tim1Idx)) {
      failures.push(`Sinaiticus Pauline order expected Hebrews before 1 Timothy, got ${JSON.stringify(jumpData.paulBooks)}`);
    }
    if (jumpData.lacunaCount !== 0) {
      failures.push(`Sinaiticus expected 0 lacuna books, got ${jumpData.lacunaCount}`);
    }

    await page.keyboard.press('Escape');
    await page.waitForTimeout(180);

    // Part B: Live Vaticanus p.1518 -> Lacuna Endplate -> Sinaiticus 291v Bridge
    await page.goto(`${baseUrl}/?codex=codex-vaticanus&folio=p.1518`, {
      waitUntil: 'domcontentloaded',
      timeout: 30000,
    });
    await waitForCodexReaderReady(page, 'p.1518');

    await page.locator('[data-testid="codex-next-btn"]').click();
    await page.waitForSelector('[data-testid="codex-lacuna-endplate"]', { state: 'visible', timeout: 8000 });
    await page.waitForSelector('[data-testid="codex-lacuna-sinaiticus-btn"]', { state: 'visible', timeout: 8000 });
    await page.locator('[data-testid="codex-lacuna-sinaiticus-btn"]').click();

    await waitForCodexReaderReady(page, '291v');
    const bridge = await page.evaluate(() => {
      const img = document.querySelector('[data-testid="codex-canvas"] img.codex-folio-img');
      return {
        codexId: document.querySelector('[data-testid="codex-reader-view"]')?.getAttribute('data-codex-id') || null,
        counter: document.querySelector('[data-testid="codex-folio-counter"]')?.textContent?.trim() || '',
        trayRef: document.querySelector('.codex-tray-ref')?.textContent?.trim() || '',
        naturalWidth: img ? img.naturalWidth : 0,
        overflowX: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
      };
    });

    if (bridge.codexId !== 'codex-sinaiticus') {
      failures.push(`Bridge expected codex-sinaiticus, got "${bridge.codexId}"`);
    }
    if (!bridge.counter.includes('291v')) {
      failures.push(`Bridge expected 291v, got "${bridge.counter}"`);
    }
    if (!/Hebrews\s*9:15/i.test(bridge.trayRef)) {
      failures.push(`Bridge expected Hebrews 9:15, got "${bridge.trayRef}"`);
    }
    if (bridge.naturalWidth <= 0) {
      failures.push('Bridge Sinaiticus 291v naturalWidth <= 0');
    }
    if (bridge.overflowX > 0) failures.push(`Bridge overflowX=${bridge.overflowX}px`);

    if (pageErrors.length > 0) failures.push(`pageErrors: ${pageErrors.join(' | ')}`);
    if (consoleErrors.length > 0) failures.push(`consoleErrors: ${consoleErrors.join(' | ')}`);

    return {
      sinLayout: {
        header: roundRect(sinLayout.header),
        canvas: roundRect(sinLayout.canvas),
        tray: roundRect(sinLayout.tray),
        colIndicatorText: sinLayout.colIndicatorText,
        imageNaturalSize: `${sinLayout.imageNaturalWidth}x${sinLayout.imageNaturalHeight}`,
        overflowX: sinLayout.overflowX,
      },
      jumpData,
      bridge,
      pageErrors,
      consoleErrors,
      failures,
    };
  } finally {
    await ctx.close();
  }
}

async function testLeningradRtl1280x800(browser, baseUrl, screenshotsDir) {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
  });
  const page = await ctx.newPage();
  const { pageErrors, consoleErrors } = attachErrorListeners(page);
  const failures = [];

  try {
    await page.goto(`${baseUrl}/?codex=leningrad-codex&folio=312v`, {
      waitUntil: 'domcontentloaded',
      timeout: 30000,
    });
    await waitForCodexReaderReady(page, '312v');

    const layout = await measureLayout(page, 1280, 800);
    failures.push(...assertDesktopLayout(layout, { isRtl: true }));

    if (screenshotsDir) {
      await page.screenshot({ path: path.join(screenshotsDir, 'web_codex_03_leningrad_rtl_1280x800.png') });
    }

    // Click Next (strictly left button in RTL) -> 313r
    await page.locator('[data-testid="codex-next-btn"]').click();
    await page.waitForFunction(
      () => {
        const counter = document.querySelector('[data-testid="codex-folio-counter"]')?.textContent || '';
        const img = document.querySelector('[data-testid="codex-canvas"] img.codex-folio-img');
        return counter.includes('313r') && Boolean(img && img.complete && img.naturalWidth > 0);
      },
      { timeout: 20000 },
    );
    await page.waitForTimeout(260);

    const afterFlip = await page.evaluate(() => {
      const img = document.querySelector('[data-testid="codex-canvas"] img.codex-folio-img');
      return {
        counter: document.querySelector('[data-testid="codex-folio-counter"]')?.textContent?.trim() || '',
        naturalWidth: img ? img.naturalWidth : 0,
      };
    });
    if (!afterFlip.counter.includes('313r') || afterFlip.naturalWidth <= 0) {
      failures.push(`Leningrad flip 312v -> 313r failed: ${JSON.stringify(afterFlip)}`);
    }

    // Jump Sheet Tanakh order
    await page.locator('[data-testid="codex-jump-btn"]').click();
    await page.waitForSelector('[data-testid="codex-jump-sheet"]', { state: 'visible', timeout: 8000 });
    await page.waitForTimeout(200);

    const tanakh = await page.evaluate(() => {
      const sheet = document.querySelector('[data-testid="codex-jump-sheet"]');
      const sectionTitles = Array.from(sheet?.querySelectorAll('.codex-jump-section-title') || []).map(
        (el) => el.textContent?.trim() || '',
      );
      const grids = Array.from(sheet?.querySelectorAll('.codex-jump-books-grid') || []);
      const ketuvimIdx = sectionTitles.findIndex((s) => /ketuvim/i.test(s));
      const ketuvimBooks =
        ketuvimIdx >= 0 && grids[ketuvimIdx]
          ? Array.from(grids[ketuvimIdx].querySelectorAll('.codex-jump-book-name')).map(
              (el) => el.textContent?.trim() || '',
            )
          : [];
      return { sectionTitles, ketuvimBooks };
    });

    const torahIdx = tanakh.sectionTitles.findIndex((s) => /torah/i.test(s));
    const neviimIdx = tanakh.sectionTitles.findIndex((s) => /nevi/i.test(s));
    const ketuvimIdx = tanakh.sectionTitles.findIndex((s) => /ketuvim/i.test(s));
    if (!(torahIdx === 0 && neviimIdx === 1 && ketuvimIdx === 2)) {
      failures.push(`Tanakh section order mismatch: ${JSON.stringify(tanakh.sectionTitles)}`);
    }
    const firstK = tanakh.ketuvimBooks[0] || '';
    const lastTwoK = tanakh.ketuvimBooks.slice(-2).join(' + ');
    if (!/1\s*Chronicles/i.test(firstK)) {
      failures.push(`Ketuvim should start with 1 Chronicles, got "${firstK}"`);
    }
    if (!/Ezra/i.test(lastTwoK) || !/Nehemiah/i.test(lastTwoK)) {
      failures.push(`Ketuvim should end with Ezra–Nehemiah, got "${lastTwoK}"`);
    }

    if (pageErrors.length > 0) failures.push(`pageErrors: ${pageErrors.join(' | ')}`);
    if (consoleErrors.length > 0) failures.push(`consoleErrors: ${consoleErrors.join(' | ')}`);

    return {
      layout: {
        header: roundRect(layout.header),
        canvas: roundRect(layout.canvas),
        tray: roundRect(layout.tray),
        nextBtn: roundRect(layout.nextBtn),
        prevBtn: roundRect(layout.prevBtn),
        overflowX: layout.overflowX,
      },
      afterFlip,
      tanakh,
      pageErrors,
      consoleErrors,
      failures,
    };
  } finally {
    await ctx.close();
  }
}

async function testJourneys1280x800(browser, baseUrl, screenshotsDir) {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
  });
  await ctx.addInitScript(() => {
    try {
      window.localStorage.setItem('sb.lang', 'en');
    } catch {
      // ignore
    }
  });
  const page = await ctx.newPage();
  const { pageErrors, consoleErrors } = attachErrorListeners(page);
  const failures = [];

  try {
    // Journey B: Sources -> Codex Vaticanus (ManuscriptModal) -> Open & Read Codex -> Escape (layered!) & <- Return
    await page.goto(`${baseUrl}/?section=sources`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    const sourcesBtn = page.locator('[data-testid="nav-sources"]');
    await sourcesBtn.waitFor({ state: 'visible', timeout: 20000 });
    if (!(await sourcesBtn.evaluate((el) => el.classList.contains('is-active')))) {
      await sourcesBtn.click();
    }

    const vaticanusCard = page.locator('button.manuscript-card', { hasText: /Codex Vaticanus/i }).first();
    await vaticanusCard.waitFor({ state: 'visible', timeout: 15000 });
    await vaticanusCard.click();

    const modalDialog = page.locator('.modal-backdrop[role="dialog"]');
    await modalDialog.waitFor({ state: 'visible', timeout: 10000 });
    const openBtn = page.locator('[data-testid="source-open-codex-btn"]');
    await openBtn.waitFor({ state: 'visible', timeout: 10000 });
    await page.waitForTimeout(300);

    const overviewMetrics = await page.evaluate(() => {
      const btn = document.querySelector('[data-testid="source-open-codex-btn"]');
      const r = btn?.getBoundingClientRect() || null;
      return {
        btnText: btn?.textContent?.trim() || '',
        btnRect: r ? { top: r.top, left: r.left, right: r.right, bottom: r.bottom, width: r.width, height: r.height } : null,
        overflowX: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
      };
    });

    if (!/Open & Read Codex/i.test(overviewMetrics.btnText)) {
      failures.push(`Journey B expected "Open & Read Codex", got "${overviewMetrics.btnText}"`);
    }
    if (!overviewMetrics.btnRect || overviewMetrics.btnRect.top < 0 || overviewMetrics.btnRect.bottom > 800) {
      failures.push(`Journey B CTA not visible above the fold: ${JSON.stringify(overviewMetrics.btnRect)}`);
    }
    if (overviewMetrics.overflowX > 0) {
      failures.push(`Journey B modal overflowX=${overviewMetrics.overflowX}px`);
    }

    if (screenshotsDir) {
      await page.screenshot({ path: path.join(screenshotsDir, 'web_codex_05_overview_cta_1280x800.png') });
    }

    // Open CodexReaderView -> Escape closes ONLY CodexReaderView while ManuscriptModal stays open
    await openBtn.click();
    await waitForCodexReaderReady(page, null);

    await page.keyboard.press('Escape');
    await page.waitForFunction(
      () => !document.querySelector('[data-testid="codex-reader-view"]'),
      { timeout: 8000 },
    );
    await page.waitForTimeout(200);

    const afterEscape = await page.evaluate(() => ({
      readerOpen: Boolean(document.querySelector('[data-testid="codex-reader-view"]')),
      modalOpen: Boolean(document.querySelector('.modal-backdrop[role="dialog"]')),
      openBtnVisible: Boolean(document.querySelector('[data-testid="source-open-codex-btn"]')),
    }));

    if (afterEscape.readerOpen || !afterEscape.modalOpen || !afterEscape.openBtnVisible) {
      failures.push(`Journey B layered Escape failed: ${JSON.stringify(afterEscape)}`);
    }

    // Also verify <- back button returns cleanly to ManuscriptModal
    await openBtn.click();
    await waitForCodexReaderReady(page, null);
    await page.locator('[data-testid="codex-back-btn"]').click();
    await page.waitForFunction(
      () => !document.querySelector('[data-testid="codex-reader-view"]'),
      { timeout: 8000 },
    );
    await page.waitForTimeout(200);

    const afterBack = await page.evaluate(() => ({
      readerOpen: Boolean(document.querySelector('[data-testid="codex-reader-view"]')),
      modalOpen: Boolean(document.querySelector('.modal-backdrop[role="dialog"]')),
      openBtnVisible: Boolean(document.querySelector('[data-testid="source-open-codex-btn"]')),
    }));
    if (afterBack.readerOpen || !afterBack.modalOpen || !afterBack.openBtnVisible) {
      failures.push(`Journey B back button return failed: ${JSON.stringify(afterBack)}`);
    }

    // Journey A: Verse (/?book=john&chapter=1&verse=14) -> Read Full Folio -> <- John 1:14 Return
    await page.goto(`${baseUrl}/?book=john&chapter=1&verse=14`, {
      waitUntil: 'domcontentloaded',
      timeout: 30000,
    });

    // Wait for verse inspector and select Codex Vaticanus witness tab if needed
    await page.waitForSelector('.vsf-shell, [data-testid="rps-open-codex-folio-btn"], [data-testid^="vsf-witness-tab-"]', {
      state: 'visible',
      timeout: 25000,
    });
    await page.waitForTimeout(450);

    let pivotVisible = await page.locator('[data-testid="rps-open-codex-folio-btn"]').isVisible().catch(() => false);
    if (!pivotVisible) {
      const vatTab = page.locator('[data-testid="vsf-witness-tab-codex-vaticanus"]').first();
      if ((await vatTab.count()) > 0) {
        await vatTab.click();
        await page.waitForTimeout(350);
      }
    }

    const pivotBtn = page.locator('[data-testid="rps-open-codex-folio-btn"]').first();
    await pivotBtn.waitFor({ state: 'visible', timeout: 15000 });
    const pivotBtnText = (await pivotBtn.textContent())?.trim() || '';
    await pivotBtn.click();

    await waitForCodexReaderReady(page, null);
    const journeyAReader = await page.evaluate(() => ({
      codexId: document.querySelector('[data-testid="codex-reader-view"]')?.getAttribute('data-codex-id') || null,
      counter: document.querySelector('[data-testid="codex-folio-counter"]')?.textContent?.trim() || '',
      backBtnText: document.querySelector('[data-testid="codex-back-btn"]')?.textContent?.trim() || '',
      trayRef: document.querySelector('.codex-tray-ref')?.textContent?.trim() || '',
    }));

    if (!/(p\.1349|p\.1350)/.test(journeyAReader.counter)) {
      failures.push(`Journey A expected p.1349 or p.1350, got "${journeyAReader.counter}"`);
    }
    if (!/John 1:14/i.test(journeyAReader.backBtnText)) {
      failures.push(`Journey A expected return pill "<- John 1:14", got "${journeyAReader.backBtnText}"`);
    }

    await page.locator('[data-testid="codex-back-btn"]').click();
    await page.waitForFunction(
      () => !document.querySelector('[data-testid="codex-reader-view"]'),
      { timeout: 8000 },
    );
    await page.waitForTimeout(250);

    const journeyAReturn = await page.evaluate(() => ({
      readerOpen: Boolean(document.querySelector('[data-testid="codex-reader-view"]')),
      pivotBtnVisible: Boolean(document.querySelector('[data-testid="rps-open-codex-folio-btn"]')),
    }));
    if (journeyAReturn.readerOpen || !journeyAReturn.pivotBtnVisible) {
      failures.push(`Journey A clean return failed: ${JSON.stringify(journeyAReturn)}`);
    }

    if (pageErrors.length > 0) failures.push(`pageErrors: ${pageErrors.join(' | ')}`);
    if (consoleErrors.length > 0) failures.push(`consoleErrors: ${consoleErrors.join(' | ')}`);

    return {
      journeyB: { overviewMetrics, afterEscape, afterBack },
      journeyA: { pivotBtnText, journeyAReader, journeyAReturn },
      pageErrors,
      consoleErrors,
      failures,
    };
  } finally {
    await ctx.close();
  }
}

async function testMobileFold(browser, baseUrl, vp, screenshotsDir) {
  const ctx = await browser.newContext({
    viewport: { width: vp.vw, height: vp.vh },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const page = await ctx.newPage();
  const { pageErrors, consoleErrors } = attachErrorListeners(page);
  const failures = [];

  try {
    await page.goto(`${baseUrl}/?codex=codex-vaticanus&folio=p.1349`, {
      waitUntil: 'domcontentloaded',
      timeout: 30000,
    });
    await waitForCodexReaderReady(page, 'p.1349');

    const m = await measureLayout(page, vp.vw, vp.vh);
    const { vw, vh } = m;

    if (m.overflowX > 0) failures.push(`overflowX=${m.overflowX}px`);
    if (!m.header) failures.push('Mobile header not visible');
    else {
      if (m.header.height > 52) failures.push(`Mobile header.height=${m.header.height.toFixed(1)}px > 52px`);
      if (m.header.top < -0.5 || m.header.bottom > vh + 0.5) {
        failures.push(`Mobile header out of [0, ${vh}]`);
      }
    }

    if (!m.canvas) failures.push('Mobile canvas not visible');
    else {
      if (m.canvas.height < 320) failures.push(`Mobile canvas.height=${m.canvas.height.toFixed(1)}px < 320px`);
      if (m.canvas.top < -0.5 || m.canvas.bottom > vh + 0.5) {
        failures.push(`Mobile canvas out of [0, ${vh}]`);
      }
    }

    if (!m.tray) failures.push('Mobile tray not visible');
    else {
      if (m.tray.height > 196) failures.push(`Mobile tray.height=${m.tray.height.toFixed(1)}px > 196px`);
      if (m.tray.top < -0.5 || m.tray.bottom > vh + 0.5) {
        failures.push(`Mobile tray out of [0, ${vh}]`);
      }
    }

    if (!m.flipDock) failures.push('Mobile flipDock not visible');
    else {
      if (m.flipDock.height > 48) failures.push(`Mobile flipDock.height=${m.flipDock.height.toFixed(1)}px > 48px`);
      if (m.flipDock.top < -0.5 || m.flipDock.bottom > vh + 0.5) {
        failures.push(`Mobile flipDock out of [0, ${vh}]`);
      }
      if (m.flipDock.left < -0.5 || m.flipDock.right > vw + 0.5) {
        failures.push(`Mobile flipDock horizontal overflow`);
      }
    }

    if (m.header && m.canvas && rectsOverlap(m.header, m.canvas, 1)) failures.push('Mobile header overlaps canvas');
    if (m.canvas && m.tray && rectsOverlap(m.canvas, m.tray, 1)) failures.push('Mobile canvas overlaps tray');
    if (m.tray && m.flipDock && rectsOverlap(m.tray, m.flipDock, 1)) failures.push('Mobile tray overlaps flipDock');

    if (m.feedbackBtn) {
      failures.push(`FeedbackComposer trigger button visible on mobile: ${JSON.stringify(roundRect(m.feedbackBtn))}`);
    }
    if (m.imageNaturalWidth <= 0) failures.push('Mobile folio image naturalWidth <= 0');

    if (screenshotsDir && vp.vw === 375 && vp.vh === 667) {
      await page.screenshot({ path: path.join(screenshotsDir, 'web_codex_06_mobile_375x667.png') });
    }

    if (pageErrors.length > 0) failures.push(`pageErrors: ${pageErrors.join(' | ')}`);
    if (consoleErrors.length > 0) failures.push(`consoleErrors: ${consoleErrors.join(' | ')}`);

    return {
      viewport: `${vp.vw}x${vp.vh}`,
      header: roundRect(m.header),
      canvas: roundRect(m.canvas),
      tray: roundRect(m.tray),
      flipDock: roundRect(m.flipDock),
      feedbackBtn: roundRect(m.feedbackBtn),
      imageNaturalWidth: m.imageNaturalWidth,
      overflowX: m.overflowX,
      pageErrors,
      consoleErrors,
      failures,
    };
  } finally {
    await ctx.close();
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.screenshotsDir) {
    fs.mkdirSync(opts.screenshotsDir, { recursive: true });
  }

  const { server, baseUrl } = await startStaticServer(opts.distDir);
  const pw = await loadPlaywright();
  const executablePath = findChromiumExecutable();
  const browser = await pw.chromium.launch({
    headless: true,
    ...(executablePath ? { executablePath } : {}),
  });

  const report = {
    distDir: opts.distDir,
    screenshotsDir: opts.screenshotsDir,
    desktopVaticanus: [],
    sinaiticusAndBridge: null,
    leningradRtl: null,
    journeys: null,
    mobileFolds: [],
    passed: true,
  };

  try {
    for (const vp of [
      { vw: 1280, vh: 800 },
      { vw: 1440, vh: 900 },
    ]) {
      const res = await testDesktopVaticanus(browser, baseUrl, vp, opts.screenshotsDir);
      report.desktopVaticanus.push(res);
      if (res.failures.length > 0) report.passed = false;
    }

    report.sinaiticusAndBridge = await testSinaiticusAndBridge1280x800(browser, baseUrl, opts.screenshotsDir);
    if (report.sinaiticusAndBridge.failures.length > 0) report.passed = false;

    report.leningradRtl = await testLeningradRtl1280x800(browser, baseUrl, opts.screenshotsDir);
    if (report.leningradRtl.failures.length > 0) report.passed = false;

    report.journeys = await testJourneys1280x800(browser, baseUrl, opts.screenshotsDir);
    if (report.journeys.failures.length > 0) report.passed = false;

    for (const vp of [
      { vw: 360, vh: 640 },
      { vw: 375, vh: 667 },
    ]) {
      const res = await testMobileFold(browser, baseUrl, vp, opts.screenshotsDir);
      report.mobileFolds.push(res);
      if (res.failures.length > 0) report.passed = false;
    }
  } finally {
    await browser.close();
    await stopStaticServer(server);
  }

  console.log('\n==================== WEB CODEX READER QA REPORT ====================');
  for (const d of report.desktopVaticanus) {
    const status = d.failures.length === 0 ? 'PASS' : 'FAIL';
    console.log(
      `[${status}] Desktop Vaticanus p.1235 (${d.viewport}): header=${d.layout.header?.height}px, ` +
        `canvas=${d.layout.canvas?.width}x${d.layout.canvas?.height}px, tray=${d.layout.tray?.width}px (left=${d.layout.tray?.left}), ` +
        `boxesDefault=${d.layout.wordBoxCount}(unsel=${d.layout.unselectedWordBoxCount}), boxesOn=${d.boxesOn.total}, boxesOff=${d.boxesOff.total}, ` +
        `collapsedCanvas=${d.collapsed.canvasWidth}px, paired=${d.pairedCheck.script}(hl="${d.pairedCheck.highlightText}"), ` +
        `esv=${d.esvCheck.activeKey}(hl="${d.esvCheck.highlightText}"), flip=${d.afterFlip.counter}(imgW=${d.afterFlip.naturalWidth}), overflowX=${d.layout.overflowX}px`,
    );
    for (const err of d.failures) console.error(`   FAIL: ${err}`);
  }

  const sb = report.sinaiticusAndBridge;
  console.log(
    `[${sb.failures.length === 0 ? 'PASS' : 'FAIL'}] Sinaiticus 247r & Bridge (1280x800): ` +
      `col="${sb.sinLayout.colIndicatorText}", img=${sb.sinLayout.imageNaturalSize}, ` +
      `sections=${sb.jumpData.sections.join('->')}, lacunae=${sb.jumpData.lacunaCount}, ` +
      `bridge=${sb.bridge.codexId}:${sb.bridge.counter}(${sb.bridge.trayRef}, imgW=${sb.bridge.naturalWidth})`,
  );
  for (const err of sb.failures) console.error(`   FAIL: ${err}`);

  const len = report.leningradRtl;
  console.log(
    `[${len.failures.length === 0 ? 'PASS' : 'FAIL'}] Leningrad 312v RTL (1280x800): ` +
      `nextBtn=[${len.layout.nextBtn?.left}..${len.layout.nextBtn?.right}], prevBtn=[${len.layout.prevBtn?.left}..${len.layout.prevBtn?.right}], ` +
      `flip=${len.afterFlip.counter}(imgW=${len.afterFlip.naturalWidth}), sections=${len.tanakh.sectionTitles.join('->')}, ketuvimStart=${len.tanakh.ketuvimBooks[0]}`,
  );
  for (const err of len.failures) console.error(`   FAIL: ${err}`);

  const j = report.journeys;
  console.log(
    `[${j.failures.length === 0 ? 'PASS' : 'FAIL'}] Journeys A & B (1280x800): ` +
      `JourneyB(cta="${j.journeyB.overviewMetrics.btnText}", escModalOpen=${j.journeyB.afterEscape.modalOpen}, backModalOpen=${j.journeyB.afterBack.modalOpen}), ` +
      `JourneyA(cta="${j.journeyA.pivotBtnText}", counter="${j.journeyA.journeyAReader.counter}", backPill="${j.journeyA.journeyAReader.backBtnText}", returned=${j.journeyA.journeyAReturn.pivotBtnVisible})`,
  );
  for (const err of j.failures) console.error(`   FAIL: ${err}`);

  for (const mf of report.mobileFolds) {
    console.log(
      `[${mf.failures.length === 0 ? 'PASS' : 'FAIL'}] Mobile Fold p.1349 (${mf.viewport}): ` +
        `header=${mf.header?.height}px, canvas=${mf.canvas?.height}px, tray=${mf.tray?.height}px, ` +
        `flipDock=${mf.flipDock?.height}px, fbBtn=${mf.feedbackBtn ? 'VISIBLE' : 'hidden'}, imgW=${mf.imageNaturalWidth}, overflowX=${mf.overflowX}px`,
    );
    for (const err of mf.failures) console.error(`   FAIL: ${err}`);
  }

  if (opts.jsonOut) {
    fs.writeFileSync(opts.jsonOut, JSON.stringify(report, null, 2));
  }

  process.exit(report.passed ? 0 : 1);
}

main().catch((err) => {
  console.error('qa_web_codex_reader fatal error:', err);
  process.exit(1);
});
