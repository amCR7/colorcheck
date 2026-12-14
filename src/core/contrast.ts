import { rgbToLinear } from './srgb.ts';
import type { Rgb } from './types.ts';

/** Luminancia relativa WCAG 2.x de un color sRGB. */
export function relativeLuminance(rgb: Rgb): number {
  const [r, g, b] = rgbToLinear(rgb);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Razón de contraste WCAG 2.x, en [1, 21]. */
export function contrastRatio(a: Rgb, b: Rgb): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}
