import { assetUrl } from './assetUrl';

export type ShareCardFormat = 'slide' | 'social';

export interface ShareCardBoxPct {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface VerseShareCardPayload {
  kind: 'verse';
  bookName: string;
  bookId: string;
  chapter: number;
  verse: number;
  translationLabel: string;
  englishText: string;
  highlightedEnglishPhrase?: string;
  accentColor: string;
  goldColor: string;
  // Selected word study
  scrollLetters: string;
  originalWord: string;
  transliteration?: string;
  pronunciation?: string;
  partOfSpeech?: string;
  strongs?: string;
  gloss: string;
  shortDef?: string;
  isHebrew: boolean;
  // Active manuscript visual
  manuscriptName?: string;
  manuscriptSiglum?: string;
  manuscriptDate?: string;
  manuscriptFolio?: string;
  imagePath?: string;
  imageCredit?: string;
  /** Crop region around the verse on the scroll (in % of image) */
  verseCropPct?: ShareCardBoxPct;
  /** Exact word bounding box on the scroll (in % of image) */
  wordBoxPct?: ShareCardBoxPct;
  /** Additional bounding boxes when a word wraps across manuscript lines */
  extraWordBoxesPct?: ShareCardBoxPct[];
  shareUrl: string;
}

export interface SourceShareCardPayload {
  kind: 'source';
  manuscriptId: string;
  name: string;
  siglum: string;
  traditionLabel: string;
  traditionColor: string;
  dateDisplay: string;
  ageYears: number;
  language: string;
  repository: string;
  significance: string;
  imagePath?: string;
  imageCredit?: string;
  bookCount: number;
  shareUrl: string;
}

export type ShareCardPayload = VerseShareCardPayload | SourceShareCardPayload;

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length >= maxLines - 1) {
        // Pack remaining words on last line with ellipsis if needed
        const rest = [current, ...words.slice(i + 1)].join(' ');
        let clipped = rest;
        while (clipped.length > 4 && ctx.measureText(`${clipped}…`).width > maxWidth) {
          clipped = clipped.slice(0, -1).trimEnd();
        }
        lines.push(clipped === rest ? rest : `${clipped}…`);
        return lines;
      }
    }
  }
  lines.push(current);
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawParchmentCanvasChrome(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  accentColor: string,
  goldColor: string
): void {
  // Warm archival museum parchment gradient
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#FCF9F1');
  bg.addColorStop(0.55, '#F8F2E4');
  bg.addColorStop(1, '#F1E8D4');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Top leather accent ribbon
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 0, W, 12);

  // Gold hairline inset border
  ctx.strokeStyle = goldColor;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 30, W - 48, H - 54);
  ctx.globalAlpha = 1;
}

