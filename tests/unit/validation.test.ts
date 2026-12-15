import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { analyze, assessParticipants, type PairTruth } from '../../src/validation/analyze.ts';
import {
  parseResponses,
  responseSchema,
  validationJsonSchema,
  type Response,
} from '../../src/validation/schema.ts';

const base: Omit<Response, 'pairId' | 'participantId' | 'cvdType' | 'response' | 'confidence'> = {
  schemaVersion: 1,
  cvdAssessment: { method: 'self-report', result: 'x' },
  task: 'forced-choice-distinguish',
  responseTimeMs: 1000,
  display: {},
  sessionDate: '2026-12-15',
  consentRef: 'consent-v1',
};
const r = (
  participantId: string,
  cvdType: Response['cvdType'],
  pairId: string,
  response: Response['response'],
  confidence = 5,
): Response => ({ ...base, participantId, cvdType, pairId, response, confidence });

/** Respuestas de control correctas para un participante. */
const controls = (id: string, t: Response['cvdType']): Response[] => [
  r(id, t, 'catch-identical-1', 'not-distinguishable'),
  r(id, t, 'catch-different-1', 'distinguishable'),
];

const fail: PairTruth = {
  pairId: 's:fail',
  name: 'F',
  system: 's',
  verdict: 'FALLA',
  reason: 'color-only-indistinguishable',
  simulations: { protanopia: 16, deuteranopia: 7, tritanopia: 60 },
};
const pass: PairTruth = {
  pairId: 's:pass',
  name: 'P',
  system: 's',
  verdict: 'PASA',
  reason: 'color-only-distinguishable',
  simulations: { protanopia: 30, deuteranopia: 30, tritanopia: 30 },
};

describe('esquema', () => {
  it('rechaza participantes no anónimos', () => {
    expect(
      responseSchema.safeParse({ ...r('Ana', 'protan', 'p', 'unsure'), participantId: 'Ana' })
        .success,
    ).toBe(false);
  });
  it('corpus/validation/schema.json está al día (pnpm schema)', () => {
    expect(JSON.parse(readFileSync('corpus/validation/schema.json', 'utf8'))).toEqual(
      JSON.parse(validationJsonSchema()),
    );
  });
  it('parseResponses indica archivo y línea del error', () => {
    expect(() => parseResponses('{"a":1}\n', 'x.jsonl')).toThrow(/x\.jsonl, línea 1/);
  });
});

describe('pruebas de control', () => {
  it('excluye a quien ve distintas dos imágenes idénticas o iguales dos muy distintas', () => {
    const rs = [
      r('p-001', 'deutan', 'catch-identical-1', 'distinguishable'),
      r('p-002', 'deutan', 'catch-different-1', 'not-distinguishable'),
      ...controls('p-003', 'deutan'),
    ];
    const p = assessParticipants(rs);
    expect(p.map((x) => [x.id, x.reliable])).toEqual([
      ['p-001', false],
      ['p-002', false],
      ['p-003', true],
    ]);
  });
});

describe('análisis', () => {
  it('FALLA: cuenta solo a los dicrómatas del tipo afectado', () => {
    const rs = [
      ...controls('p-001', 'deutan'),
      r('p-001', 'deutan', 's:fail', 'not-distinguishable'),
      ...controls('p-002', 'protan'),
      r('p-002', 'protan', 's:fail', 'distinguishable', 5), // protan (16) no está afectado
      ...controls('p-003', 'tritan'),
      r('p-003', 'tritan', 's:fail', 'distinguishable', 5), // tritan (60) tampoco
    ];
    const a = analyze(rs, [fail]);
    expect(a.pairs[0]!.affected).toEqual(['deutan']);
    expect(a.failAgreement).toMatchObject({ agree: 1, total: 1 });
    expect(a.pairs[0]!.contradictions).toHaveLength(0);
  });
  it('un deután que distingue un FALLA con confianza es un posible falso positivo', () => {
    const rs = [
      ...controls('p-001', 'deutan'),
      r('p-001', 'deutan', 's:fail', 'distinguishable', 5),
    ];
    expect(analyze(rs, [fail]).pairs[0]!.contradictions).toHaveLength(1);
    const weak = [
      ...controls('p-001', 'deutan'),
      r('p-001', 'deutan', 's:fail', 'distinguishable', 2),
    ];
    expect(analyze(weak, [fail]).pairs[0]!.contradictions).toHaveLength(0);
  });
  it('un anómalo que distingue un FALLA no lo contradice (la simulación es al 100 %)', () => {
    const rs = [
      ...controls('p-001', 'anomalous-deutan'),
      r('p-001', 'anomalous-deutan', 's:fail', 'distinguishable', 5),
    ];
    const a = analyze(rs, [fail]);
    expect(a.pairs[0]!.contradictions).toHaveLength(0);
    expect(a.pairs[0]!.anomalous.distinguishable).toBe(1);
  });
  it('PASA por color: «no los distingo» es una posible omisión', () => {
    const rs = [
      ...controls('p-001', 'protan'),
      r('p-001', 'protan', 's:pass', 'not-distinguishable'),
    ];
    const a = analyze(rs, [pass]);
    expect(a.pairs[0]!.misses).toHaveLength(1);
    expect(a.passDisagreement).toMatchObject({ disagree: 1, total: 1 });
  });
  it('ignora las respuestas de participantes no fiables', () => {
    const rs = [
      r('p-001', 'deutan', 'catch-identical-1', 'distinguishable'),
      r('p-001', 'deutan', 's:fail', 'distinguishable', 5),
    ];
    const a = analyze(rs, [fail]);
    expect(a.excluded).toHaveLength(1);
    expect(a.pairs[0]!.contradictions).toHaveLength(0);
    expect(a.failAgreement.total).toBe(0);
  });
});
