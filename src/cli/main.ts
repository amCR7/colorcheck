#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { loadConfig } from '../config/load.ts';
import { ColorcheckError } from '../errors.ts';
import { formatConsole, exitCodeFor } from '../report/console.ts';
import { writeReport } from '../report/write.ts';
import { checkTokens } from '../tokens/check.ts';
import { parseTokens } from '../tokens/parse.ts';
import { runStorybook } from './run.ts';

const HELP = `colorcheck — detecta información transmitida solo por color (WCAG 1.4.1)

Uso:
  colorcheck run --storybook <url> --config <ruta> [--out <dir>] [--mode fail|warn]
  colorcheck tokens --tokens <ruta> --config <ruta> [--out <dir>] [--mode fail|warn]

Códigos de salida: 0 sin fallos (o modo warn), 1 hay FALLA, 2 error de uso/config/Storybook.`;

async function main(argv: string[]): Promise<number> {
  const [command, ...rest] = argv;
  if (!command || command === '--help' || command === '-h') {
    console.log(HELP);
    return command ? 0 : 2;
  }
  if (command !== 'run' && command !== 'tokens') {
    throw new ColorcheckError(`Comando desconocido "${command}".\n\n${HELP}`);
  }
  const { values } = parseArgs({
    args: rest,
    options: {
      storybook: { type: 'string' },
      tokens: { type: 'string' },
      config: { type: 'string' },
      out: { type: 'string', default: 'colorcheck-report' },
      mode: { type: 'string' },
    },
    strict: true,
  });
  if (!values.config) throw new ColorcheckError('Falta --config <ruta>.');
  if (values.mode && values.mode !== 'fail' && values.mode !== 'warn') {
    throw new ColorcheckError('--mode debe ser "fail" o "warn".');
  }
  const config = await loadConfig(values.config);
  const mode = (values.mode as 'fail' | 'warn' | undefined) ?? config.mode;

  if (command === 'tokens') {
    if (!values.tokens) throw new ColorcheckError('Falta --tokens <ruta>.');
    let json: unknown;
    try {
      json = JSON.parse(readFileSync(values.tokens, 'utf8'));
    } catch (e) {
      throw new ColorcheckError(
        `No se pudo leer los tokens ${values.tokens}: ${(e as Error).message}`,
      );
    }
    const results = checkTokens(parseTokens(json), config);
    const paths = writeReport(values.out!, {
      results,
      artifacts: new Map(),
      config,
      mode,
      source: { kind: 'tokens', location: values.tokens },
    });
    console.log(formatConsole(results));
    console.log(`\nInforme: ${paths.html}\nJSON: ${paths.json}\nResumen: ${paths.md}`);
    return exitCodeFor(results, mode);
  }

  if (!values.storybook) throw new ColorcheckError('Falta --storybook <url>.');
  return runStorybook({ url: values.storybook, config, mode, outDir: values.out! });
}

main(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code;
  },
  (e: unknown) => {
    if (e instanceof ColorcheckError) console.error(`Error: ${e.message}`);
    else if (e instanceof Error && e.name === 'TypeError' && 'code' in e)
      console.error(`Error: ${e.message}`);
    else console.error(e);
    process.exitCode = 2;
  },
);
