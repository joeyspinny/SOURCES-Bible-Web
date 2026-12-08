import * as THREE from 'three';
import type { BookAnalysis } from '../types/bible';
import { getBookBindingPalette, toRomanNumeral } from '../constants/bookBindings';
import { buildGoldFoilSvgString, getBookHologram } from '../data/holograms';

interface BookGoldTexturePair {
  spineTex: THREE.CanvasTexture;
  coverTex: THREE.CanvasTexture;
  disposed: boolean;
}

const textureCache = new Map<string, BookGoldTexturePair>();

function loadSvgAsImage(svgMarkup: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

function drawGoldFiligreeCorner(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  sx: number,
  sy: number,
  gold: string
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sx, sy);
  ctx.strokeStyle = gold;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 22);
  ctx.quadraticCurveTo(0, 0, 22, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(6, 16);
  ctx.quadraticCurveTo(6, 6, 16, 6);
  ctx.stroke();
  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.arc(8, 8, 2.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSpineBase(
  canvas: HTMLCanvasElement,
  book: BookAnalysis,
  artImg: HTMLImageElement | null
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const pal = getBookBindingPalette(book);
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, pal.goldBright);
  grad.addColorStop(0.5, pal.gold);
  grad.addColorStop(1, '#B3852E');

  // Delicate outer vertical gold fillets along spine edges
  ctx.strokeStyle = grad;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.85;
  ctx.strokeRect(10, 14, w - 20, h - 28);

  // Ornamental gold rules framing the 5 raised spine band zones
  const bandYs = [0.13, 0.28, 0.56, 0.74, 0.87];
  for (const frac of bandYs) {
    const y = h * frac;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(14, y - 9);
    ctx.lineTo(w - 14, y - 9);
    ctx.moveTo(14, y + 9);
    ctx.lineTo(w - 14, y + 9);
    ctx.stroke();
  }

  // Roman numeral volume mark in upper panel
  ctx.fillStyle = grad;
  ctx.globalAlpha = 0.95;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 18px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(toRomanNumeral(book.order), w / 2, h * 0.072);

  // Subtle top ornament diamond
  ctx.beginPath();
  ctx.moveTo(w / 2, h * 0.205 - 5);
  ctx.lineTo(w / 2 + 8, h * 0.205);
  ctx.lineTo(w / 2, h * 0.205 + 5);
  ctx.lineTo(w / 2 - 8, h * 0.205);
  ctx.closePath();
  ctx.stroke();

  // Vertical embossed book title in middle compartment
  ctx.save();
  ctx.translate(w / 2, h * 0.42);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = pal.goldBright;
  const titleUpper = book.name.toUpperCase();
  const fontSize = titleUpper.length > 13 ? 16 : titleUpper.length > 9 ? 19 : 22;
  ctx.font = `700 ${fontSize}px "Cormorant Garamond", Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(titleUpper, 0, 0, h * 0.24);
  ctx.restore();

  // Miniature gold conceptual artwork medallion in lower spine compartment
  const medY = h * 0.65;
  const medR = Math.min(w * 0.34, h * 0.068);
  ctx.strokeStyle = grad;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(w / 2, medY, medR + 4, 0, Math.PI * 2);
  ctx.stroke();

  if (artImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(w / 2, medY, medR + 1, 0, Math.PI * 2);
    ctx.clip();
    const artW = medR * 2.15;
    const artH = artW * (200 / 240);
    ctx.drawImage(artImg, w / 2 - artW / 2, medY - artH / 2, artW, artH);
    ctx.restore();
  }

  // Bottom collector monogram flourish
  ctx.fillStyle = grad;
  ctx.font = '600 13px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(book.testament === 'OT' ? 'V · T' : 'N · T', w / 2, h * 0.93);
}

function drawCoverBase(
  canvas: HTMLCanvasElement,
  book: BookAnalysis,
  artImg: HTMLImageElement | null
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const s = w / 384;
  ctx.clearRect(0, 0, w, h);

  const pal = getBookBindingPalette(book);
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, pal.goldBright);
  grad.addColorStop(0.45, pal.gold);
  grad.addColorStop(1, '#AE8028');

  // Double gold filigree border frame
  ctx.strokeStyle = grad;
  ctx.lineWidth = 3.0 * s;
  ctx.strokeRect(18 * s, 20 * s, w - 36 * s, h - 40 * s);
  ctx.lineWidth = 1.4 * s;
  ctx.strokeRect(28 * s, 30 * s, w - 56 * s, h - 60 * s);

  // Corner fleurons
  drawGoldFiligreeCorner(ctx, 30 * s, 32 * s, 1, 1, pal.goldBright);
  drawGoldFiligreeCorner(ctx, w - 30 * s, 32 * s, -1, 1, pal.goldBright);
  drawGoldFiligreeCorner(ctx, 30 * s, h - 32 * s, 1, -1, pal.goldBright);
  drawGoldFiligreeCorner(ctx, w - 30 * s, h - 32 * s, -1, -1, pal.goldBright);

  // Top Roman volume number & hairline
  ctx.fillStyle = pal.goldBright;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${Math.round(18 * s)}px "Cormorant Garamond", Georgia, serif`;
  ctx.fillText(`LIBER ${toRomanNumeral(book.order)}`, w / 2, 58 * s);

  // Book title stamped in gold serif
  const titleUpper = book.name.toUpperCase();
  const baseTitleSize = titleUpper.length > 13 ? 27 : titleUpper.length > 9 ? 33 : 38;
  ctx.font = `700 ${Math.round(baseTitleSize * s)}px "Cormorant Garamond", Georgia, serif`;
  ctx.fillText(titleUpper, w / 2, 102 * s, w - 76 * s);

  // Fine rule under title
  ctx.strokeStyle = grad;
  ctx.lineWidth = 1.5 * s;
  ctx.beginPath();
  ctx.moveTo(w * 0.22, 129 * s);
  ctx.lineTo(w * 0.78, 129 * s);
  ctx.stroke();

  // Generous central ornamental gold medallion framing the book's conceptual SVG artwork
  const cx = w / 2;
  const cy = h * 0.56;
  const rx = w * 0.375;
  const ry = h * 0.275;

  ctx.strokeStyle = grad;
  ctx.lineWidth = 2.6 * s;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx + 7 * s, ry + 7 * s, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 1.2 * s;
  ctx.setLineDash([5 * s, 5 * s]);
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx + 14 * s, ry + 14 * s, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  if (artImg) {
    const artW = rx * 2.02;
    const artH = artW * (200 / 240);
    ctx.drawImage(artImg, cx - artW / 2, cy - artH / 2, artW, artH);
  }

  // Motif subtitle below medallion
  const holo = getBookHologram(book.id);
  if (holo) {
    ctx.fillStyle = pal.goldBright;
    ctx.font = `italic 600 ${Math.round(17 * s)}px "Cormorant Garamond", Georgia, serif`;
    ctx.fillText(holo.title, w / 2, h - 54 * s, w - 84 * s);
  }
}

/**
 * Returns a cached pair of transparent 24k gold-foil textures (spine + cover)
 * for a given book. Draws frame & typography synchronously, then stamps the
 * book's conceptual SVG artwork as soon as the SVG rasterizes (~5–15ms).
 */
export function getOrCreateBookGoldTextures(book: BookAnalysis): BookGoldTexturePair {
  const existing = textureCache.get(book.id);
  if (existing && !existing.disposed) {
    return existing;
  }

  const spineCanvas = document.createElement('canvas');
  spineCanvas.width = 160;
  spineCanvas.height = 512;

  const coverCanvas = document.createElement('canvas');
  coverCanvas.width = 576;
  coverCanvas.height = 768;

  drawSpineBase(spineCanvas, book, null);
  drawCoverBase(coverCanvas, book, null);

  const spineTex = new THREE.CanvasTexture(spineCanvas);
  spineTex.colorSpace = THREE.SRGBColorSpace;
  spineTex.anisotropy = 4;
  spineTex.needsUpdate = true;

  const coverTex = new THREE.CanvasTexture(coverCanvas);
  coverTex.colorSpace = THREE.SRGBColorSpace;
  coverTex.anisotropy = 4;
  coverTex.needsUpdate = true;

  const pair: BookGoldTexturePair = { spineTex, coverTex, disposed: false };
  textureCache.set(book.id, pair);

  const art = getBookHologram(book.id);
  if (art) {
    const svgMarkup = buildGoldFoilSvgString(art, 'tex');
    loadSvgAsImage(svgMarkup)
      .then((img) => {
        if (pair.disposed) return;
        drawSpineBase(spineCanvas, book, img);
        drawCoverBase(coverCanvas, book, img);
        spineTex.needsUpdate = true;
        coverTex.needsUpdate = true;
      })
      .catch(() => {
        // Keep base gold filigree + typography if SVG image decode fails
      });
  }

  return pair;
}
