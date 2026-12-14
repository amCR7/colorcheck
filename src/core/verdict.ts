import { CVD_TYPES, type CvdType } from './types.ts';

export type Verdict = 'PASA' | 'FALLA' | 'NO_CONCLUYENTE';

export interface Thresholds {
  /** Estadístico (ΔE00 simulado) por debajo del cual el par FALLA. */
  failBelow: number;
  /** Estadístico a partir del cual el par PASA. Entre ambos: NO CONCLUYENTE. */
  passAtLeast: number;
}

/**
 * Valores PROVISIONALES: se recalibran en la fase 4a con los fixtures (docs/calibration.md).
 */
export const DEFAULT_THRESHOLDS: Thresholds = { failBelow: 10, passAtLeast: 20 };

export function assertThresholds(t: Thresholds): void {
  if (!(t.failBelow >= 0) || !(t.passAtLeast >= t.failBelow)) {
    throw new RangeError(
      `Umbrales inválidos: se exige 0 <= failBelow (${t.failBelow}) <= passAtLeast (${t.passAtLeast})`,
    );
  }
}

export interface ColorVerdict {
  verdict: Verdict;
  /** Estadístico decisivo: mínimo entre las simulaciones activas. */
  statistic: number;
  /** Tipos con valor < failBelow. */
  affected: CvdType[];
  /** Tipos con valor en la franja no concluyente. */
  borderline: CvdType[];
}

/** Veredicto a partir del estadístico de cada simulación (valor más bajo manda). */
export function verdictFromStats(
  stats: Partial<Record<CvdType, number>>,
  thresholds: Thresholds,
): ColorVerdict {
  assertThresholds(thresholds);
  const entries = CVD_TYPES.flatMap((t) =>
    stats[t] === undefined ? [] : [[t, stats[t]!] as const],
  );
  if (entries.length === 0) throw new RangeError('No hay simulaciones activas');
  if (entries.some(([, v]) => Number.isNaN(v))) {
    return { verdict: 'NO_CONCLUYENTE', statistic: NaN, affected: [], borderline: [] };
  }
  const statistic = Math.min(...entries.map(([, v]) => v));
  const affected = entries.filter(([, v]) => v < thresholds.failBelow).map(([t]) => t);
  const borderline = entries
    .filter(([, v]) => v >= thresholds.failBelow && v < thresholds.passAtLeast)
    .map(([t]) => t);
  const verdict: Verdict =
    statistic < thresholds.failBelow
      ? 'FALLA'
      : statistic >= thresholds.passAtLeast
        ? 'PASA'
        : 'NO_CONCLUYENTE';
  return { verdict, statistic, affected, borderline };
}
