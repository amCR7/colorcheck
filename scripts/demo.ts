// Demo: sirve el Storybook de fixtures, ejecuta colorcheck y deja el informe en ./colorcheck-report
// Se ejecuta dentro de Docker: pnpm demo
import { resolve } from 'node:path';
import { runStorybook } from '../src/cli/run.ts';
import { loadConfig } from '../src/config/load.ts';
import { startStaticServer } from './static-server.ts';

const dir = resolve('fixtures/storybook-static');
const { url, server } = await startStaticServer(dir);
try {
  const config = await loadConfig('fixtures/storybook/colorcheck.config.json');
  process.exitCode = await runStorybook({ url, config, mode: 'warn', outDir: 'colorcheck-report' });
} finally {
  server.close();
}
