/** Color sRGB con componentes en [0, 1] (codificados con gamma). */
export type Rgb = readonly [r: number, g: number, b: number];
/** Color en RGB lineal, componentes en [0, 1]. */
export type LinearRgb = readonly [r: number, g: number, b: number];
export type Lab = readonly [l: number, a: number, b: number];

export type CvdType = 'protanopia' | 'deuteranopia' | 'tritanopia';
export const CVD_TYPES: readonly CvdType[] = ['protanopia', 'deuteranopia', 'tritanopia'];

/** Imagen RGBA de 8 bits, fila a fila. El canal alfa se ignora (capturas opacas). */
export interface RgbaImage {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8Array | Uint8ClampedArray;
}
