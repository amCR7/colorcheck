// Ejecuta colorcheck contra los Storybook públicos. Se ejecuta en Docker: pnpm corpus:run [sistema…]
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { collectStorybook } from '../src/cli/run.ts';
import { loadConfig } from '../src/config/load.ts';
import type { CorpusRun, RunPair, RunSide } from '../src/corpus/run-data.ts';
import type { Capture } from '../src/capture/types.ts';
import { expandPairs, type PairSpec } from '../src/config/expand.ts';
import { writeReport } from '../src/report/write.ts';
import { TOOL_VERSION } from '../src/version.ts';

const systems = JSON.parse(readFileSync('corpus/systems.json', 'utf8')) as Record<
  string,
  { url: string }
>;
const wanted = process.argv.slice(2);
const sha = (x: Uint8Array | string) => createHash('sha256').update(x).digest('hex');

for (const name of wanted.length ? wanted : Object.keys(systems)) {
  const system = systems[name];
  if (!system)
    throw new Error(`Sistema desconocido: ${name} (hay: ${Object.keys(systems).join(', ')})`);
  const config = await loadConfig(`corpus/${name}.config.json`);
  const index = await (
    await fetch(`${system.url}/index.json`, { headers: { 'user-agent': 'colorcheck' } })
  ).text();
  console.log(`\n== ${name}`);
  const run = await collectStorybook(system.url, config, (n) => console.log(`· ${n}`), {
    minIntervalMs: 500,
    userAgentSuffix: 'colorcheck',
  });
  const dir = `corpus/runs/${name}`;
  rmSync(`${dir}/img`, { recursive: true, force: true });
  mkdirSync(`${dir}/img`, { recursive: true });
  const specs = new Map(expandPairs(config).map((s) => [s.id, s]));
  const side = (c: Capture, ref: PairSpec['a'], file: string): RunSide => {
    writeFileSync(`${dir}/img/${file}`, c.png);
    return { storyId: ref.story, args: ref.args, captureSha256: sha(c.png), image: `img/${file}` };
  };
  const pairs: RunPair[] = run.results.map((r, i) => {
    const caps = run.captures.get(r.id);
    const spec = specs.get(r.id);
    const metrics = Object.fromEntries(Object.entries(r.simulations).map(([k, v]) => [k, v.value]));
    if (r.statistic !== null) metrics['statistic'] = r.statistic;
    return {
      pairId: `${name}/${r.id}`,
      name: r.name,
      verdict: r.verdict,
      reason: r.reason,
      metrics,
      ...(caps && spec
        ? { a: side(caps.a, spec.a, `${i}-a.png`), b: side(caps.b, spec.b, `${i}-b.png`) }
        : {}),
    };
  });
  const data: CorpusRun = {
    system: name,
    storybookUrl: run.base,
    indexSha256: sha(index),
    date: new Date().toISOString(),
    toolVersion: TOOL_VERSION,
    thresholdsVersion: `${config.thresholds.failBelow}/${config.thresholds.passAtLeast}/${config.thresholds.normalFloor}@p${config.percentile}`,
    pairs,
  };
  writeFileSync(`${dir}/run.json`, JSON.stringify(data, null, 2) + '\n');
  writeReport(dir, {
    results: run.results,
    artifacts: run.artifacts,
    config,
    mode: 'warn',
    source: { kind: 'storybook', location: run.base },
  });
  const n = (v: string) => pairs.filter((p) => p.verdict === v).length;
  console.log(
    `${name}: ${pairs.length} pares · ${n('FALLA')} FALLA · ${n('PASA')} PASA · ${n('NO_CONCLUYENTE')} NO CONCLUYENTE`,
  );
}
