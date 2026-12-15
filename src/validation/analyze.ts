import { wilson } from '../corpus/metrics.ts';
import type { CvdGroup, Response } from './schema.ts';

export interface PairTruth {
  pairId: string;
  name: string;
  system: string;
  /** Veredicto de la herramienta. */
  verdict: 'PASA' | 'FALLA' | 'NO_CONCLUYENTE';
  reason: string;
  /** ΔE00 por simulación (`protanopia`, `deuteranopia`, `tritanopia`). */
  simulations: Partial<Record<'protanopia' | 'deuteranopia' | 'tritanopia', number>>;
}

const SIM_TO_GROUP = {
  protanopia: 'protan',
  deuteranopia: 'deutan',
  tritanopia: 'tritan',
} as const;
type Dichromacy = 'protan' | 'deutan' | 'tritan';

export interface Options {
  failBelow: number;
  /** Confianza mínima para contar una respuesta «distingo» como contradicción de un FALLA. */
  strongConfidence: number;
}
export const DEFAULTS: Options = { failBelow: 10, strongConfidence: 4 };

export const isCatch = (pairId: string) => pairId.startsWith('catch-');

export interface Participant {
  id: string;
  cvdType: CvdGroup;
  answered: number;
  /** Superó las pruebas de control. */
  reliable: boolean;
  catchFailed: string[];
}

/**
 * Pruebas de control: `catch-identical-*` (imágenes iguales: no deben verse distintas con confianza)
 * y `catch-different-*` (muy distintas: deben verse distintas). Quien falle alguna se excluye.
 */
export function assessParticipants(responses: Response[]): Participant[] {
  const byId = new Map<string, Response[]>();
  for (const r of responses) byId.set(r.participantId, [...(byId.get(r.participantId) ?? []), r]);
  return [...byId.entries()]
    .map(([id, rs]) => {
      const failed = rs
        .filter((r) => isCatch(r.pairId))
        .filter((r) =>
          r.pairId.startsWith('catch-identical')
            ? r.response === 'distinguishable'
            : r.response !== 'distinguishable',
        )
        .map((r) => r.pairId);
      return {
        id,
        cvdType: rs[0]!.cvdType,
        answered: rs.filter((r) => !isCatch(r.pairId)).length,
        reliable: failed.length === 0,
        catchFailed: failed,
      };
    })
    .sort((a, b) => a.id.localeCompare(b.id));
}

export interface Tally {
  n: number;
  distinguishable: number;
  notDistinguishable: number;
  unsure: number;
}
const empty = (): Tally => ({ n: 0, distinguishable: 0, notDistinguishable: 0, unsure: 0 });
function add(t: Tally, r: Response): void {
  t.n++;
  if (r.response === 'distinguishable') t.distinguishable++;
  else if (r.response === 'not-distinguishable') t.notDistinguishable++;
  else t.unsure++;
}

export interface PairAnalysis {
  truth: PairTruth;
  /** Tipos de daltonismo que la herramienta marca como afectados (solo en FALLA). */
  affected: Dichromacy[];
  /** Respuestas de dicrómatas (protan, deutan, tritan) por tipo. */
  byType: Partial<Record<Dichromacy, Tally>>;
  /** Respuestas de tricrómatas anómalos (ven mejor que la simulación al 100 %). */
  anomalous: Tally;
  /** FALLA: dicrómatas del tipo afectado que lo distinguen con confianza (posible falso positivo). */
  contradictions: Response[];
  /** PASA por color: cualquier participante que no los distingue (posible omisión). */
  misses: Response[];
}

export interface Analysis {
  participants: Participant[];
  excluded: Participant[];
  pairs: PairAnalysis[];
  /** FALLA de la herramienta: acuerdo de los dicrómatas del tipo afectado. */
  failAgreement: { agree: number; total: number; ci: [number, number] };
  /** PASA por color: respuestas «no distingo» de cualquier participante. */
  passDisagreement: { disagree: number; total: number; ci: [number, number] };
}

const isDichromat = (t: CvdGroup): t is Dichromacy =>
  t === 'protan' || t === 'deutan' || t === 'tritan';

export function analyze(
  responses: Response[],
  truths: PairTruth[],
  options: Options = DEFAULTS,
): Analysis {
  const participants = assessParticipants(responses);
  const ok = new Set(participants.filter((p) => p.reliable).map((p) => p.id));
  const valid = responses.filter((r) => ok.has(r.participantId) && !isCatch(r.pairId));

  const pairs: PairAnalysis[] = truths.map((truth) => {
    const affected = (Object.entries(truth.simulations) as [keyof typeof SIM_TO_GROUP, number][])
      .filter(([, v]) => truth.verdict === 'FALLA' && v < options.failBelow)
      .map(([k]) => SIM_TO_GROUP[k]);
    const own = valid.filter((r) => r.pairId === truth.pairId);
    const byType: PairAnalysis['byType'] = {};
    const anomalous = empty();
    for (const r of own) {
      if (isDichromat(r.cvdType)) add((byType[r.cvdType] ??= empty()), r);
      else if (r.cvdType.startsWith('anomalous-')) add(anomalous, r);
    }
    const contradictions =
      truth.verdict === 'FALLA'
        ? own.filter(
            (r) =>
              isDichromat(r.cvdType) &&
              affected.includes(r.cvdType) &&
              r.response === 'distinguishable' &&
              r.confidence >= options.strongConfidence,
          )
        : [];
    const misses =
      truth.verdict === 'PASA' && truth.reason.startsWith('color-only')
        ? own.filter((r) => r.response === 'not-distinguishable')
        : [];
    return { truth, affected, byType, anomalous, contradictions, misses };
  });

  let agree = 0;
  let total = 0;
  let disagree = 0;
  let passTotal = 0;
  for (const p of pairs) {
    if (p.truth.verdict === 'FALLA') {
      for (const t of p.affected) {
        const tally = p.byType[t];
        if (!tally) continue;
        agree += tally.notDistinguishable;
        total += tally.n;
      }
    } else if (p.truth.verdict === 'PASA' && p.truth.reason.startsWith('color-only')) {
      for (const tally of [...Object.values(p.byType), p.anomalous]) {
        disagree += tally.notDistinguishable;
        passTotal += tally.n;
      }
    }
  }
  return {
    participants,
    excluded: participants.filter((p) => !p.reliable),
    pairs,
    failAgreement: { agree, total, ci: wilson(agree, total) },
    passDisagreement: { disagree, total: passTotal, ci: wilson(disagree, passTotal) },
  };
}
