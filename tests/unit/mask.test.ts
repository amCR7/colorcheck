import { describe, expect, it } from 'vitest';
import {
  ImageSizeMismatchError,
  degenerateReason,
  diffMask,
  maskedDeltaE,
  percentile,
  type RgbaImage,
} from '../../src/core/index.ts';

function solid(w: number, h: number, rgb: [number, number, number]): RgbaImage {
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) data.set([rgb[0], rgb[1], rgb[2], 255], i * 4);
  return { width: w, height: h, data };
}

function paintRect(img: RgbaImage, x0: number, y0: number, x1: number, y1: number, rgb: number[]) {
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      (img.data as Uint8Array).set([rgb[0]!, rgb[1]!, rgb[2]!, 255], (y * img.width + x) * 4);
    }
  }
}

describe('diffMask', () => {
  it('imágenes idénticas: máscara vacía y degenerada (nunca PASA implícito)', () => {
    const a = solid(40, 40, [255, 255, 255]);
    const m = diffMask(a, solid(40, 40, [255, 255, 255]));
    expect(m.count).toBe(0);
    expect(degenerateReason(m)).toBe('empty');
  });

  it('tamaños distintos lanzan error claro', () => {
    expect(() => diffMask(solid(10, 10, [0, 0, 0]), solid(10, 11, [0, 0, 0]))).toThrow(
      ImageSizeMismatchError,
    );
  });

  it('detecta un borde de 1 px que cambia de color y nada más', () => {
    const a = solid(50, 50, [255, 255, 255]);
    const b = solid(50, 50, [255, 255, 255]);
    paintRect(a, 10, 10, 40, 11, [211, 47, 47]);
    paintRect(b, 10, 10, 40, 11, [56, 142, 60]);
    const m = diffMask(a, b);
    expect(m.count).toBe(30);
    expect(degenerateReason(m)).toBeNull();
  });

  it('descarta píxeles aislados y puede conservarlos si se pide', () => {
    const a = solid(30, 30, [255, 255, 255]);
    const b = solid(30, 30, [255, 255, 255]);
    paintRect(b, 5, 5, 6, 6, [0, 0, 0]);
    expect(diffMask(a, b).count).toBe(0);
    expect(diffMask(a, b, { removeIsolated: false }).count).toBe(1);
  });

  it('cambios por debajo de epsilon no entran en la máscara', () => {
    const a = solid(30, 30, [128, 128, 128]);
    const b = solid(30, 30, [128, 128, 129]);
    expect(diffMask(a, b).count).toBe(0);
  });

  it('un cambio del 100 % del área es válido por defecto (elementos rellenos)', () => {
    const m = diffMask(solid(30, 30, [255, 255, 255]), solid(30, 30, [0, 0, 0]));
    expect(degenerateReason(m)).toBeNull();
  });

  it('con maxAreaFraction explícito, una máscara demasiado grande es degenerada', () => {
    const m = diffMask(solid(30, 30, [255, 255, 255]), solid(30, 30, [0, 0, 0]));
    expect(degenerateReason(m, { maxAreaFraction: 0.9 })).toBe('too-large');
  });

  it('pocos píxeles es degenerada', () => {
    const a = solid(50, 50, [255, 255, 255]);
    const b = solid(50, 50, [255, 255, 255]);
    paintRect(b, 10, 10, 13, 13, [0, 0, 0]);
    expect(degenerateReason(diffMask(a, b))).toBe('too-few-pixels');
  });
});

describe('maskedDeltaE', () => {
  const a = solid(60, 60, [255, 255, 255]);
  const b = solid(60, 60, [255, 255, 255]);
  paintRect(a, 10, 10, 50, 12, [211, 47, 47]);
  paintRect(b, 10, 10, 50, 12, [56, 142, 60]);
  const mask = diffMask(a, b);

  it('un valor por píxel de la máscara, determinista', () => {
    const d1 = maskedDeltaE(a, b, mask);
    const d2 = maskedDeltaE(a, b, mask);
    expect(d1).toHaveLength(mask.count);
    expect(Array.from(d1)).toEqual(Array.from(d2));
  });

  it('rojo/verde: P90 baja bajo protanopía y deuteranopía respecto a visión normal', () => {
    const p = (s?: 'protanopia' | 'deuteranopia') => percentile(maskedDeltaE(a, b, mask, s), 90);
    expect(p('protanopia')).toBeLessThan(p());
    expect(p('deuteranopia')).toBeLessThan(p());
  });

  it('rechaza una máscara de otro tamaño', () => {
    const other = diffMask(solid(10, 10, [0, 0, 0]), solid(10, 10, [255, 255, 255]), {});
    expect(() => maskedDeltaE(a, b, other)).toThrow(RangeError);
  });
});
