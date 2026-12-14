import { defineConfig } from 'tsup';

export default defineConfig({
  entry: { 'core/index': 'src/core/index.ts', 'cli/main': 'src/cli/main.ts' },
  format: ['esm'],
  dts: { entry: { 'core/index': 'src/core/index.ts' } },
  clean: true,
  target: 'es2022',
  platform: 'node',
});
