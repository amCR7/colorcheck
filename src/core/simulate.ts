import { clamp01, linearToRgb, rgbToLinear } from './srgb.ts';
import type { CvdType, LinearRgb, Rgb } from './types.ts';

type Matrix3 = readonly [
  readonly [number, number, number],
  readonly [number, number, number],
  readonly [number, number, number],
];

/**
 * Matrices de Machado, Oliveira y Fernandes (2009), severidad 1.0,
 * para RGB lineal. Valores tal como se publican (6 decimales).
 */
export const MACHADO_MATRICES: Readonly<Record<CvdType, Matrix3>> = {
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};

/** Aplica la simulación a un color en RGB lineal. El resultado se recorta a [0,1]. */
export function simulateLinear(rgb: LinearRgb, type: CvdType): LinearRgb {
  const m = MACHADO_MATRICES[type];
  const [r, g, b] = rgb;
  return [
    clamp01(m[0][0] * r + m[0][1] * g + m[0][2] * b),
    clamp01(m[1][0] * r + m[1][1] * g + m[1][2] * b),
    clamp01(m[2][0] * r + m[2][1] * g + m[2][2] * b),
  ];
}

/** Simula sobre un color sRGB: linealiza, aplica la matriz, recorta y vuelve a sRGB. */
export function simulate(rgb: Rgb, type: CvdType): Rgb {
  return linearToRgb(simulateLinear(rgbToLinear(rgb), type));
}
