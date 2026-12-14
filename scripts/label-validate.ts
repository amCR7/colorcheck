// Valida corpus/labels/*.labels.json y avisa de etiquetas obsoletas: pnpm label:validate
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { labelsSchema } from '../src/corpus/labels.ts';
import { isStale } from '../src/corpus/metrics.ts';
import type { CorpusRun } from '../src/corpus/run-data.ts';

const files = readdirSync('corpus/labels').filter((f) => f.endsWith('.labels.json'));
if (files.length === 0) console.log('No hay archivos de etiquetas en corpus/labels/.');
for (const f of files) {
  const parsed = labelsSchema.safeParse(JSON.parse(readFileSync(`corpus/labels/${f}`, 'utf8')));
  if (!parsed.success) {
    console.error(`✗ ${f}:`);
    for (const i of parsed.error.issues.slice(0, 10))
      console.error(`  ${i.path.join('.')}: ${i.message}`);
    process.exitCode = 1;
    continue;
  }
  const l = parsed.data;
  const runFile = `corpus/runs/${l.system}/run.json`;
  const run = existsSync(runFile) ? (JSON.parse(readFileSync(runFile, 'utf8')) as CorpusRun) : null;
  const reviewed = l.pairs.filter((p) => p.review).length;
  const stale = run ? l.pairs.filter((p) => isStale(p, run)).length : null;
  console.log(
    `✓ ${f}: ${reviewed}/${l.pairs.length} revisados, obsoletos: ${stale ?? 'sin ejecución para comprobar'}`,
  );
}
