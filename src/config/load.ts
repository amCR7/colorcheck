import { existsSync, readFileSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import { createJiti } from 'jiti';
import { ColorcheckError } from '../errors.ts';
import { configSchema, type Config } from './schema.ts';

export async function loadConfig(path: string): Promise<Config> {
  const file = resolve(path);
  if (!existsSync(file))
    throw new ColorcheckError(`No existe el archivo de configuración: ${file}`);
  let raw: unknown;
  try {
    if (extname(file) === '.json') raw = JSON.parse(readFileSync(file, 'utf8'));
    else if (['.ts', '.mts', '.js', '.mjs'].includes(extname(file))) {
      raw = await createJiti(import.meta.url, { interopDefault: true }).import(file, {
        default: true,
      });
    } else throw new ColorcheckError(`Extensión de configuración no soportada: ${extname(file)}`);
  } catch (e) {
    if (e instanceof ColorcheckError) throw e;
    throw new ColorcheckError(`No se pudo leer la configuración ${file}: ${(e as Error).message}`);
  }
  const parsed = configSchema.safeParse(raw ?? {});
  if (!parsed.success) {
    const lines = parsed.error.issues.map(
      (i) => `  - ${i.path.join('.') || '(raíz)'}: ${i.message}`,
    );
    throw new ColorcheckError(`Configuración inválida en ${file}:\n${lines.join('\n')}`);
  }
  return parsed.data;
}
