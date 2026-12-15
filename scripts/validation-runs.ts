import { existsSync, readFileSync } from 'node:fs';
import type { CorpusRun } from '../src/corpus/run-data.ts';

/** Ejecuciones que alimentan la validación: los sistemas del corpus y los fixtures. */
export function validationRuns(): { system: string; dir: string; run: CorpusRun }[] {
  const corpus = Object.keys(
    JSON.parse(readFileSync('corpus/systems.json', 'utf8')) as Record<string, unknown>,
  );
  return [...corpus, 'fixtures']
    .filter((s) => existsSync(`corpus/runs/${s}/run.json`))
    .map((system) => {
      const dir = `corpus/runs/${system}`;
      return { system, dir, run: JSON.parse(readFileSync(`${dir}/run.json`, 'utf8')) as CorpusRun };
    });
}
