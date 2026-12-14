import { describe, expect, it } from 'vitest';
import {
  contrastRatio,
  parseHex,
  percentile,
  relativeLuminance,
  rgbToLab,
} from '../../src/core/index.ts';

describe('Lab', () => {
  it('blanco = (100,0,0) y negro = (0,0,0)', () => {
    const w = rgbToLab([1, 1, 1]);
    expect(w[0]).toBeCloseTo(100, 9);
    expect(Math.abs(w[1])).toBeLessThan(1e-9);
    expect(Math.abs(w[2])).toBeLessThan(1e-9);
    expect(rgbToLab([0, 0, 0])).toEqual([0, 0, 0]);
  });
  it('rojo sRGB ≈ (53.24, 80.09, 67.20) en D65', () => {
    const [l, a, b] = rgbToLab([1, 0, 0]);
    expect(l).toBeCloseTo(53.2408, 1);
    expect(a).toBeCloseTo(80.0925, 1);
    expect(b).toBeCloseTo(67.2032, 1);
  });
});

describe('contraste WCAG', () => {
  it('negro sobre blanco = 21:1', () => {
    expect(contrastRatio([0, 0, 0], [1, 1, 1])).toBeCloseTo(21, 9);
  });
  it('mismo color = 1:1', () => {
    expect(contrastRatio([0.3, 0.4, 0.5], [0.3, 0.4, 0.5])).toBe(1);
  });
  it('#767676 sobre blanco ≈ 4.54:1 (mínimo AA)', () => {
    expect(contrastRatio(parseHex('#767676')!, [1, 1, 1])).toBeCloseTo(4.54, 2);
  });
  it('es simétrico y la luminancia del blanco es 1', () => {
    const a = parseHex('#0a84ff')!;
    const b = parseHex('#ffd60a')!;
    expect(contrastRatio(a, b)).toBe(contrastRatio(b, a));
    expect(relativeLuminance([1, 1, 1])).toBeCloseTo(1, 12);
  });
});

describe('parseHex', () => {
  it('acepta #rgb, #rrggbb y sin #', () => {
    expect(parseHex('#fff')).toEqual([1, 1, 1]);
    expect(parseHex('000000')).toEqual([0, 0, 0]);
    expect(parseHex('#ff0000')).toEqual([1, 0, 0]);
  });
  it('rechaza entradas inválidas', () => {
    expect(parseHex('#ggg')).toBeNull();
    expect(parseHex('#12345')).toBeNull();
    expect(parseHex('')).toBeNull();
  });
});

describe('percentile', () => {
  it('coincide con numpy (método lineal)', () => {
    const v = [15, 20, 35, 40, 50];
    expect(percentile(v, 0)).toBe(15);
    expect(percentile(v, 100)).toBe(50);
    expect(percentile(v, 50)).toBe(35);
    expect(percentile(v, 40)).toBeCloseTo(29, 12);
    expect(percentile([1, 2, 3, 4], 90)).toBeCloseTo(3.7, 12);
  });
  it('no depende del orden ni modifica la entrada', () => {
    const v = [5, 1, 4, 2, 3];
    expect(percentile(v, 90)).toBe(percentile([1, 2, 3, 4, 5], 90));
    expect(v).toEqual([5, 1, 4, 2, 3]);
  });
  it('vacío = NaN; p fuera de rango lanza', () => {
    expect(percentile([], 50)).toBeNaN();
    expect(() => percentile([1], 101)).toThrow(RangeError);
  });
  it('un valor atípico no mueve el P90 como mueve la media', () => {
    const v = [...Array(99).fill(1), 1000];
    expect(percentile(v, 90)).toBe(1);
  });
});
