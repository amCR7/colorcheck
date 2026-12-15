import type { CorpusRun, RunPair } from '../corpus/run-data.ts';
import type { PairTruth } from './analyze.ts';

/** Pares que entran en la validación: solo los que no tienen otra señal que el color. */
const COLOR_REASONS = new Set([
  'color-only-indistinguishable',
  'color-only-distinguishable',
  'borderline',
  'tiny-difference',
]);
export const isColorQuestion = (p: RunPair): boolean =>
  p.a !== undefined && p.b !== undefined && COLOR_REASONS.has(p.reason);

export const truthId = (system: string, pairId: string) => `${system}:${pairId}`;

export function truthsFromRuns(runs: CorpusRun[]): PairTruth[] {
  return runs.flatMap((run) =>
    run.pairs.filter(isColorQuestion).map((p) => ({
      pairId: truthId(run.system, p.pairId),
      name: p.name,
      system: run.system,
      verdict: p.verdict,
      reason: p.reason,
      simulations: {
        ...(p.metrics['protanopia'] !== undefined && { protanopia: p.metrics['protanopia'] }),
        ...(p.metrics['deuteranopia'] !== undefined && { deuteranopia: p.metrics['deuteranopia'] }),
        ...(p.metrics['tritanopia'] !== undefined && { tritanopia: p.metrics['tritanopia'] }),
      },
    })),
  );
}
