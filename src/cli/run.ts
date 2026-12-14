import { analyzeContext } from '../analysis/context.ts';
import { decodePng } from '../analysis/png.ts';
import { analyzeStates } from '../analysis/states.ts';
import { Capturer, DEFAULT_ROOT, type CapturerOptions } from '../capture/capture.ts';
import { fetchStories, normalizeBaseUrl, storyUrl, suggestIds } from '../capture/storybook.ts';
import type { Capture } from '../capture/types.ts';
import { expandPairs } from '../config/expand.ts';
import type { Config } from '../config/schema.ts';
import type { CvdType } from '../core/index.ts';
import { ColorcheckError } from '../errors.ts';
import { exitCodeFor, formatConsole } from '../report/console.ts';
import { writeReport, type Artifacts } from '../report/write.ts';
import type { PairResult } from '../results.ts';

export interface RunOptions {
  url: string;
  config: Config;
  mode: 'fail' | 'warn';
  outDir: string;
}

export interface Collected {
  results: PairResult[];
  artifacts: Map<string, Artifacts>;
  /** Capturas A/B de cada par de estados. */
  captures: Map<string, { a: Capture; b: Capture }>;
  base: string;
}

/** Captura y analiza todos los pares de la configuración contra un Storybook. */
export async function collectStorybook(
  url: string,
  config: Config,
  onProgress: (name: string) => void = () => {},
  capturerOptions: Omit<CapturerOptions, 'viewport'> = {},
): Promise<Collected> {
  const base = normalizeBaseUrl(url);
  const specs = expandPairs(config);
  if (specs.length === 0 && config.context.length === 0) {
    throw new ColorcheckError(
      'La configuración no define `components`, `pairs` ni `context`: no hay nada que comprobar.',
    );
  }
  const stories = await fetchStories(base);
  const missing = [
    ...new Set([
      ...specs.flatMap((s) => [s.a.story, s.b.story]),
      ...config.context.map((c) => c.story),
    ]),
  ].filter((id) => !stories.has(id));
  if (missing.length) {
    const lines = missing.map((id) => {
      const hint = suggestIds(id, stories.keys());
      return `  - "${id}"${hint.length ? ` (¿quizá: ${hint.join(', ')}?)` : ''}`;
    });
    throw new ColorcheckError(
      `Historias inexistentes en ${base}/index.json:\n${lines.join('\n')}\nHay ${stories.size} historias en total.`,
    );
  }

  // Falla pronto (error de configuración) si algún arg no se puede pasar por URL.
  for (const spec of specs) {
    storyUrl(base, spec.a.story, spec.a.args);
    storyUrl(base, spec.b.story, spec.b.args);
  }

  for (const c of config.context) storyUrl(base, c.story, c.args);

  const capturer = await Capturer.launch({ viewport: config.viewport, ...capturerOptions });
  const cache = new Map<string, Promise<Capture>>();
  const grab = (story: string, args: Record<string, string | number | boolean>, root: string) => {
    const url = storyUrl(base, story, args);
    const key = `${url}#${root}`;
    let p = cache.get(key);
    if (!p) {
      p = capturer.capture(story, url, root);
      cache.set(key, p);
    }
    return p;
  };

  const results: PairResult[] = [];
  const artifacts = new Map<string, Artifacts>();
  const captures = new Map<string, { a: Capture; b: Capture }>();
  try {
    for (const spec of specs) {
      const root = spec.root ?? DEFAULT_ROOT;
      onProgress(spec.name);
      try {
        const a = await grab(spec.a.story, spec.a.args, root);
        const b = await grab(spec.b.story, spec.b.args, root);
        const { result, artifacts: art } = analyzeStates(spec.id, spec.name, a, b, {
          thresholds: config.thresholds,
          normalFloor: config.thresholds.normalFloor,
          percentile: config.percentile,
          simulations: config.simulations as CvdType[],
        });
        results.push(result);
        captures.set(spec.id, { a, b });
        if (art) artifacts.set(spec.id, { kind: 'states', ...art });
      } catch (e) {
        if (!(e instanceof ColorcheckError)) throw e;
        results.push({
          id: spec.id,
          kind: 'state-pair',
          name: spec.name,
          verdict: 'NO_CONCLUYENTE',
          reason: 'capture-error',
          message: e.message,
          affected: [],
          borderline: [],
          statistic: null,
          normal: null,
          simulations: {},
          nonChromatic: [],
          inputs: {
            a: storyUrl(base, spec.a.story, spec.a.args),
            b: storyUrl(base, spec.b.story, spec.b.args),
          },
        });
      }
    }
    for (const c of config.context) {
      const name = c.name ?? `${c.story} · ${c.target} vs ${c.context}`;
      const id = `context:${c.story}|${c.target}|${c.context}|${JSON.stringify(c.args ?? {})}`;
      const url = storyUrl(base, c.story, c.args);
      onProgress(name);
      try {
        const shot = await capturer.captureContext(c.story, url, c, c.root ?? DEFAULT_ROOT);
        results.push(
          analyzeContext(id, name, shot, c, { simulations: config.simulations as CvdType[] }),
        );
        artifacts.set(id, {
          kind: 'context',
          rest: decodePng(shot.rest.png),
          hover: shot.hover ? decodePng(shot.hover.png) : null,
          focus: shot.focus ? decodePng(shot.focus.png) : null,
        });
      } catch (e) {
        if (!(e instanceof ColorcheckError)) throw e;
        results.push({
          id,
          kind: 'context',
          name,
          verdict: 'NO_CONCLUYENTE',
          reason: 'capture-error',
          message: e.message,
          affected: [],
          borderline: [],
          statistic: null,
          normal: null,
          simulations: {},
          nonChromatic: [],
          inputs: { a: `${url} · ${c.target}`, b: `${url} · ${c.context}` },
        });
      }
    }
  } finally {
    await capturer.close();
  }

  return { results, artifacts, captures, base };
}

export async function runStorybook(opts: RunOptions): Promise<number> {
  const { results, artifacts, base } = await collectStorybook(opts.url, opts.config, (n) =>
    process.stderr.write(`· ${n}\n`),
  );
  const config = opts.config;
  const paths = writeReport(opts.outDir, {
    results,
    artifacts,
    config,
    mode: opts.mode,
    source: { kind: 'storybook', location: base },
  });
  console.log(formatConsole(results));
  console.log(`\nInforme: ${paths.html}\nJSON: ${paths.json}\nResumen: ${paths.md}`);
  return exitCodeFor(results, opts.mode);
}
