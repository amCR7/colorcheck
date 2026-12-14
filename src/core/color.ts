import { ciede2000 } from './deltaE.ts';
import { linearRgbToLab } from './lab.ts';
import { simulateLinear } from './simulate.ts';
import { rgbToLinear } from './srgb.ts';
import type { CvdType, Lab, Rgb } from './types.ts';

export function rgbToLab(rgb: Rgb): Lab {
  return linearRgbToLab(rgbToLinear(rgb));
}

/** ΔE00 entre dos colores sRGB, opcionalmente tras simular un tipo de daltonismo. */
export function deltaE2000(a: Rgb, b: Rgb, simulation?: CvdType): number {
  const la = rgbToLinear(a);
  const lb = rgbToLinear(b);
  return ciede2000(
    linearRgbToLab(simulation ? simulateLinear(la, simulation) : la),
    linearRgbToLab(simulation ? simulateLinear(lb, simulation) : lb),
  );
}
