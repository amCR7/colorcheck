import type { Capture } from '../capture/types.ts';
import {
  CVD_TYPES,
  ImageSizeMismatchError,
  degenerateReason,
  diffMask,
  maskedDeltaE,
  percentile,
  verdictFromStats,
  type CvdType,
  type Mask,
  type RgbaImage,
  type Thresholds,
} from '../core/index.ts';
import { SUGGESTION, type PairResult } from '../results.ts';
import { diffSnapshots, isInvisibleDiff } from './nonchromatic.ts';
import { decodePng } from './png.ts';

export interface StatesOptions {
  thresholds: Thresholds;
  /** Por debajo de este ΔE00 (visión normal) la diferencia es dudosa: NO CONCLUYENTE. */
  normalFloor: number;
  percentile: number;
  simulations: CvdType[];
}

export interface StatesAnalysis {
  result: PairResult;
  /** Solo si se llegó a comparar píxeles. */
  artifacts?: { a: RgbaImage; b: RgbaImage; mask: Mask };
}

const DEGENERATE_MESSAGE: Record<string, string> = {
  empty:
    'A y B son idénticos a nivel de píxel: no hay cambio que evaluar. Comprueba que la historia usa el arg que se está variando.',
  'too-few-pixels': 'El cambio afecta a muy pocos píxeles: no es fiable evaluarlo.',
  'too-large': 'El cambio cubre casi toda la captura: la máscara no es fiable.',
};

export function analyzeStates(
  id: string,
  name: string,
  a: Capture,
  b: Capture,
  o: StatesOptions,
): StatesAnalysis {
  const diffs = diffSnapshots(a.snapshot, b.snapshot);
  const nonChromatic = diffs.filter((d) => !isInvisibleDiff(d));
  const invisible = diffs.filter(isInvisibleDiff);
  const warnings = invisible.length
    ? [
        `A y B difieren en atributos que no se ven (${[...new Set(invisible.map((d) => d.detail.split(/[ :]/)[1]))].join(', ')}): no cuentan como señal.`,
      ]
    : undefined;
  const base = {
    id,
    kind: 'state-pair' as const,
    name,
    affected: [] as CvdType[],
    borderline: [] as CvdType[],
    statistic: null,
    normal: null,
    simulations: {},
    nonChromatic: [],
    inputs: { a: a.url, b: b.url },
    warnings,
  };

  if (nonChromatic.length > 0) {
    const kinds = [...new Set(nonChromatic.map((d) => d.kind))];
    return {
      result: {
        ...base,
        nonChromatic,
        verdict: 'PASA',
        reason: 'secondary-signal',
        message: `Tiene señal secundaria no cromática (${kinds.join(', ')}).`,
      },
    };
  }

  const inconclusive = (
    reason: string,
    message: string,
    extra: Partial<PairResult> = {},
  ): StatesAnalysis => ({
    result: { ...base, verdict: 'NO_CONCLUYENTE', reason, message, ...extra },
  });

  const imgA = decodePng(a.png);
  const imgB = decodePng(b.png);
  let mask: Mask;
  try {
    mask = diffMask(imgA, imgB);
  } catch (e) {
    if (e instanceof ImageSizeMismatchError) {
      return inconclusive('geometry-mismatch', e.message);
    }
    throw e;
  }
  const maskInfo = { count: mask.count, areaFraction: mask.count / (mask.width * mask.height) };
  const degenerate = degenerateReason(mask);
  if (degenerate) {
    return inconclusive(`mask-${degenerate}`, DEGENERATE_MESSAGE[degenerate]!, { mask: maskInfo });
  }

  const sims: Partial<Record<CvdType, number>> = {};
  for (const s of CVD_TYPES.filter((t) => o.simulations.includes(t))) {
    sims[s] = percentile(maskedDeltaE(imgA, imgB, mask, s), o.percentile);
  }
  const normal = percentile(maskedDeltaE(imgA, imgB, mask), o.percentile);
  const artifacts = { a: imgA, b: imgB, mask };
  const simulations = Object.fromEntries(Object.entries(sims).map(([k, v]) => [k, { value: v }]));

  if (normal < o.normalFloor) {
    return {
      result: {
        ...base,
        verdict: 'NO_CONCLUYENTE',
        reason: 'tiny-difference',
        message: `La diferencia es muy pequeña incluso con visión normal (ΔE00 ${normal.toFixed(1)} < ${o.normalFloor}): no parece un cambio de estado intencionado.`,
        normal,
        simulations,
        mask: maskInfo,
      },
      artifacts,
    };
  }

  const v = verdictFromStats(sims, o.thresholds);
  const fmt = (n: number) => n.toFixed(1);
  const message =
    v.verdict === 'FALLA'
      ? `Solo difieren por color y son casi indistinguibles en ${v.affected.join(', ')} (ΔE00 ${fmt(v.statistic)} < ${o.thresholds.failBelow}).`
      : v.verdict === 'PASA'
        ? `Solo difieren por color, pero son distinguibles bajo todas las simulaciones (ΔE00 mín. ${fmt(v.statistic)}).`
        : `Diferencia ambigua bajo simulación (ΔE00 ${fmt(v.statistic)}, entre ${o.thresholds.failBelow} y ${o.thresholds.passAtLeast}): no se puede concluir.`;
  return {
    result: {
      ...base,
      verdict: v.verdict,
      reason:
        v.verdict === 'FALLA'
          ? 'color-only-indistinguishable'
          : v.verdict === 'PASA'
            ? 'color-only-distinguishable'
            : 'borderline',
      message,
      affected: v.affected,
      borderline: v.borderline,
      statistic: v.statistic,
      normal,
      simulations,
      mask: maskInfo,
      suggestion: v.verdict === 'FALLA' ? SUGGESTION : undefined,
    },
    artifacts,
  };
}
