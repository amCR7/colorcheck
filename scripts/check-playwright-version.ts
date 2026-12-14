// Falla si la versión de Playwright difiere entre package.json (playwright y @playwright/test),
// el tag de la imagen en docker/Dockerfile y, si está instalado, el paquete resuelto.
import { existsSync, readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (p: string) => readFileSync(new URL(p, root), 'utf8');

const pkg = JSON.parse(read('package.json')) as {
  devDependencies?: Record<string, string>;
  dependencies?: Record<string, string>;
};
const deps = { ...pkg.dependencies, ...pkg.devDependencies };
const found: Record<string, string | undefined> = {
  'package.json playwright': deps['playwright'],
  'package.json @playwright/test': deps['@playwright/test'],
  'docker/Dockerfile': /^FROM\s+mcr\.microsoft\.com\/playwright:v(\d+\.\d+\.\d+)-/m.exec(
    read('docker/Dockerfile'),
  )?.[1],
};
for (const name of ['playwright', '@playwright/test']) {
  const p = `node_modules/${name}/package.json`;
  if (existsSync(new URL(p, root))) {
    found[`instalado ${name}`] = (JSON.parse(read(p)) as { version: string }).version;
  }
}

const exact = /^\d+\.\d+\.\d+$/;
const values = Object.values(found);
const problems: string[] = [];
for (const [k, v] of Object.entries(found)) {
  if (!v) problems.push(`${k}: no encontrada`);
  else if (!exact.test(v)) problems.push(`${k}: "${v}" no es una versión exacta`);
}
if (new Set(values).size > 1) problems.push('las versiones no coinciden');

if (problems.length) {
  console.error('Versiones de Playwright inconsistentes:');
  for (const [k, v] of Object.entries(found)) console.error(`  ${k}: ${v ?? '—'}`);
  for (const p of problems) console.error(`  ! ${p}`);
  process.exit(1);
}
console.log(`Playwright ${values[0]} consistente en: ${Object.keys(found).join(', ')}`);
