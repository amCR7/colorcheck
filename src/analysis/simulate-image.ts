import {
  LINEAR_LUT,
  linearToSrgb,
  simulateLinear,
  type CvdType,
  type Mask,
  type RgbaImage,
} from '../core/index.ts';

export function simulateImage(img: RgbaImage, type: CvdType): RgbaImage {
  const out = new Uint8Array(img.data.length);
  for (let i = 0; i < img.data.length; i += 4) {
    const [r, g, b] = simulateLinear(
      [LINEAR_LUT[img.data[i]!]!, LINEAR_LUT[img.data[i + 1]!]!, LINEAR_LUT[img.data[i + 2]!]!],
      type,
    );
    out[i] = Math.round(linearToSrgb(r) * 255);
    out[i + 1] = Math.round(linearToSrgb(g) * 255);
    out[i + 2] = Math.round(linearToSrgb(b) * 255);
    out[i + 3] = 255;
  }
  return { width: img.width, height: img.height, data: out };
}

/** B atenuado con los píxeles que cambian resaltados en magenta. */
export function maskOverlay(base: RgbaImage, mask: Mask): RgbaImage {
  const out = new Uint8Array(base.data.length);
  for (let p = 0; p < mask.data.length; p++) {
    const i = p * 4;
    if (mask.data[p]) {
      out.set([255, 0, 255, 255], i);
    } else {
      for (let k = 0; k < 3; k++) out[i + k] = Math.round(base.data[i + k]! * 0.35 + 255 * 0.65);
      out[i + 3] = 255;
    }
  }
  return { width: base.width, height: base.height, data: out };
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Caja que contiene la máscara, con margen y tamaño mínimo, limitada a la imagen. */
export function maskBox(mask: Mask, margin = 12, minW = 160, minH = 48): Box {
  let x0 = mask.width;
  let y0 = mask.height;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < mask.height; y++) {
    for (let x = 0; x < mask.width; x++) {
      if (!mask.data[y * mask.width + x]) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  if (x1 < 0) return { x: 0, y: 0, w: mask.width, h: mask.height };
  let w = Math.max(x1 - x0 + 1 + 2 * margin, minW);
  let h = Math.max(y1 - y0 + 1 + 2 * margin, minH);
  w = Math.min(w, mask.width);
  h = Math.min(h, mask.height);
  const x = Math.max(0, Math.min(Math.round((x0 + x1) / 2 - w / 2), mask.width - w));
  const y = Math.max(0, Math.min(Math.round((y0 + y1) / 2 - h / 2), mask.height - h));
  return { x, y, w, h };
}

export function cropImage(img: RgbaImage, box: Box): RgbaImage {
  const out = new Uint8Array(box.w * box.h * 4);
  for (let y = 0; y < box.h; y++) {
    const src = ((box.y + y) * img.width + box.x) * 4;
    out.set(img.data.subarray(src, src + box.w * 4), y * box.w * 4);
  }
  return { width: box.w, height: box.h, data: out };
}
