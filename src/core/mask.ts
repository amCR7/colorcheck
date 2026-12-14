import { ciede2000 } from './deltaE.ts';
import { linearRgbToLab } from './lab.ts';
import { simulateLinear } from './simulate.ts';
import { LINEAR_LUT } from './srgb.ts';
import type { CvdType, LinearRgb, RgbaImage } from './types.ts';

export interface Mask {
  readonly width: number;
  readonly height: number;
  /** 1 = píxel que cambia entre A y B. */
  readonly data: Uint8Array;
  readonly count: number;
}

export interface MaskOptions {
  /** ΔE00 (sin simular) por encima del cual un píxel cuenta como cambiado. */
  epsilon: number;
  /** Elimina píxeles sin ningún vecino cambiado (ruido aislado). */
  removeIsolated: boolean;
}

export const DEFAULT_MASK_OPTIONS: MaskOptions = { epsilon: 1.0, removeIsolated: true };

export class ImageSizeMismatchError extends Error {
  constructor(a: RgbaImage, b: RgbaImage) {
    super(`Las imágenes no son comparables: ${a.width}x${a.height} vs ${b.width}x${b.height}`);
    this.name = 'ImageSizeMismatchError';
  }
}

function pixelLinear(img: RgbaImage, i: number): LinearRgb {
  const o = i * 4;
  return [LINEAR_LUT[img.data[o]!]!, LINEAR_LUT[img.data[o + 1]!]!, LINEAR_LUT[img.data[o + 2]!]!];
}

function sameBytes(a: RgbaImage, b: RgbaImage, i: number): boolean {
  const o = i * 4;
  return (
    a.data[o] === b.data[o] && a.data[o + 1] === b.data[o + 1] && a.data[o + 2] === b.data[o + 2]
  );
}

function assertComparable(a: RgbaImage, b: RgbaImage): void {
  if (a.width !== b.width || a.height !== b.height) throw new ImageSizeMismatchError(a, b);
  if (a.data.length !== a.width * a.height * 4 || b.data.length !== b.width * b.height * 4) {
    throw new RangeError('El buffer no coincide con width*height*4');
  }
}

/**
 * Máscara de píxeles cuyo color cambia entre A y B (ΔE00 sin simular > epsilon).
 * No se dilata: los píxeles vecinos sin cambio sesgarían a la baja el percentil.
 */
export function diffMask(a: RgbaImage, b: RgbaImage, options: Partial<MaskOptions> = {}): Mask {
  assertComparable(a, b);
  const { epsilon, removeIsolated } = { ...DEFAULT_MASK_OPTIONS, ...options };
  const { width, height } = a;
  let data = new Uint8Array(width * height);
  for (let i = 0; i < data.length; i++) {
    if (sameBytes(a, b, i)) continue;
    const d = ciede2000(linearRgbToLab(pixelLinear(a, i)), linearRgbToLab(pixelLinear(b, i)));
    if (d > epsilon) data[i] = 1;
  }
  if (removeIsolated) {
    const out = new Uint8Array(data.length);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        if (!data[i]) continue;
        let n = 0;
        for (let dy = -1; dy <= 1 && !n; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (!dx && !dy) continue;
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
            if (data[ny * width + nx]) {
              n = 1;
              break;
            }
          }
        }
        out[i] = n;
      }
    }
    data = out;
  }
  let count = 0;
  for (let i = 0; i < data.length; i++) count += data[i]!;
  return { width, height, data, count };
}

export interface MaskLimits {
  minPixels: number;
  maxAreaFraction: number;
}

/**
 * `maxAreaFraction: 1` desactiva el límite superior: un elemento relleno (insignia, botón) cambia
 * el 100 % de la captura y es un caso válido. Se puede acotar por configuración si hace falta.
 */
export const DEFAULT_MASK_LIMITS: MaskLimits = { minPixels: 20, maxAreaFraction: 1 };

export type DegenerateReason = 'empty' | 'too-few-pixels' | 'too-large';

/** Devuelve el motivo por el que la máscara no permite concluir, o null si es utilizable. */
export function degenerateReason(
  mask: Mask,
  limits: Partial<MaskLimits> = {},
): DegenerateReason | null {
  const { minPixels, maxAreaFraction } = { ...DEFAULT_MASK_LIMITS, ...limits };
  if (mask.count === 0) return 'empty';
  if (mask.count < minPixels) return 'too-few-pixels';
  if (mask.count / (mask.width * mask.height) > maxAreaFraction) return 'too-large';
  return null;
}

/**
 * ΔE00 por píxel de la máscara entre A y B, opcionalmente tras simular un tipo de daltonismo.
 * Orden de salida: recorrido por filas. Determinista.
 */
export function maskedDeltaE(
  a: RgbaImage,
  b: RgbaImage,
  mask: Mask,
  simulation?: CvdType,
): Float64Array {
  assertComparable(a, b);
  if (mask.width !== a.width || mask.height !== a.height) {
    throw new RangeError('La máscara no coincide con el tamaño de las imágenes');
  }
  const out = new Float64Array(mask.count);
  let k = 0;
  for (let i = 0; i < mask.data.length; i++) {
    if (!mask.data[i]) continue;
    let pa = pixelLinear(a, i);
    let pb = pixelLinear(b, i);
    if (simulation) {
      pa = simulateLinear(pa, simulation);
      pb = simulateLinear(pb, simulation);
    }
    out[k++] = ciede2000(linearRgbToLab(pa), linearRgbToLab(pb));
  }
  return out;
}
