import {
  deltaE2000,
  rgbToHex,
  verdictFromStats,
  type CvdType,
  type Thresholds,
} from '../core/index.ts';
import type { Config } from '../config/schema.ts';
import { ColorcheckError } from '../errors.ts';
import { SUGGESTION, type PairResult } from '../results.ts';
import type { TokenMap } from './parse.ts';

export function checkTokens(tokens: TokenMap, config: Config): PairResult[] {
  const pairs = config.tokens.pairs;
  if (pairs.length === 0) {
    throw new ColorcheckError(
      'La configuración no define `tokens.pairs`: no hay nada que comprobar.',
    );
  }
  const sims = config.simulations as CvdType[];
  return pairs.map((p) => {
    const a = tokens.get(p.a);
    const b = tokens.get(p.b);
    const missing = [p.a, p.b].filter((k) => !tokens.has(k));
    if (!a || !b) {
      const known = [...tokens.keys()].slice(0, 8).join(', ');
      throw new ColorcheckError(
        `Token inexistente o no color: ${missing.map((m) => `"${m}"`).join(', ')}. ` +
          `Tokens disponibles (primeros 8): ${known || '(ninguno)'}`,
      );
    }
    const stats: Partial<Record<CvdType, number>> = {};
    for (const s of sims) stats[s] = deltaE2000(a, b, s);
    const v = verdictFromStats(stats, config.thresholds as Thresholds);
    const name = p.name ?? `${p.a} vs ${p.b}`;
    return {
      id: `tokens:${p.a}|${p.b}`,
      kind: 'tokens',
      name,
      verdict: v.verdict,
      reason:
        v.verdict === 'FALLA'
          ? 'indistinguishable-under-simulation'
          : v.verdict === 'PASA'
            ? 'distinguishable'
            : 'borderline',
      message:
        v.verdict === 'FALLA'
          ? `Casi indistinguibles en ${v.affected.join(', ')} (ΔE00 mín. ${v.statistic.toFixed(1)}).`
          : v.verdict === 'PASA'
            ? `Distinguibles bajo todas las simulaciones (ΔE00 mín. ${v.statistic.toFixed(1)}).`
            : `Diferencia ambigua (ΔE00 mín. ${v.statistic.toFixed(1)}): no se puede concluir.`,
      affected: v.affected,
      borderline: v.borderline,
      statistic: v.statistic,
      normal: deltaE2000(a, b),
      simulations: Object.fromEntries(sims.map((s) => [s, { value: stats[s]! }])),
      nonChromatic: [],
      suggestion: v.verdict === 'FALLA' ? SUGGESTION : undefined,
      inputs: { a: p.a, b: p.b },
      colors: { a: rgbToHex(a), b: rgbToHex(b) },
    } satisfies PairResult;
  });
}
