const DEFAULT_TITLE = 'SOURCES Bible — Ancient Manuscripts & Textual Transmission';
const DEFAULT_DESCRIPTION =
  'An archival interactive exploration of the ancient Dead Sea Scrolls, Septuagint, early papyri, and critical transmission behind all 66 books of the Bible.';
const DEFAULT_IMAGE_PATH = '/images/manuscripts/1qisa-a.jpg';

const BOT_UA =
  /bot|crawler|spider|facebookexternalhit|Facebot|Twitterbot|Slackbot|Discordbot|WhatsApp|iMessage|Applebot|LinkedInBot|TelegramBot|Embedly|Quora|Pinterest/i;

function escapeAttr(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlText(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const pathParts = url.pathname
    .replace(/^\/+|\/+$/g, '')
    .split('/')
    .filter(Boolean)
    .map((p) => {
      try {
        return decodeURIComponent(p);
      } catch {
        return p;
      }
    });

  const hasQueryDeepLink =
    url.searchParams.has('book') ||
    url.searchParams.has('source') ||
    url.searchParams.has('section') ||
    url.searchParams.has('example');

  // Fetch the SPA shell directly by URL so HTMLRewriter always receives 200 HTML
  const indexRes = await env.ASSETS.fetch(new Request(new URL('/index.html', url.origin)));
  if (!indexRes.ok) {
    return indexRes;
  }

  const ua = request.headers.get('user-agent') || '';
  if (pathParts.length === 0 && !hasQueryDeepLink && !BOT_UA.test(ua)) {
    return indexRes;
  }

  let meta = { books: {}, manuscripts: {}, storyExamples: {}, spotlights: {} };
  try {
    const metaRes = await env.ASSETS.fetch(new Request(new URL('/og-meta.json', url.origin)));
    if (metaRes.ok) {
      const parsed = await metaRes.json();
      if (parsed && typeof parsed === 'object') {
        meta = {
          books: parsed.books || {},
          manuscripts: parsed.manuscripts || {},
          storyExamples: parsed.storyExamples || {},
          spotlights: parsed.spotlights || {},
        };
      }
    }
  } catch {
    // Fall back to default metadata if og-meta.json cannot be read
  }

  let title = DEFAULT_TITLE;
  let description = DEFAULT_DESCRIPTION;
  let imagePath = DEFAULT_IMAGE_PATH;
  let ogType = pathParts.length > 0 || hasQueryDeepLink ? 'article' : 'website';

  const first = (pathParts[0] || '').toLowerCase();
  const queryBook = (url.searchParams.get('book') || '').trim().toLowerCase();
  const querySource = (url.searchParams.get('source') || '').trim();
  const querySection = (url.searchParams.get('section') || '').trim().toLowerCase();
  const queryExample = (url.searchParams.get('example') || '').trim().toLowerCase();

  // Route 1: /story[/<exampleId>] or ?section=story
  if (first === 'story' || querySection === 'story') {
    const exId = (first === 'story' && pathParts[1] ? pathParts[1] : queryExample).toLowerCase();
    const ex = exId ? meta.storyExamples[exId] : null;
    if (ex) {
      title = `${ex.ref} — ${ex.title} | Story · SOURCES Bible`;
      description = ex.summary || DEFAULT_DESCRIPTION;
      const ms = ex.msId ? meta.manuscripts[ex.msId] : null;
      imagePath = ex.img || ms?.img || DEFAULT_IMAGE_PATH;
    } else {
      title = 'How the Bible Reached Your Hands — Manuscript Story · SOURCES Bible';
      description =
        'Read the archival transmission essay and inspect six pivotal passages on real Dead Sea Scrolls, papyri, and 4th-century uncial plates.';
      imagePath = '/images/dss/1qisa-a/col_44.jpg';
    }
  }
  // Route 2: /sources/<msId>, /manuscripts/<msId>, or ?source=<msId>
  else if (
    ((first === 'sources' || first === 'manuscripts') && pathParts[1]) ||
    querySource
  ) {
    const msId =
      first === 'sources' || first === 'manuscripts' ? pathParts[1] : querySource;
    const ms = meta.manuscripts[msId];
    if (ms) {
      title = `${ms.name} (${ms.siglum}, ${ms.date}) — SOURCES Bible`;
      description = `Inspect ${ms.name} (${ms.date}) and explore the biblical books and chapters it preserves.`;
      if (ms.img) imagePath = ms.img;
    }
  }
  // Route 3: /<bookId>[/<chapter>[/<verse>]] OR ?book=<bookId>&ch=<ch>&verse=<v>&ms=<ms>
  else if ((first && meta.books[first]) || (queryBook && meta.books[queryBook])) {
    const bookKey = first && meta.books[first] ? first : queryBook;
    const book = meta.books[bookKey];

    const rawCh =
      first && meta.books[first]
        ? pathParts[1]
        : url.searchParams.get('ch') ?? url.searchParams.get('chapter');
    const parsedCh = rawCh !== undefined && rawCh !== null ? Number.parseInt(rawCh, 10) : NaN;
    const chapter =
      Number.isInteger(parsedCh) && parsedCh >= 1
        ? Math.min(book.ch || parsedCh, parsedCh)
        : null;

    const rawVerse =
      first && meta.books[first]
        ? pathParts[2]
        : url.searchParams.get('verse') ?? url.searchParams.get('v');
    const parsedVerse =
      chapter && rawVerse !== undefined && rawVerse !== null
        ? Number.parseInt(rawVerse, 10)
        : NaN;
    const verse = Number.isInteger(parsedVerse) && parsedVerse >= 1 ? parsedVerse : null;

    const msParam = (url.searchParams.get('ms') || '').trim();
    const spotlightKey = chapter && verse ? `${bookKey}:${chapter}:${verse}` : '';
    const spotlight = spotlightKey ? meta.spotlights[spotlightKey] : null;

    const msFromParam = msParam && meta.manuscripts[msParam] ? meta.manuscripts[msParam] : null;
    const msFromSpotlight =
      spotlight?.msId && meta.manuscripts[spotlight.msId]
        ? meta.manuscripts[spotlight.msId]
        : null;
    const msDefault =
      book.msId && meta.manuscripts[book.msId] ? meta.manuscripts[book.msId] : null;
    const ms = msFromParam || msFromSpotlight || msDefault;

    if (msParam && spotlight?.byMs?.[msParam]) {
      imagePath = spotlight.byMs[msParam];
    } else if (msParam && msFromParam) {
      if (spotlight && spotlight.msId === msParam && spotlight.img) {
        imagePath = spotlight.img;
      } else {
        imagePath = msFromParam.img || book.img || DEFAULT_IMAGE_PATH;
      }
    } else if (spotlight?.img) {
      imagePath = spotlight.img;
    } else if (ms?.img) {
      imagePath = ms.img;
    } else if (book.img) {
      imagePath = book.img;
    }

    const ref = chapter
      ? verse
        ? `${book.name} ${chapter}:${verse}`
        : `${book.name} ${chapter}`
      : book.name;

    title = ms
      ? `${ref} — ${ms.name} (${ms.siglum}, ${ms.date}) | SOURCES Bible`
      : `${ref} — Ancient Manuscript Witnesses | SOURCES Bible`;

    if (chapter && verse) {
      if (spotlight?.summary) {
        description = ms
          ? `${spotlight.summary} · Witness: ${ms.name} (${ms.siglum}, ${ms.date}).`
          : spotlight.summary;
      } else if (ms) {
        description = `Inspect ${ref} across ancient Hebrew & Greek manuscript witnesses, anchored by ${ms.name} (${ms.siglum}, ${ms.date}).`;
      } else {
        description = `Inspect ${ref} across ancient manuscript witnesses in SOURCES Bible.`;
      }
    } else if (chapter) {
      description = ms
        ? `Read ${ref} with original Hebrew/Greek script, folio photography, and ${book.w} cataloged witnesses back to ${ms.name} (${ms.date}).`
        : `Read ${ref} across ${book.w} cataloged ancient manuscript witnesses in SOURCES Bible.`;
    } else {
      description = ms
        ? `${book.name} preserved across ${book.w} cataloged ancient witnesses, dating back to ${ms.name} (${ms.date}).`
        : `${book.name} preserved across ${book.w} cataloged ancient manuscript witnesses.`;
    }
  }

  const canonicalUrl = url.toString();
  const imageUrl = new URL(imagePath, url.origin).toString();

  const metaTags = [
    `<meta property="og:type" content="${escapeAttr(ogType)}" />`,
    `<meta property="og:site_name" content="SOURCES Bible" />`,
    `<meta property="og:title" content="${escapeAttr(title)}" />`,
    `<meta property="og:description" content="${escapeAttr(description)}" />`,
    `<meta property="og:url" content="${escapeAttr(canonicalUrl)}" />`,
    `<meta property="og:image" content="${escapeAttr(imageUrl)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeAttr(title)}" />`,
    `<meta name="twitter:description" content="${escapeAttr(description)}" />`,
    `<meta name="twitter:image" content="${escapeAttr(imageUrl)}" />`,
  ].join('\n    ');

  const rewritten = new HTMLRewriter()
    .on('title', {
      element(el) {
        el.setInnerContent(escapeHtmlText(title), { html: true });
      },
    })
    .on('meta[name="description"]', {
      element(el) {
        el.setAttribute('content', description);
      },
    })
    .on('head', {
      element(el) {
        el.append(`\n    ${metaTags}\n  `, { html: true });
      },
    })
    .transform(indexRes);

  const headers = new Headers(rewritten.headers);
  headers.set('Cache-Control', 'public, max-age=300, s-maxage=86400');
  headers.set('Content-Type', 'text/html; charset=utf-8');
  return new Response(rewritten.body, {
    status: rewritten.status,
    headers,
  });
}
