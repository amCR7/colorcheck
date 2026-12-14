import { differenceCiede2000, converter } from 'culori';
import { describe, expect, it } from 'vitest';
import { ciede2000, deltaE2000, type Lab } from '../../src/core/index.ts';

// Datos de prueba de Sharma, Wu y Dalal (2005), "The CIEDE2000 color-difference formula:
// implementation notes, supplementary test data, and mathematical observations", tabla 1.
type Row = [Lab, Lab, number];
const SHARMA: Row[] = [
  [[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425],
  [[50, 3.1571, -77.2803], [50, 0, -82.7485], 2.8615],
  [[50, 2.8361, -74.02], [50, 0, -82.7485], 3.4412],
  [[50, -1.3802, -84.2814], [50, 0, -82.7485], 1.0],
  [[50, -1.1848, -84.8006], [50, 0, -82.7485], 1.0],
  [[50, -0.9009, -85.5211], [50, 0, -82.7485], 1.0],
  [[50, 0, 0], [50, -1, 2], 2.3669],
  [[50, -1, 2], [50, 0, 0], 2.3669],
  [[50, 2.49, -0.001], [50, -2.49, 0.0009], 7.1792],
  [[50, 2.49, -0.001], [50, -2.49, 0.001], 7.1792],
  [[50, 2.49, -0.001], [50, -2.49, 0.0011], 7.2195],
  [[50, 2.49, -0.001], [50, -2.49, 0.0012], 7.2195],
  [[50, -0.001, 2.49], [50, 0.0009, -2.49], 4.8045],
  [[50, -0.001, 2.49], [50, 0.001, -2.49], 4.8045],
  [[50, -0.001, 2.49], [50, 0.0011, -2.49], 4.7461],
  [[50, 2.5, 0], [50, 0, -2.5], 4.3065],
  [[50, 2.5, 0], [73, 25, -18], 27.1492],
  [[50, 2.5, 0], [61, -5, 29], 22.8977],
  [[50, 2.5, 0], [56, -27, -3], 31.903],
  [[50, 2.5, 0], [58, 24, 15], 19.4535],
  [[50, 2.5, 0], [50, 3.1736, 0.5854], 1.0],
  [[50, 2.5, 0], [50, 3.2972, 0], 1.0],
  [[50, 2.5, 0], [50, 1.8634, 0.5757], 1.0],
  [[50, 2.5, 0], [50, 3.2592, 0.335], 1.0],
  [[60.2574, -34.0099, 36.2677], [60.4626, -34.1751, 39.4387], 1.2644],
  [[63.0109, -31.0961, -5.8663], [62.8187, -29.7946, -4.0864], 1.263],
  [[61.2901, 3.7196, -5.3901], [61.4292, 2.248, -4.962], 1.8731],
  [[35.0831, -44.1164, 3.7933], [35.0232, -40.0716, 1.5901], 1.8645],
  [[22.7233, 20.0904, -46.694], [23.0331, 14.973, -42.5619], 2.0373],
  [[36.4612, 47.858, 18.3852], [36.2715, 50.5065, 21.2231], 1.4146],
  [[90.8027, -2.0831, 1.441], [91.1528, -1.6435, 0.0447], 1.4441],
  [[90.9257, -0.5406, -0.9208], [88.6381, -0.8985, -0.7239], 1.5381],
  [[6.7747, -0.2908, -2.4247], [5.8714, -0.0985, -2.2286], 0.6377],
  [[2.0776, 0.0795, -1.135], [0.9033, -0.0636, -0.5514], 0.9082],
];

describe('CIEDE2000', () => {
  it('tiene los 34 pares de Sharma', () => expect(SHARMA).toHaveLength(34));

  it.each(SHARMA.map((r, i) => [i + 1, ...r] as const))(
    'par %i de Sharma coincide con el valor publicado (±1e-4)',
    (_i, lab1, lab2, expected) => {
      expect(Math.abs(ciede2000(lab1, lab2) - expected)).toBeLessThanOrEqual(1e-4);
    },
  );

  it.each(SHARMA.map((r, i) => [i + 1, ...r] as const))('par %i es simétrico', (_i, lab1, lab2) => {
    expect(ciede2000(lab1, lab2)).toBeCloseTo(ciede2000(lab2, lab1), 9);
  });

  it('coincide con culori en 34 pares de Sharma (±1e-6)', () => {
    const culori = differenceCiede2000();
    for (const [a, b] of SHARMA) {
      const ca = { mode: 'lab65' as const, l: a[0], a: a[1], b: a[2] };
      const cb = { mode: 'lab65' as const, l: b[0], a: b[1], b: b[2] };
      expect(Math.abs(ciede2000(a, b) - culori(ca, cb))).toBeLessThan(1e-6);
    }
  });

  it('coincide con culori sobre colores sRGB (tolerancia por blanco de referencia)', () => {
    const toLab = converter('lab65');
    const culori = differenceCiede2000();
    const samples: [string, string][] = [
      ['#ff0000', '#00ff00'],
      ['#d32f2f', '#388e3c'],
      ['#0000ff', '#ffff00'],
      ['#777777', '#808080'],
    ];
    for (const [x, y] of samples) {
      const mine = deltaE2000(
        [
          parseInt(x.slice(1, 3), 16) / 255,
          parseInt(x.slice(3, 5), 16) / 255,
          parseInt(x.slice(5, 7), 16) / 255,
        ],
        [
          parseInt(y.slice(1, 3), 16) / 255,
          parseInt(y.slice(3, 5), 16) / 255,
          parseInt(y.slice(5, 7), 16) / 255,
        ],
      );
      const theirs = culori(toLab(x)!, toLab(y)!);
      expect(Math.abs(mine - theirs)).toBeLessThan(0.05);
    }
  });

  it('es 0 para colores idénticos', () => {
    expect(ciede2000([50, 10, -20], [50, 10, -20])).toBe(0);
  });
});
