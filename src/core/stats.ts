/**
 * Percentil p (0-100) con interpolación lineal entre rangos (método 7 de Hyndman y Fan,
 * el de numpy por defecto). Devuelve NaN si no hay valores. No modifica la entrada.
 */
export function percentile(values: ArrayLike<number>, p: number): number {
  if (!(p >= 0 && p <= 100)) throw new RangeError(`percentil fuera de [0,100]: ${p}`);
  const n = values.length;
  if (n === 0) return NaN;
  const sorted = Float64Array.from(values as ArrayLike<number>).sort();
  const pos = ((n - 1) * p) / 100;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  const a = sorted[lo]!;
  const b = sorted[hi]!;
  return a + (b - a) * (pos - lo);
}