function drawCroppedScrollRegion(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  cropPct: ShareCardBoxPct | undefined,
  highlightPct: ShareCardBoxPct | undefined,
  isLoupe: boolean,
  extraHighlightsPct?: ShareCardBoxPct[]
): void {
  ctx.save();
  drawRoundedRect(ctx, dx, dy, dw, dh, 14);
  ctx.clip();

  ctx.fillStyle = '#1E1A15';
  ctx.fillRect(dx, dy, dw, dh);

  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;

  // Source rectangle in natural pixels
  let sx = 0;
  let sy = 0;
  let sw = iw;
  let sh = ih;

  if (cropPct && cropPct.width > 0 && cropPct.height > 0) {
    sx = (cropPct.x / 100) * iw;
    sy = (cropPct.y / 100) * ih;
    sw = Math.min(iw - sx, (cropPct.width / 100) * iw);
    sh = Math.min(ih - sy, (cropPct.height / 100) * ih);
  }

  // Adjust source crop to match target box aspect ratio cleanly without distortion,
  // keeping the highlighted word centered when narrowing a wide strip image.
  const targetAspect = dw / dh;
  const srcAspect = sw / sh;
  const focusCx =
    highlightPct && highlightPct.width > 0
      ? ((highlightPct.x + highlightPct.width / 2) / 100) * iw
      : sx + sw / 2;
  const focusCy =
    highlightPct && highlightPct.height > 0
      ? ((highlightPct.y + highlightPct.height / 2) / 100) * ih
      : sy + sh / 2;

  if (srcAspect > targetAspect) {
    const desiredSh = sw / targetAspect;
    if (desiredSh <= ih) {
      sy = Math.max(0, Math.min(ih - desiredSh, focusCy - desiredSh / 2));
      sh = desiredSh;
    } else {
      const desiredSw = sh * targetAspect;
      sx = Math.max(0, Math.min(iw - desiredSw, focusCx - desiredSw / 2));
      sw = desiredSw;
    }
  } else {
    const desiredSw = sh * targetAspect;
    if (desiredSw <= iw) {
      sx = Math.max(0, Math.min(iw - desiredSw, focusCx - desiredSw / 2));
      sw = desiredSw;
    } else {
      const desiredSh = sw / targetAspect;
      sy = Math.max(0, Math.min(ih - desiredSh, focusCy - desiredSh / 2));
      sh = desiredSh;
    }
  }

  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);

  // Subtle dark vignette around edges for scroll contrast
  const vig = ctx.createRadialGradient(
    dx + dw / 2,
    dy + dh / 2,
    Math.min(dw, dh) * 0.34,
    dx + dw / 2,
    dy + dh / 2,
    Math.max(dw, dh) * 0.72
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(18,12,6,0.28)');
  ctx.fillStyle = vig;
  ctx.fillRect(dx, dy, dw, dh);

  // Draw golden highlight box(es) around the selected word's exact ink strokes
  const boxesToDraw = [highlightPct, ...(extraHighlightsPct ?? [])].filter(
    (b): b is ShareCardBoxPct => Boolean(b && b.width > 0 && b.height > 0)
  );
  for (const boxPct of boxesToDraw) {
    const hx = (boxPct.x / 100) * iw;
    const hy = (boxPct.y / 100) * ih;
    const hw = (boxPct.width / 100) * iw;
    const hh = (boxPct.height / 100) * ih;

    const rx = dx + ((hx - sx) / sw) * dw;
    const ry = dy + ((hy - sy) / sh) * dh;
    const rw = (hw / sw) * dw;
    const rh = (hh / sh) * dh;

    ctx.fillStyle = isLoupe ? 'rgba(244, 200, 92, 0.14)' : 'rgba(244, 200, 92, 0.22)';
    drawRoundedRect(ctx, rx - 3, ry - 3, rw + 6, rh + 6, 6);
    ctx.fill();

    ctx.strokeStyle = '#F6CA59';
    ctx.lineWidth = isLoupe ? 3.2 : 3.6;
    drawRoundedRect(ctx, rx - 3, ry - 3, rw + 6, rh + 6, 6);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 250, 224, 0.85)';
    ctx.lineWidth = 1.2;
    drawRoundedRect(ctx, rx - 5, ry - 5, rw + 10, rh + 10, 8);
    ctx.stroke();
  }

  ctx.restore();

  // Crisp gold-bronze frame around the photo
  ctx.strokeStyle = 'rgba(164, 128, 66, 0.65)';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, dx, dy, dw, dh, 14);
  ctx.stroke();
}

