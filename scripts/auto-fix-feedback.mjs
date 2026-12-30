#!/usr/bin/env node
/**
 * Autonomous Feedback Fix Receiver (Dual-Mode: Gemini API OR AGY-Quota-First)
 * Zero external dependencies — Node.js 22+ built-ins only.
 */

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, posix, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const DEFAULT_REPO_ROOT = resolve(SCRIPT_DIR, '..');

const SOURCE_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.mjs', '.css']);
const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'when', 'where',
  'what', 'which', 'have', 'has', 'been', 'will', 'should', 'could', 'would',
  'about', 'after', 'before', 'user', 'users', 'page', 'view', 'mode', 'issue',
  'fix', 'bug', 'file', 'files', 'code', 'web', 'app', 'sources', 'bible',
]);

export function parseFeedbackPayload(env = process.env) {
  let raw = {};
  if (env.PAYLOAD_JSON && env.PAYLOAD_JSON.trim()) {
    try {
      const parsed = JSON.parse(env.PAYLOAD_JSON);
      if (parsed && typeof parsed === 'object') {
        raw = parsed;
      }
    } catch {
      raw = {};
    }
  }

  const issueUrl =
    typeof raw.issueUrl === 'string' && raw.issueUrl.trim()
      ? raw.issueUrl.trim()
      : typeof env.INPUT_ISSUE_URL === 'string' && env.INPUT_ISSUE_URL.trim()
        ? env.INPUT_ISSUE_URL.trim()
        : null;

  let issueNumber = Number(
    raw.issueNumber ?? raw.issue_number ?? env.INPUT_ISSUE_NUMBER ?? 0,
  );
  if ((!Number.isFinite(issueNumber) || issueNumber <= 0) && issueUrl) {
    const m = issueUrl.match(/\/issues\/(\d+)/);
    if (m) issueNumber = Number(m[1]);
  }
  const normalizedIssueNumber =
    Number.isFinite(issueNumber) && issueNumber > 0 ? Math.floor(issueNumber) : null;

  const suggestedFiles = Array.isArray(raw.suggestedFiles)
    ? raw.suggestedFiles.map((f) => String(f || '').trim()).filter(Boolean)
    : typeof env.INPUT_SUGGESTED_FILES === 'string'
      ? env.INPUT_SUGGESTED_FILES.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean)
      : [];

  const feedbackIdRaw = String(
    raw.feedbackId || raw.id || env.INPUT_FEEDBACK_ID || `fb-${Date.now()}`,
  ).trim();

  const ctx =
    raw.context && typeof raw.context === 'object' ? raw.context : {};

  return {
    feedbackId: feedbackIdRaw || `fb-${Date.now()}`,
    title: String(raw.title || env.INPUT_TITLE || 'Feedback Auto-Fix').trim(),
    summary: String(raw.summary || env.INPUT_SUMMARY || '').trim(),
    text: String(raw.text || env.INPUT_TEXT || '').trim(),
    actionPlan: String(raw.actionPlan || env.INPUT_ACTION_PLAN || '').trim(),
    category: String(raw.category || 'Bug').trim(),
    stage: String(raw.stage || ctx.stage || ctx.screen || '').trim(),
    suggestedFiles,
    issueNumber: normalizedIssueNumber,
    issueUrl,
  };
}

export function discoverRealSourceFiles(repoRoot = DEFAULT_REPO_ROOT) {
  const srcRoot = resolve(repoRoot, 'src');
  if (!existsSync(srcRoot)) return [];

  const files = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const fullPath = resolve(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'node_modules' || entry.name === 'dist') continue;
        walk(fullPath);
      } else if (entry.isFile()) {
        const ext = extname(entry.name).toLowerCase();
        if (!SOURCE_EXTENSIONS.has(ext)) continue;
        try {
          const st = statSync(fullPath);
          if (st.size > 450_000) continue; // skip huge generated data files
        } catch {
          continue;
        }
        const rel = relative(repoRoot, fullPath).split('\\').join('/');
        files.push(rel);
      }
    }
  };
  walk(srcRoot);
  return files.sort();
}

function extractKeywords(payload) {
  const combined = [
    payload.title,
    payload.summary,
    payload.text,
    payload.actionPlan,
    payload.stage,
    payload.category,
  ]
    .filter(Boolean)
    .join(' ');

  const tokens = combined
    .toLowerCase()
    .replace(/[^a-z0-9_/-]+/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !STOP_WORDS.has(t));

  return Array.from(new Set(tokens)).slice(0, 30);
}

