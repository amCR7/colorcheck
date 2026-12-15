// Precisión y recall estimado a partir de las etiquetas: pnpm corpus:metrics
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { labelsSchema } from '../src/corpus/labels.ts';
import { computeMetrics } from '../src/corpus/metrics.ts';
import type { CorpusRun } from '../src/corpus/run-data.ts';

const systems = JSON.parse(readFileSync('corpus/systems.json', 'utf8')) as Record<
  string,
  { holdout: boolean }
>;
const pct = (x: number | null) => (x === null ? '—' : `${(x * 100).toFixed(1)} %`);
const ci = (c: [number, number] | null) => (c ? `[${pct(c[0])}, ${pct(c[1])}]` : '—');
const lines = [
  '| Sistema | Pares | FALLA / PASA / NC | Precisión (IC 95 %) | Recall estimado (IC 95 %) | Sin revisar | Dudosos | Obsoletos | Revisor |',
  '|---|---:|---|---|---|---:|---:|---:|---|',
];
for (const [name, s] of Object.entries(systems)) {
  const runFile = `corpus/runs/${name}/run.json`;
  const labelFile = `corpus/labels/${name}.labels.json`;
  if (!existsSync(runFile) || !existsSync(labelFile)) {
    lines.push(
      `| ${name} | — | — | sin ${existsSync(runFile) ? 'etiquetas' : 'ejecución'} | — | — | — | — | — |`,
    );
    continue;
  }
  const run = JSON.parse(readFileSync(runFile, 'utf8')) as CorpusRun;
  const labels = labelsSchema.parse(JSON.parse(readFileSync(labelFile, 'utf8')));
  const m = computeMetrics(run, labels);
  const reviewers = [
    ...new Set(labels.pairs.flatMap((l) => (l.review ? [l.review.reviewer] : []))),
  ];
  const p = m.precision;
  lines.push(
    `| ${name}${s.holdout ? ' (ciego)' : ''} | ${m.counts.total} | ${m.counts.fail} / ${m.counts.pass} / ${m.counts.inconclusive} | ${pct(p.value)} ${p.value === null ? '' : ci(p.ci)} (${p.tp}/${p.tp + p.fp}) | ${pct(m.recall.value)} ${ci(m.recall.ci)} (omitidos ${m.recall.missed}/${m.recall.sampled}) | ${m.unreviewed} | ${m.unsure} | ${m.stale} | ${reviewers.join(', ') || '—'} |`,
  );
}
const out = lines.join('\n') + '\n';
writeFileSync('corpus/metrics.md', out);
console.log(out);