function drawFooter(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  leftText: string,
  shareUrl: string
): void {
  const y = H - 46;
  ctx.strokeStyle = 'rgba(164, 134, 84, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(52, y - 24);
  ctx.lineTo(W - 52, y - 24);
  ctx.stroke();

  const innerW = W - 104;
  ctx.fillStyle = '#5D5244';
  ctx.font = '500 17px "Inter", system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(leftText, 52, y, innerW * 0.46);

  const cleanUrl = shareUrl.replace(/^https?:\/\//, '');
  ctx.fillStyle = '#7D5918';
  ctx.font = '600 15px "JetBrains Mono", ui-monospace, monospace';
  ctx.textAlign = 'right';
  ctx.fillText(cleanUrl, W - 52, y, innerW * 0.48);
}

export async function renderShareCardToCanvas(
  canvas: HTMLCanvasElement,
  payload: ShareCardPayload,
  format: ShareCardFormat
): Promise<void> {
  const W = format === 'slide' ? 1600 : 1080;
  const H = format === 'slide' ? 900 : 1350;
  canvas.width = W;
  canvas.height = H;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  if (payload.kind === 'source') {
    await renderSourceCard(ctx, W, H, payload, format);
  } else {
    await renderVerseCard(ctx, W, H, payload, format);
  }
}

async function renderVerseCard(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: VerseShareCardPayload,
  format: ShareCardFormat
): Promise<void> {
  drawParchmentCanvasChrome(ctx, W, H, p.accentColor, p.goldColor);

  const img = p.imagePath ? await loadImage(assetUrl(p.imagePath)) : null;

  const padX = 56;
  const isSlide = format === 'slide';

  // Top Header Row
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#7D5918';
  ctx.font = `700 ${isSlide ? 17 : 18}px "JetBrains Mono", ui-monospace, monospace`;
  ctx.fillText('SOURCES BIBLE  ·  ORIGINAL SCROLL & WORD PROVENANCE', padX, 74);

  // Reference Heading
  ctx.fillStyle = '#1E1B18';
  ctx.font = `700 ${isSlide ? 50 : 54}px "Cormorant Garamond", Georgia, serif`;
  const refLabel = `${p.bookName} ${p.chapter}:${p.verse}`;
  ctx.fillText(refLabel, padX, isSlide ? 128 : 134);

  // Translation & Witness Age pill on top-right
  const rightBadge = [p.translationLabel, p.manuscriptSiglum, p.manuscriptDate]
    .filter(Boolean)
    .join('  ·  ');
  if (rightBadge) {
    ctx.font = `600 ${isSlide ? 17 : 18}px "JetBrains Mono", ui-monospace, monospace`;
    const bw = Math.min(ctx.measureText(rightBadge).width + 32, W * 0.5);
    const bx = W - padX - bw;
    const by = isSlide ? 90 : 94;
    ctx.fillStyle = 'rgba(139, 98, 28, 0.10)';
    drawRoundedRect(ctx, bx, by, bw, 38, 19);
    ctx.fill();
    ctx.strokeStyle = 'rgba(139, 98, 28, 0.35)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#6B4911';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(rightBadge, bx + bw / 2, by + 19, bw - 20);
  }

  // English Verse Strip with Ochre Left Rule
  const verseY = isSlide ? 156 : 164;
  ctx.fillStyle = '#B88428';
  ctx.fillRect(padX, verseY, 4, isSlide ? 68 : 96);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#24201C';
  ctx.font = `italic 600 ${isSlide ? 26 : 30}px "Cormorant Garamond", Georgia, serif`;
  const engLines = wrapText(ctx, `“${p.englishText}”`, W - padX * 2 - 22, isSlide ? 2 : 3);
  engLines.forEach((line, idx) => {
    ctx.fillText(line, padX + 20, verseY + idx * (isSlide ? 33 : 38));
  });

  const contentTop = verseY + Math.max(isSlide ? 84 : 118, engLines.length * (isSlide ? 34 : 39) + 20);

  const allWordBoxes = [p.wordBoxPct, ...(p.extraWordBoxesPct ?? [])].filter(
    (b): b is ShareCardBoxPct => Boolean(b && b.width > 0 && b.height > 0)
  );
  const loupeFocusBox =
    allWordBoxes.length > 0
      ? allWordBoxes.reduce((best, cur) => (cur.width > best.width ? cur : best))
      : undefined;
  const secondaryWordBoxes = allWordBoxes.filter((b) => b !== loupeFocusBox);

  // Compute loupe crop around loupeFocusBox (tightly magnified ~3.2x view of the exact ink strokes)
  let loupeCrop: ShareCardBoxPct | undefined;
  if (loupeFocusBox && loupeFocusBox.width > 0) {
    const padW = Math.max(loupeFocusBox.width * 1.15, 7);
    const padH = Math.max(loupeFocusBox.height * 2.2, 4.5);
    const lx = Math.max(0, loupeFocusBox.x - padW * 0.5);
    const ly = Math.max(0, loupeFocusBox.y - padH * 0.5);
    loupeCrop = {
      x: lx,
      y: ly,
      width: Math.min(100 - lx, loupeFocusBox.width + padW),
      height: Math.min(100 - ly, loupeFocusBox.height + padH),
    };
  }

  if (isSlide) {
    // 16:9 Slide Layout: Left = Ancient Scroll Photo (58%), Right = Magnified Loupe + Word/Pronunciation/Definition (42%)
    const gap = 32;
    const leftW = Math.round((W - padX * 2 - gap) * 0.56);
    const rightW = W - padX * 2 - gap - leftW;
    const panelH = H - contentTop - 92;

    if (img) {
      drawCroppedScrollRegion(
        ctx,
        img,
        padX,
        contentTop,
        leftW,
        panelH,
        p.verseCropPct,
        loupeFocusBox,
        false,
        secondaryWordBoxes
      );
      // Scroll label pill inside bottom-left of photo
      const caption = [p.manuscriptName, p.manuscriptFolio].filter(Boolean).join(' · ');
      if (caption) {
        ctx.font = '600 15px "Inter", system-ui, sans-serif';
        const cw = Math.min(ctx.measureText(caption).width + 26, leftW - 24);
        ctx.fillStyle = 'rgba(20, 16, 12, 0.78)';
        drawRoundedRect(ctx, padX + 14, contentTop + panelH - 44, cw, 30, 8);
        ctx.fill();
        ctx.fillStyle = '#F7EFE0';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(caption, padX + 27, contentTop + panelH - 29, cw - 20);
      }
    } else {
      drawArchivalTextFallback(ctx, padX, contentTop, leftW, panelH, p);
    }

    // Right column: Top = Stroke Loupe (46% height), Bottom = Word + Pronunciation + Definition card
    const rx = padX + leftW + gap;
    const loupeH = img && loupeCrop ? Math.round(panelH * 0.44) : 0;

    if (img && loupeCrop) {
      drawCroppedScrollRegion(
        ctx,
        img,
        rx,
        contentTop,
        rightW,
        loupeH,
        loupeCrop,
        loupeFocusBox,
        true,
        secondaryWordBoxes
      );
      ctx.fillStyle = 'rgba(20, 16, 12, 0.76)';
      drawRoundedRect(ctx, rx + 12, contentTop + 12, 178, 28, 7);
      ctx.fill();
      ctx.fillStyle = '#F6CA59';
      ctx.font = '700 13px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('MAGNIFIED INK LOUPE', rx + 22, contentTop + 26);
    }

    const cardY = loupeH > 0 ? contentTop + loupeH + 18 : contentTop;
    const cardH = H - 92 - cardY;
    drawWordStudyBox(ctx, rx, cardY, rightW, cardH, p, true);
  } else {
    // 4:5 Social Layout: Stacked Scroll Photo -> Side-by-side Loupe + Word Study -> Definition
    const usableW = W - padX * 2;
    const scrollH = img ? 430 : 210;

    if (img) {
      drawCroppedScrollRegion(
        ctx,
        img,
        padX,
        contentTop,
        usableW,
        scrollH,
        p.verseCropPct,
        loupeFocusBox,
        false,
        secondaryWordBoxes
      );
      const caption = [p.manuscriptName, p.manuscriptFolio].filter(Boolean).join(' · ');
      if (caption) {
        ctx.font = '600 16px "Inter", system-ui, sans-serif';
        const cw = Math.min(ctx.measureText(caption).width + 26, usableW - 24);
        ctx.fillStyle = 'rgba(20, 16, 12, 0.78)';
        drawRoundedRect(ctx, padX + 14, contentTop + scrollH - 46, cw, 32, 8);
        ctx.fill();
        ctx.fillStyle = '#F7EFE0';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(caption, padX + 27, contentTop + scrollH - 30, cw - 20);
      }
    } else {
      drawArchivalTextFallback(ctx, padX, contentTop, usableW, scrollH, p);
    }

    let cursorY = contentTop + scrollH + 22;
    if (img && loupeCrop) {
      const loupeH = 196;
      drawCroppedScrollRegion(
        ctx,
        img,
        padX,
        cursorY,
        usableW,
        loupeH,
        loupeCrop,
        loupeFocusBox,
        true,
        secondaryWordBoxes
      );
      ctx.fillStyle = 'rgba(20, 16, 12, 0.76)';
      drawRoundedRect(ctx, padX + 14, cursorY + 12, 190, 28, 7);
      ctx.fill();
      ctx.fillStyle = '#F6CA59';
      ctx.font = '700 13px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('MAGNIFIED INK LOUPE', padX + 24, cursorY + 26);
      cursorY += loupeH + 22;
    }

    const cardH = H - 92 - cursorY;
    drawWordStudyBox(ctx, padX, cursorY, usableW, cardH, p, false);
  }

  const footerLeft = [
    p.manuscriptName ? `${p.manuscriptName}${p.manuscriptDate ? ` (${p.manuscriptDate})` : ''}` : 'SOURCES Bible Archival Study',
    p.imageCredit ? p.imageCredit.split('—')[0].trim() : null,
  ]
    .filter(Boolean)
    .join('  ·  ');

  drawFooter(ctx, W, H, footerLeft, p.shareUrl);
}

function drawArchivalTextFallback(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  p: VerseShareCardPayload
): void {
  ctx.fillStyle = '#F3EAD7';
  drawRoundedRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(164, 128, 66, 0.45)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = '#7D5918';
  ctx.font = '700 15px "JetBrains Mono", ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    p.isHebrew ? 'ANCIENT UNPOINTED HEBREW LETTERS' : 'ANCIENT SCRIPTIO CONTINUA',
    x + w / 2,
    y + h * 0.34
  );

  ctx.fillStyle = '#2A2116';
  ctx.font = `700 44px ${p.isHebrew ? '"SBL Hebrew", "Ezra SIL", serif' : '"Gentium Plus", Georgia, serif'}`;
  ctx.fillText(p.scrollLetters || p.originalWord, x + w / 2, y + h * 0.56, w - 56);
}

function drawWordStudyBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  p: VerseShareCardPayload,
  compact: boolean
): void {
  ctx.fillStyle = 'rgba(255, 252, 245, 0.92)';
  drawRoundedRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(176, 144, 86, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const px = x + 26;
  let cy = y + 24;

  // Top label row: Scroll Letters + Strong's
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#7D5918';
  ctx.font = '700 13px "JetBrains Mono", ui-monospace, monospace';
  const metaHeader = ['WORD & PRONUNCIATION', p.strongs, p.partOfSpeech]
    .filter(Boolean)
    .join('  ·  ');
  ctx.fillText(metaHeader, px, cy, w - 52);
  cy += 26;

  // Original Word + Scroll Letters side-by-side
  ctx.fillStyle = '#1E1B18';
  ctx.font = `700 ${compact ? 34 : 40}px ${p.isHebrew ? '"SBL Hebrew", serif' : '"Cormorant Garamond", Georgia, serif'}`;
  ctx.fillText(p.originalWord || p.scrollLetters, px, cy, w * 0.56);

  if (p.scrollLetters && p.scrollLetters !== p.originalWord) {
    ctx.textAlign = 'right';
    ctx.fillStyle = '#7A5416';
    ctx.font = `700 ${compact ? 22 : 26}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.fillText(p.scrollLetters, x + w - 26, cy + 8, w * 0.38);
    ctx.textAlign = 'left';
  }
  cy += compact ? 46 : 54;

  // Pronunciation line (prominent!)
  const pronParts = [
    p.transliteration,
    p.pronunciation ? `/${p.pronunciation}/` : undefined,
  ].filter(Boolean);
  if (pronParts.length > 0) {
    ctx.fillStyle = '#5F4620';
    ctx.font = `italic 600 ${compact ? 22 : 25}px "Cormorant Garamond", Georgia, serif`;
    ctx.fillText(pronParts.join('   '), px, cy, w - 52);
    cy += compact ? 34 : 38;
  }

  // Hairline divider
  ctx.strokeStyle = 'rgba(176, 144, 86, 0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(px, cy);
  ctx.lineTo(x + w - 26, cy);
  ctx.stroke();
  cy += 14;

  // Gloss + Definition
  ctx.fillStyle = '#1E1B18';
  ctx.font = `600 ${compact ? 21 : 24}px "Inter", system-ui, sans-serif`;
  const glossText = `“${p.gloss}”`;
  ctx.fillText(glossText, px, cy, w - 52);
  cy += compact ? 30 : 34;

  if (p.shortDef && p.shortDef.toLowerCase() !== p.gloss.toLowerCase()) {
    ctx.fillStyle = '#4A4035';
    ctx.font = `400 ${compact ? 17 : 20}px "Inter", system-ui, sans-serif`;
    const defLines = wrapText(ctx, p.shortDef, w - 52, compact ? 3 : 4);
    defLines.forEach((line, i) => {
      if (cy + i * (compact ? 24 : 28) < y + h - 18) {
        ctx.fillText(line, px, cy + i * (compact ? 24 : 28));
      }
    });
  }
}

async function renderSourceCard(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: SourceShareCardPayload,
  format: ShareCardFormat
): Promise<void> {
  drawParchmentCanvasChrome(ctx, W, H, p.traditionColor, '#C89E4A');
  const img = p.imagePath ? await loadImage(assetUrl(p.imagePath)) : null;

  const padX = 56;
  const isSlide = format === 'slide';

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = p.traditionColor;
  ctx.font = '700 17px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(`SOURCES BIBLE  ·  ${p.traditionLabel.toUpperCase()}`, padX, 74);

  ctx.fillStyle = '#1E1B18';
  ctx.font = `700 ${isSlide ? 48 : 50}px "Cormorant Garamond", Georgia, serif`;
  ctx.fillText(p.name, padX, isSlide ? 130 : 134, W - padX * 2);

  // Meta pills
  const metaText = `${p.siglum}  ·  ${p.dateDisplay}  ·  ~${p.ageYears.toLocaleString()} yrs old  ·  ${p.language}`;
  ctx.fillStyle = '#5D5244';
  ctx.font = '600 18px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(metaText, padX, isSlide ? 168 : 174, W - padX * 2);

  const bodyTop = isSlide ? 196 : 208;

  if (isSlide) {
    const gap = 36;
    const leftW = Math.round((W - padX * 2 - gap) * 0.54);
    const rightW = W - padX * 2 - gap - leftW;
    const panelH = H - bodyTop - 92;

    if (img) {
      drawCroppedScrollRegion(ctx, img, padX, bodyTop, leftW, panelH, undefined, undefined, false);
    }

    const rx = img ? padX + leftW + gap : padX;
    const rw = img ? rightW : W - padX * 2;
    drawSourceSummaryPanel(ctx, rx, bodyTop, rw, panelH, p, true);
  } else {
    const usableW = W - padX * 2;
    const imgH = img ? 580 : 0;
    if (img) {
      drawCroppedScrollRegion(ctx, img, padX, bodyTop, usableW, imgH, undefined, undefined, false);
    }
    const cardY = img ? bodyTop + imgH + 26 : bodyTop;
    const cardH = H - 92 - cardY;
    drawSourceSummaryPanel(ctx, padX, cardY, usableW, cardH, p, false);
  }

  drawFooter(
    ctx,
    W,
    H,
    `${p.repository}${p.imageCredit ? `  ·  ${p.imageCredit.split('—')[0].trim()}` : ''}`,
    p.shareUrl
  );
}

function drawSourceSummaryPanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  p: SourceShareCardPayload,
  compact: boolean
): void {
  ctx.fillStyle = 'rgba(255, 252, 245, 0.92)';
  drawRoundedRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(176, 144, 86, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const px = x + 30;
  let cy = y + 32;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#7D5918';
  ctx.font = '700 14px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('HISTORICAL SIGNIFICANCE', px, cy);
  cy += 28;

  ctx.fillStyle = '#24201C';
  ctx.font = `400 ${compact ? 22 : 24}px "Cormorant Garamond", Georgia, serif`;
  const lines = wrapText(ctx, p.significance, w - 60, compact ? 9 : 7);
  lines.forEach((line, i) => {
    ctx.fillText(line, px, cy + i * (compact ? 31 : 33));
  });

  const statsY = y + h - 86;
  ctx.strokeStyle = 'rgba(176, 144, 86, 0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(px, statsY - 16);
  ctx.lineTo(x + w - 30, statsY - 16);
  ctx.stroke();

  ctx.fillStyle = '#5D5244';
  ctx.font = '600 16px "Inter", system-ui, sans-serif';
  ctx.fillText(`Repository: ${p.repository}`, px, statsY, w - 60);
  ctx.fillStyle = '#7D5918';
  ctx.font = '600 15px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(
    `Attests ${p.bookCount} biblical ${p.bookCount === 1 ? 'book' : 'books'}  ·  ${p.dateDisplay}`,
    px,
    statsY + 28,
    w - 60
  );
}
