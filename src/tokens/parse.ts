import { parseHex, type Rgb } from '../core/index.ts';
import { ColorcheckError } from '../errors.ts';

export type TokenMap = ReadonlyMap<string, Rgb>;

const ALIAS = /^\{([^{}]+)\}$/;

interface Raw {
  value: unknown;
  type: string | undefined;
}

function isObject(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

/** Recorre el árbol. Con `$value` es DTCG; si no, JSON plano (hojas string = color o alias). */
function collect(
  node: Record<string, unknown>,
  path: string[],
  inheritedType: string | undefined,
  dtcg: boolean,
  out: Map<string, Raw>,
): void {
  const type = typeof node['$type'] === 'string' ? (node['$type'] as string) : inheritedType;
  if (dtcg && '$value' in node) {
    out.set(path.join('.'), { value: node['$value'], type });
    return;
  }
  for (const [k, v] of Object.entries(node)) {
    if (k.startsWith('$')) continue;
    if (isObject(v)) collect(v, [...path, k], type, dtcg, out);
    else if (!dtcg) out.set([...path, k].join('.'), { value: v, type: undefined });
  }
}

function hasDtcgValue(node: unknown): boolean {
  if (!isObject(node)) return false;
  if ('$value' in node) return true;
  return Object.values(node).some(hasDtcgValue);
}

function toRgb(path: string, value: unknown): Rgb {
  if (typeof value === 'string') {
    const c = parseHex(value);
    if (c) return c;
    if (/^#[0-9a-f]{8}$/i.test(value.trim()) || /^#[0-9a-f]{4}$/i.test(value.trim())) {
      throw new ColorcheckError(
        `Token "${path}": los colores con transparencia no están soportados (${value})`,
      );
    }
    throw new ColorcheckError(
      `Token "${path}": color no reconocido "${value}" (se admite #rgb y #rrggbb)`,
    );
  }
  if (isObject(value)) {
    if (typeof value['hex'] === 'string') return toRgb(path, value['hex']);
    const comps = value['components'];
    if (
      (value['colorSpace'] === 'srgb' || value['colorSpace'] === undefined) &&
      Array.isArray(comps) &&
      comps.length >= 3 &&
      comps.slice(0, 3).every((n) => typeof n === 'number' && n >= 0 && n <= 1)
    ) {
      if (typeof value['alpha'] === 'number' && value['alpha'] < 1) {
        throw new ColorcheckError(
          `Token "${path}": los colores con transparencia no están soportados`,
        );
      }
      return [comps[0] as number, comps[1] as number, comps[2] as number];
    }
    throw new ColorcheckError(`Token "${path}": espacio de color no soportado (solo sRGB)`);
  }
  throw new ColorcheckError(`Token "${path}": valor de color inválido`);
}

/** Parsea tokens W3C DTCG o JSON plano a un mapa ruta → color sRGB. Resuelve alias. */
export function parseTokens(json: unknown): TokenMap {
  if (!isObject(json)) throw new ColorcheckError('El archivo de tokens debe ser un objeto JSON');
  const raw = new Map<string, Raw>();
  collect(json, [], undefined, hasDtcgValue(json), raw);

  const resolved = new Map<string, Rgb>();
  const resolve = (path: string, stack: string[]): Rgb | undefined => {
    const cached = resolved.get(path);
    if (cached) return cached;
    const entry = raw.get(path);
    if (!entry) return undefined;
    if (stack.includes(path)) {
      throw new ColorcheckError(`Alias circular: ${[...stack, path].join(' → ')}`);
    }
    if (typeof entry.value === 'string') {
      const m = ALIAS.exec(entry.value.trim());
      if (m) {
        const target = m[1]!;
        const rgb = resolve(target, [...stack, path]);
        if (!rgb) {
          throw new ColorcheckError(
            `Token "${path}": el alias {${target}} no existe o no es un color`,
          );
        }
        resolved.set(path, rgb);
        return rgb;
      }
    }
    if (entry.type !== undefined && entry.type !== 'color') return undefined;
    const rgb = toRgb(path, entry.value);
    resolved.set(path, rgb);
    return rgb;
  };

  const out = new Map<string, Rgb>();
  for (const path of raw.keys()) {
    const rgb = resolve(path, []);
    if (rgb) out.set(path, rgb);
  }
  return out;
}
