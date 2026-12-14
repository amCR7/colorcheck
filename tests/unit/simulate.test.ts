import { describe, expect, it } from 'vitest';
import {
  CVD_TYPES,
  MACHADO_MATRICES,
  deltaE2000,
  linearToSrgb,
  simulate,
  simulateLinear,
  srgbToLinear,
  type Rgb,
} from '../../src/core/index.ts';

describe('matrices de Machado 2009 (severidad 1.0)', () => {
  it('coinciden con los valores publicados', () => {
    expect(MACHADO_MATRICES.protanopia).toEqual([
      [0.152286, 1.052583, -0.204868],
      [0.114503, 0.786281, 0.099216],
      [-0.003882, -0.048116, 1.051998],
    ]);
    expect(MACHADO_MATRICES.deuteranopia).toEqual([
      [0.367322, 0.860646, -0.227968],
      [0.280085, 0.672501, 0.047413],
      [-0.01182, 0.04294, 0.968881],
    ]);
    expect(MACHADO_MATRICES.tritanopia).toEqual([
      [1.255528, -0.076749, -0.178779],
      [-0.078411, 0.930809, 0.147602],
      [0.004733, 0.691367, 0.3039],
    ]);
  });

  it.each(CVD_TYPES)('%s: cada fila suma 1 (±2e-6, redondeo de la publicación)', (t) => {
    for (const row of MACHADO_MATRICES[t]) {
      expect(Math.abs(row[0] + row[1] + row[2] - 1)).toBeLessThanOrEqual(2e-6);
    }
  });

  it.each(CVD_TYPES)('%s: los grises no cambian (error < 1e-5 en lineal)', (t) => {
    for (let i = 0; i <= 255; i++) {
      const g = srgbToLinear(i / 255);
      const out = simulateLinear([g, g, g], t);
      for (const c of out) expect(Math.abs(c - g)).toBeLessThan(1e-5);
    }
  });

  it('rojo puro en protanopía = primera columna de la matriz, recortada', () => {
    const out = simulateLinear([1, 0, 0], 'protanopia');
    expect(out[0]).toBeCloseTo(0.152286, 9);
    expect(out[1]).toBeCloseTo(0.114503, 9);
    expect(out[2]).toBe(0); // -0.003882 recortado
  });

  it('la salida siempre queda en [0,1]', () => {
    for (const t of CVD_TYPES) {
      for (const r of [0, 1]) {
        for (const g of [0, 1]) {
          for (const b of [0, 1]) {
            for (const c of simulate([r, g, b], t)) {
              expect(c).toBeGreaterThanOrEqual(0);
              expect(c).toBeLessThanOrEqual(1);
            }
          }
        }
      }
    }
  });

  it('negro y blanco no cambian', () => {
    for (const t of CVD_TYPES) {
      expect(simulate([0, 0, 0], t)).toEqual([0, 0, 0]);
      for (const c of simulate([1, 1, 1], t)) expect(Math.abs(c - 1)).toBeLessThan(1e-5);
    }
  });

  it('es determinista', () => {
    const c: Rgb = [0.83, 0.18, 0.18];
    for (const t of CVD_TYPES) expect(simulate(c, t)).toEqual(simulate(c, t));
  });

  it('rojo vs verde: ΔE00 cae bajo simulación en protan/deutan y no en tritan', () => {
    const red: Rgb = [0.83, 0.18, 0.18]; // #d32f2f
    const green: Rgb = [0.22, 0.56, 0.24]; // #388e3c
    const normal = deltaE2000(red, green);
    const prot = deltaE2000(red, green, 'protanopia');
    const deut = deltaE2000(red, green, 'deuteranopia');
    const trit = deltaE2000(red, green, 'tritanopia');
    expect(prot).toBeLessThan(normal);
    expect(deut).toBeLessThan(normal);
    expect(trit).toBeGreaterThan(prot);
  });
});

describe('sRGB', () => {
  it('ida y vuelta (±1e-12)', () => {
    for (let i = 0; i <= 255; i++) {
      const c = i / 255;
      expect(Math.abs(linearToSrgb(srgbToLinear(c)) - c)).toBeLessThan(1e-12);
    }
  });
  it('valores conocidos', () => {
    expect(srgbToLinear(0)).toBe(0);
    expect(srgbToLinear(1)).toBeCloseTo(1, 12);
    expect(srgbToLinear(0.5)).toBeCloseTo(0.21404114, 7);
    expect(srgbToLinear(0.04045)).toBeCloseTo(0.04045 / 12.92, 12);
  });
});
