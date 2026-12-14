import type { LabelPair } from './labels.ts';
import type { RunPair } from './run-data.ts';

export const RANDOM_PASS = 40;
export const RANDOM_INCONCLUSIVE = 10;

/** PRNG determinista (mulberry32). */
export function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(items: readonly T[], seed: number): T[] {
  const out = [...items];
  const rand = prng(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

export interface Sampled {
  pair: RunPair;
  sample: LabelPair['sample'];
}

/**
 * Qué revisar: todos los FALLA y muestras aleatorias de PASA y NO CONCLUYENTE, barajados.
 * No depende del orden de entrada. Los pares sin capturas no se pueden revisar.
 */
export function selectForReview(pairs: readonly RunPair[], seed: number): Sampled[] {
  const reviewable = pairs
    .filter((p) => p.a && p.b)
    .sort((x, y) => (x.pairId < y.pairId ? -1 : x.pairId > y.pairId ? 1 : 0));
  const of = (v: RunPair['verdict']) => reviewable.filter((p) => p.verdict === v);
  const take = (list: RunPair[], n: number, s: number, sample: LabelPair['sample']) =>
    shuffle(list, s)
      .slice(0, n)
      .map((pair) => ({ pair, sample }));
  return shuffle(
    [
      ...of('FALLA').map((pair) => ({ pair, sample: 'all-fail' as const })),
      ...take(of('PASA'), RANDOM_PASS, seed + 1, 'random-pass'),
      ...take(of('NO_CONCLUYENTE'), RANDOM_INCONCLUSIVE, seed + 2, 'random-inconclusive'),
    ],
    seed,
  );
}
