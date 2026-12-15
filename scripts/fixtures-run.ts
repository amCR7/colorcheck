// Captura los pares de los fixtures y los guarda como una «ejecución» más para la validación con
// personas daltónicas (corpus/runs/fixtures). Dentro de Docker: se llama desde pnpm validation:sheet.
import { createHash } from 'node:crypto';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { collectStorybook } from '../src/cli/run.ts';
import { expandPairs } from '../src/config/expand.ts';
import { loadConfig } from '../src/config/load.ts';
import type { CorpusRun, RunPair, RunSide } from '../src/corpus/run-data.ts';
import { TOOL_VERSION } from '../src/version.ts';
import { startStaticServer } from './static-server.ts';

const sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');
const config = await loadConfig('fixtures/storybook/colorcheck.config.json');
const { url, server } = await startStaticServer(resolve('fixtures/storybook-static'));
const run = await collectStorybook(url, config);
server.close();

const dir = 'corpus/runs/fixtures';
rmSync(`${dir}/img`, { recursive: true, force: true });
mkdirSync(`${dir}/img`, { recursive: true });
const specs = new Map(expandPairs(config).map((s) => [s.id, s]));
const pairs: RunPair[] = run.results.map((r, i) => {
  const caps = run.captures.get(r.id);
  const spec = specs.get(r.id);
  const metrics = Object.fromEntries(Object.entries(r.simulations).map(([k, v]) => [k, v.value]));
  if (r.statistic !== null) metrics['statistic'] = r.statistic;
  const side = (png: Uint8Array, ref: NonNullable<typeof spec>['a'], file: string): RunSide => {
    writeFileSync(`${dir}/img/${file}`, png);
    return { storyId: ref.story, args: ref.args, captureSha256: sha(png), image: `img/${file}` };
  };
  return {
    pairId: `fixtures/${r.id}`,
    name: r.name,
    verdict: r.verdict,
    reason: r.reason,
    metrics,
    ...(caps && spec
      ? { a: side(caps.a.png, spec.a, `${i}-a.png`), b: side(caps.b.png, spec.b, `${i}-b.png`) }
      : {}),
  };
});
const data: CorpusRun = {
  system: 'fixtures',
  storybookUrl: 'fixtures/storybook-static',
  indexSha256: '',
  date: new Date().toISOString(),
  toolVersion: TOOL_VERSION,
  thresholdsVersion: `${config.thresholds.failBelow}/${config.thresholds.passAtLeast}/${config.thresholds.normalFloor}@p${config.percentile}`,
  pairs,
};
writeFileSync(`${dir}/run.json`, JSON.stringify(data, null, 2) + '\n');
console.log(`fixtures: ${pairs.length} pares`);
