import { describe, expect, it } from 'vitest';
import { labelsSchema, type Labels } from '../../src/corpus/labels.ts';
import { computeMetrics, isStale, wilson } from '../../src/corpus/metrics.ts';
import type { CorpusRun, RunPair } from '../../src/corpus/run-data.ts';
import { selectForReview } from '../../src/corpus/sample.ts';

const hash = (c: string) => c.repeat(64);
const side = { storyId: 's', args: {}, captureSha256: hash('a'), image: 'i.png' };
const pair = (id: string, verdict: RunPair['verdict']): RunPair => ({
  pairId: id,
  name: id,
  verdict,
  reason: 'r',
  metrics: {},
  a: side,
  b: side,
});
const run = (pairs: RunPair[]): CorpusRun => ({
  system: 'x',
  storybookUrl: 'u',
  indexSha256: hash('b'),
  date: 'd',
  toolVersion: '0',
  thresholdsVersion: 't',
  pairs,
});

const pairs = [
  ...Array.from({ length: 3 }, (_, i) => pair(`f${i}`, 'FALLA')),
  ...Array.from({ length: 100 }, (_, i) => pair(`p${i}`, 'PASA')),
  ...Array.from({ length: 20 }, (_, i) => pair(`n${i}`, 'NO_CONCLUYENTE')),
];

describe('muestreo', () => {
  it('toma todos los FALLA, 40 PASA y 10 NO CONCLUYENTE', () => {
    const s = selectForReview(pairs, 1);
    const n = (k: string) => s.filter((x) => x.sample === k).length;
    expect([n('all-fail'), n('random-pass'), n('random-inconclusive')]).toEqual([3, 40, 10]);
  });
  it('es reproducible con la semilla y no depende del orden de entrada', () => {
    const ids = (p: RunPair[], seed: number) => selectForReview(p, seed).map((x) => x.pair.pairId);
    expect(ids(pairs, 7)).toEqual(ids([...pairs].reverse(), 7));
    expect(ids(pairs, 7)).not.toEqual(ids(pairs, 8));
  });
  it('excluye pares sin capturas', () => {
    const broken = { ...pair('z', 'FALLA'), a: undefined };
    expect(selectForReview([broken], 1)).toEqual([]);
  });
});

describe('métricas', () => {
  it('Wilson coincide con valores conocidos', () => {
    const [lo, hi] = wilson(8, 10);
    expect(lo).toBeCloseTo(0.49, 2);
    expect(hi).toBeCloseTo(0.943, 2);
    expect(wilson(0, 40)[0]).toBe(0);
    expect(wilson(0, 40)[1]).toBeCloseTo(0.0876, 3);
  });

  const labelled = (verdicts: Record<string, 'PASA' | 'FALLA' | 'DUDOSO'>): Labels =>
    labelsSchema.parse({
      schemaVersion: 1,
      system: 'x',
      storybookUrl: 'u',
      indexSha256: hash('b'),
      samplingSeed: 1,
      pairs: Object.entries(verdicts).map(([id, v]) => ({
        pairId: id,
        a: side,
        b: side,
        sample: id.startsWith('f') ? 'all-fail' : 'random-pass',
        tool: { verdict: 'PASA', version: '0', thresholdsVersion: 't', metrics: {} },
        review: {
          reviewer: 'r',
          reviewedAt: 'd',
          humanVerdict: v,
          nonChromaticCues: [],
          notes: '',
        },
      })),
    });

  it('precisión y recall estimado', () => {
    const m = computeMetrics(
      run(pairs),
      labelled({
        f0: 'FALLA',
        f1: 'FALLA',
        f2: 'PASA',
        p0: 'PASA',
        p1: 'FALLA',
        p2: 'PASA',
        p3: 'DUDOSO',
      }),
    );
    expect(m.precision.value).toBeCloseTo(2 / 3, 9);
    expect(m.recall).toMatchObject({ missed: 1, sampled: 3 });
    expect(m.recall.value).toBeCloseTo(2 / (2 + 100 / 3), 9);
    expect(m.unsure).toBe(1);
  });

  it('sin omisiones el recall no se da por perfecto: el intervalo baja de 100 %', () => {
    const m = computeMetrics(run(pairs), labelled({ f0: 'FALLA', p0: 'PASA', p1: 'PASA' }));
    expect(m.recall.value).toBe(1);
    expect(m.recall.ci![0]).toBeLessThan(0.1);
  });

  it('una captura distinta deja la etiqueta obsoleta y no cuenta', () => {
    const labels = labelled({ f0: 'FALLA' });
    const changed = run([{ ...pair('f0', 'FALLA'), a: { ...side, captureSha256: hash('c') } }]);
    expect(isStale(labels.pairs[0]!, changed)).toBe(true);
    expect(computeMetrics(changed, labels)).toMatchObject({
      stale: 1,
      precision: { tp: 0, fp: 0 },
    });
  });
});
