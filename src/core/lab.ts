import type { Lab, LinearRgb } from './types.ts';

// Matriz RGB lineal (sRGB, D65) -> XYZ (Bruce Lindbloom).
const M = [
  [0.4124564, 0.3575761, 0.1804375],
  [0.2126729, 0.7151522, 0.072175],
  [0.0193339, 0.119192, 0.9503041],
] as const;

// Blanco de referencia = XYZ de RGB lineal (1,1,1): el blanco da Lab exacto (100, 0, 0).
const WHITE = [
  M[0][0] + M[0][1] + M[0][2],
  M[1][0] + M[1][1] + M[1][2],
  M[2][0] + M[2][1] + M[2][2],
] as const;

const EPS = 216 / 24389;
const KAPPA = 24389 / 27;

function f(t: number): number {
  return t > EPS ? Math.cbrt(t) : (KAPPA * t + 16) / 116;
}

export function linearRgbToXyz(rgb: LinearRgb): readonly [number, number, number] {
  const [r, g, b] = rgb;
  return [
    M[0][0] * r + M[0][1] * g + M[0][2] * b,
    M[1][0] * r + M[1][1] * g + M[1][2] * b,
    M[2][0] * r + M[2][1] * g + M[2][2] * b,
  ];
}

export function linearRgbToLab(rgb: LinearRgb): Lab {
  const [x, y, z] = linearRgbToXyz(rgb);
  const fx = f(x / WHITE[0]);
  const fy = f(y / WHITE[1]);
  const fz = f(z / WHITE[2]);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}