export function matchRelevantFiles(payload, realFiles, repoRoot = DEFAULT_REPO_ROOT, maxFiles = 6) {
  const realSet = new Set(realFiles);
  const validSuggested = [];
  const missingSuggested = [];

  for (const rawPath of payload.suggestedFiles || []) {
    const norm = rawPath.replace(/^\.\//, '').replace(/\\/g, '/');
    if (realSet.has(norm)) {
      validSuggested.push(norm);
    } else {
      const base = posix.basename(norm).toLowerCase();
      const byBase = realFiles.find((f) => posix.basename(f).toLowerCase() === base);
      if (byBase) {
        validSuggested.push(byBase);
      } else {
        missingSuggested.push(rawPath);
      }
    }
  }

  const keywords = extractKeywords(payload);
  const stageLower = (payload.stage || '').toLowerCase();
  const scored = [];

  for (const relPath of realFiles) {
    let score = 0;
    const pathLower = relPath.toLowerCase();
    if (validSuggested.includes(relPath)) score += 100;
    if (stageLower && pathLower.includes(stageLower)) score += 25;

    for (const kw of keywords) {
      if (pathLower.includes(kw)) score += 12;
    }

    let contentLower = '';
    try {
      contentLower = readFileSync(resolve(repoRoot, relPath), 'utf8').slice(0, 24_000).toLowerCase();
    } catch {
      contentLower = '';
    }

    if (contentLower) {
      let contentHits = 0;
      for (const kw of keywords) {
        if (contentLower.includes(kw)) {
          contentHits += 1;
        }
      }
      score += Math.min(contentHits * 3, 24);
    }

    if (score > 0) {
      scored.push({ path: relPath, score });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.path.localeCompare(b.path));
  const matchedFiles = scored.slice(0, maxFiles).map((item) => item.path);

  return {
    matchedFiles,
    validSuggested: Array.from(new Set(validSuggested)),
    missingSuggested,
    keywords,
  };
}

export function applyStructuredEdits(edits, realFilesSet, repoRoot = DEFAULT_REPO_ROOT) {
  const applied = [];
  const rejected = [];

  for (const edit of edits) {
    if (!edit || typeof edit.file !== 'string' || typeof edit.search !== 'string' || typeof edit.replace !== 'string') {
      rejected.push({ file: edit?.file ?? 'unknown', reason: 'Invalid edit shape' });
      continue;
    }
    const rel = edit.file.replace(/^\.\//, '').replace(/\\/g, '/');
    if (!realFilesSet.has(rel)) {
      rejected.push({ file: rel, reason: 'File does not exist in src/' });
      continue;
    }
    const absPath = resolve(repoRoot, rel);
    const current = readFileSync(absPath, 'utf8');
    const firstIdx = current.indexOf(edit.search);
    if (firstIdx === -1) {
      rejected.push({ file: rel, reason: 'Search block not found' });
      continue;
    }
    if (current.indexOf(edit.search, firstIdx + 1) !== -1) {
      rejected.push({ file: rel, reason: 'Search block matched multiple locations' });
      continue;
    }
    const updated =
      current.slice(0, firstIdx) + edit.replace + current.slice(firstIdx + edit.search.length);
    writeFileSync(absPath, updated, 'utf8');
    applied.push(rel);
  }

  return { applied, rejected };
}

function sanitizeBranchSuffix(raw) {
  return String(raw || 'fix')
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'fix';
}

function runCommand(cmd, args, cwd) {
  return execFileSync(cmd, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

function runChecks(repoRoot) {
  const pkgPath = resolve(repoRoot, 'package.json');
  const pkg = existsSync(pkgPath) ? JSON.parse(readFileSync(pkgPath, 'utf8')) : {};
  const scripts = pkg.scripts || {};

  execFileSync('npm', ['run', 'build'], { cwd: repoRoot, stdio: 'inherit' });
  if (scripts.test) {
    execFileSync('npm', ['test'], { cwd: repoRoot, stdio: 'inherit' });
  }
}

async function githubRequest(path, method, body, env = process.env) {
  const token = env.GITHUB_TOKEN || env.GH_TOKEN;
  const repo = env.GITHUB_REPOSITORY;
  if (!token || !repo) return null;

  const url = `https://api.github.com/repos/${repo}${path}`;
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'Content-Type': 'application/json',
      'User-Agent': 'sources-bible-auto-fix/1.0',
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  if (!res.ok) {
    throw new Error(`GitHub API ${method} ${path} failed (${res.status}): ${text.slice(0, 300)}`);
  }
  return text ? JSON.parse(text) : null;
}

async function postIssueComment(issueNumber, body, env = process.env) {
  if (!issueNumber) return;
  await githubRequest(`/issues/${issueNumber}/comments`, 'POST', { body }, env);
}

async function addIssueLabel(issueNumber, label, env = process.env) {
  if (!issueNumber) return;
  await githubRequest(`/issues/${issueNumber}/labels`, 'POST', { labels: [label] }, env);
}

async function callGeminiForEdits(payload, matchedFiles, repoRoot, apiKey, model) {
  const fileSnippets = [];
  let charBudget = 75_000;
  for (const rel of matchedFiles) {
    const abs = resolve(repoRoot, rel);
    const content = readFileSync(abs, 'utf8');
    const slice = content.slice(0, Math.min(content.length, 22_000));
    if (charBudget - slice.length < 0 && fileSnippets.length > 0) break;
    charBudget -= slice.length;
    fileSnippets.push({ file: rel, content: slice });
  }

  const prompt = [
    'You are an automated TypeScript/React engineer fixing a verified low-risk feedback item in SOURCES-Bible-Web.',
    'Return ONLY valid JSON matching: {"summary": string, "edits": [{"file": string, "search": string, "replace": string}]}.',
    'Rules:',
    '- Only edit files from the provided list. Each `search` string MUST match an exact unique substring in that file.',
    '- Keep edits minimal, safe, and strictly typed (`tsc -b` + `vite build`).',
    '',
    `Title: ${payload.title}`,
    `Category: ${payload.category}`,
    `Stage: ${payload.stage || 'n/a'}`,
    `Summary: ${payload.summary || 'n/a'}`,
    `User Text: ${payload.text || 'n/a'}`,
    `Action Plan: ${payload.actionPlan || 'n/a'}`,
    '',
    'Real Repository Files:',
    ...fileSnippets.map((f) => `--- FILE: ${f.file} ---\n${f.content}\n--- END FILE ---`),
  ].join('\n');

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.15,
      },
    }),
  });
  if (!res.ok) {
    throw new Error(`Gemini API HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
  }
  const data = await res.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
  return JSON.parse(rawText);
}

export async function runAutoFix(env = process.env, repoRoot = DEFAULT_REPO_ROOT) {
  const payload = parseFeedbackPayload(env);
  const realFiles = discoverRealSourceFiles(repoRoot);
  const realFilesSet = new Set(realFiles);
  const { matchedFiles, missingSuggested } = matchRelevantFiles(payload, realFiles, repoRoot);

  const runUrl =
    env.GITHUB_SERVER_URL && env.GITHUB_REPOSITORY && env.GITHUB_RUN_ID
      ? `${env.GITHUB_SERVER_URL}/${env.GITHUB_REPOSITORY}/actions/runs/${env.GITHUB_RUN_ID}`
      : null;

  console.log('=== Feedback Auto-Fix Receiver ===');
  console.log(JSON.stringify({
    feedbackId: payload.feedbackId,
    title: payload.title,
    issueNumber: payload.issueNumber,
    matchedFiles,
    missingSuggested,
    mode: env.GEMINI_API_KEY ? 'gemini-api' : 'agy-quota-first',
  }, null, 2));

  const geminiKey = (env.GEMINI_API_KEY || '').trim();

  // Mode B: AGY-quota-first mode (no GEMINI_API_KEY secret configured)
  if (!geminiKey) {
    if (payload.issueNumber && (env.GITHUB_TOKEN || env.GH_TOKEN) && env.GITHUB_REPOSITORY) {
      await addIssueLabel(payload.issueNumber, 'agy-auto-fix-ready', env);
      const matchedList = matchedFiles.length
        ? matchedFiles.map((f) => `- \`${f}\``).join('\n')
        : '- (no direct `src/` keyword match; inspect `src/App.tsx`)';
      const missingNote = missingSuggested.length
        ? `\n**Ignored non-existent suggested paths:** ${missingSuggested.map((f) => `\`${f}\``).join(', ')}`
        : '';
      const commentBody = [
        `### AGY Auto-Fix Ready (\`agy-auto-fix-ready\`)`,
        `**Feedback ID:** \`${payload.feedbackId}\``,
        `**Title:** ${payload.title}`,
        runUrl ? `**Workflow Run:** ${runUrl}` : null,
        ``,
        `**Real Matched Repo Files:**`,
        matchedList,
        missingNote || null,
        payload.actionPlan ? `\n**Action Plan:**\n${payload.actionPlan}` : null,
        `\n_No \`GEMINI_API_KEY\` secret configured — queued cleanly for Antigravity Cloud \`/automation\` on AGY quota._`,
      ]
        .filter((line) => line !== null)
        .join('\n');

      await postIssueComment(payload.issueNumber, commentBody, env);
    } else {
      console.log('AGY-quota-first mode: skipped Gemini API call cleanly.');
    }
    return { mode: 'agy-quota-first', matchedFiles };
  }

  // Mode A: GEMINI_API_KEY is configured — generate, verify, branch, commit, push, open PR
  const model = (env.GEMINI_MODEL || 'gemini-2.5-flash').trim();
  const plan = await callGeminiForEdits(payload, matchedFiles, repoRoot, geminiKey, model);
  const edits = Array.isArray(plan?.edits) ? plan.edits : [];
  const { applied, rejected } = applyStructuredEdits(edits, realFilesSet, repoRoot);

  if (applied.length === 0) {
    console.log('No valid edits applied:', rejected);
    if (payload.issueNumber) {
      await addIssueLabel(payload.issueNumber, 'agy-auto-fix-ready', env);
      await postIssueComment(
        payload.issueNumber,
        [
          `### Autonomous Fix Fallback — Needs AGY Review`,
          `Gemini did not produce an applicable edit against real \`src/\` files.`,
          matchedFiles.length ? `**Matched Files:** ${matchedFiles.map((f) => `\`${f}\``).join(', ')}` : null,
          runUrl ? `**Workflow Run:** ${runUrl}` : null,
        ]
          .filter(Boolean)
          .join('\n'),
        env,
      );
    }
    return { mode: 'gemini-no-edits', applied, rejected };
  }

  try {
    runChecks(repoRoot);
  } catch (err) {
    execFileSync('git', ['checkout', '--', '.'], { cwd: repoRoot, stdio: 'inherit' });
    if (payload.issueNumber) {
      await addIssueLabel(payload.issueNumber, 'agy-auto-fix-ready', env);
      await postIssueComment(
        payload.issueNumber,
        `### Autonomous Fix Build Check Failed\nReverted candidate edits and labeled \`agy-auto-fix-ready\` for AGY review.\n\`\`\`\n${String(err instanceof Error ? err.message : err).slice(0, 800)}\n\`\`\``,
        env,
      );
    }
    throw err;
  }

  const branchName = `auto-fix/${sanitizeBranchSuffix(payload.feedbackId)}`;
  runCommand('git', ['config', 'user.name', 'sources-bible-bot'], repoRoot);
  runCommand('git', ['config', 'user.email', 'sources-bible-bot@users.noreply.github.com'], repoRoot);
  runCommand('git', ['checkout', '-B', branchName], repoRoot);
  runCommand('git', ['add', ...applied], repoRoot);
  runCommand('git', ['commit', '-m', `fix(feedback): ${payload.title.slice(0, 72)}`], repoRoot);
  runCommand('git', ['push', '-u', 'origin', branchName, '--force-with-lease'], repoRoot);

  const defaultBranch = (env.GITHUB_REF_NAME || 'main').trim() || 'main';
  const prBody = [
    plan?.summary || payload.summary || payload.actionPlan || 'Automated fix from user feedback.',
    '',
    `**Modified Files:**`,
    ...applied.map((f) => `- \`${f}\``),
    '',
    payload.issueNumber ? `Closes #${payload.issueNumber}` : '',
  ]
    .filter((l) => l !== '')
    .join('\n');

  const pr = await githubRequest(
    '/pulls',
    'POST',
    {
      title: `fix(feedback): ${payload.title.slice(0, 72)}`,
      head: branchName,
      base: defaultBranch,
      body: prBody,
    },
    env,
  );

  if (payload.issueNumber && pr?.html_url) {
    await postIssueComment(
      payload.issueNumber,
      `### Autonomous Fix PR Opened\nOpened ${pr.html_url} from \`${branchName}\` after passing \`npm run build\`${runUrl ? ` ([workflow run](${runUrl}))` : ''}.`,
      env,
    );
  }

  return { mode: 'gemini-pr', branchName, prUrl: pr?.html_url || null, applied };
}

const isCliEntry =
  process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isCliEntry) {
  runAutoFix().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
