/**
 * Loupe geometry calculation for magnified stroke viewers.
 * Computes camera center, magnification scale, and reticle dimensions
 * while cleanly isolating single characters without artificial minimum box restrictions.
 */

export interface ScrollHighlightBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface LoupeGeometry {
  cx: number;
  cy: number;
  scale: number;
  reticleWidthPct: number;
  reticleHeightPct: number;
}

export function computeLoupeGeometry(
  box: ScrollHighlightBox,
  imgAspect: number,
  loupeAspect = 16 / 9,
): LoupeGeometry {
  // Allow small single characters and fragments down to 0.1% without imposing an artificial 2.5% / 1.8% floor
  const rawW = Number.isFinite(box.width) && box.width > 0 ? box.width : 1.0;
  const rawH = Number.isFinite(box.height) && box.height > 0 ? box.height : 1.0;
  const safeW = Math.max(0.1, Math.min(100, rawW));
  const safeH = Math.max(0.1, Math.min(100, rawH));
  const cx = Math.max(0, Math.min(100, box.x + safeW / 2));
  const cy = Math.max(0, Math.min(100, box.y + safeH / 2));

  const scaleX = 56 / safeW;
  const scaleY = (52 * imgAspect) / (safeH * loupeAspect);
  const scale = Math.max(1.8, Math.min(11.5, Math.min(scaleX, scaleY)));

  const reticleWidthPct = Math.min(92, Math.max(0.1, safeW * scale));
  const reticleHeightPct = Math.min(92, Math.max(0.1, (safeH * scale * loupeAspect) / imgAspect));

  return { cx, cy, scale, reticleWidthPct, reticleHeightPct };
}
