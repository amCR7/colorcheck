import type { Labels, LabelPair } from './labels.ts';
import type { CorpusRun } from './run-data.ts';

/** Intervalo de Wilson al 95 % para k éxitos en n ensayos. */
export function wilson(k: number, n: number, z = 1.959963984540054): [number, number] {
  if (n === 0) return [0, 1];
  const p = k / n;
  const d = 1 + (z * z) / n;
  const center = (p + (z * z) / (2 * n)) / d;
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return [Math.max(0, center - half), Math.min(1, center + half)];
}

/** Una etiqueta es obsoleta si las capturas actuales ya no son las que se revisaron. */
export function isStale(label: LabelPair, run: CorpusRun): boolean {
  const p = run.pairs.find((x) => x.pairId === label.pairId);
  return (
    !p ||
    p.a?.captureSha256 !== label.a.captureSha256 ||
    p.b?.captureSha256 !== label.b.captureSha256
  );
}

export interface Metrics {
  counts: { total: number; pass: number; fail: number; inconclusive: number };
  stale: number;
  unreviewed: number;
  unsure: number;
  precision: { tp: number; fp: number; value: number | null; ci: [number, number] };
  recall: { missed: number; sampled: number; value: number | null; ci: [number, number] | null };
}

/**
 * Precisión sobre los FALLA revisados y recall estimado a partir de la muestra aleatoria de PASA.
 * El veredicto de la herramienta es el de la ejecución actual, no el guardado en la etiqueta.
 */
export function computeMetrics(run: CorpusRun, labels: Labels): Metrics {
  const byId = new Map(run.pairs.map((p) => [p.pairId, p]));
  const fresh = labels.pairs.filter((l) => !isStale(l, run));
  const reviewed = fresh.filter((l) => l.review && l.review.humanVerdict !== 'DUDOSO');
  const count = (v: string) => run.pairs.filter((p) => p.verdict === v).length;

  const fails = reviewed.filter((l) => byId.get(l.pairId)!.verdict === 'FALLA');
  const tp = fails.filter((l) => l.review!.humanVerdict === 'FALLA').length;
  const fp = fails.length - tp;

  const passes = reviewed.filter(
    (l) => l.sample === 'random-pass' && byId.get(l.pairId)!.verdict === 'PASA',
  );
  const missed = passes.filter((l) => l.review!.humanVerdict === 'FALLA').length;
  const nPass = count('PASA');
  const recallFor = (rate: number) => (tp === 0 ? null : tp / (tp + nPass * rate));
  let recallValue: number | null = null;
  let recallCi: [number, number] | null = null;
  if (passes.length > 0 && tp > 0) {
    recallValue = recallFor(missed / passes.length);
    const [lo, hi] = wilson(missed, passes.length);
    recallCi = [recallFor(hi)!, recallFor(lo)!];
  }

  return {
    counts: {
      total: run.pairs.length,
      pass: nPass,
      fail: count('FALLA'),
      inconclusive: count('NO_CONCLUYENTE'),
    },
    stale: labels.pairs.length - fresh.length,
    unreviewed: fresh.filter((l) => !l.review).length,
    unsure: fresh.filter((l) => l.review?.humanVerdict === 'DUDOSO').length,
    precision: {
      tp,
      fp,
      value: fails.length ? tp / fails.length : null,
      ci: wilson(tp, fails.length),
    },
    recall: { missed, sampled: passes.length, value: recallValue, ci: recallCi },
  };
}
