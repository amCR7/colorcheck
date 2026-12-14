import { ColorcheckError } from '../errors.ts';

export interface StoryEntry {
  id: string;
  title: string;
  name: string;
}

export type ArgValue = string | number | boolean;

/** Quita `/iframe.html`, `/index.html`, query y barra final. */
export function normalizeBaseUrl(input: string): string {
  let u: URL;
  try {
    u = new URL(input);
  } catch {
    throw new ColorcheckError(`URL de Storybook inválida: "${input}"`);
  }
  u.search = '';
  u.hash = '';
  u.pathname = u.pathname.replace(/\/(iframe|index)\.html$/, '').replace(/\/+$/, '');
  return u.toString().replace(/\/$/, '');
}

export async function fetchStories(
  baseUrl: string,
  timeoutMs = 20_000,
): Promise<Map<string, StoryEntry>> {
  const url = `${baseUrl}/index.json`;
  let res: Response;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  } catch (e) {
    const cause = (e as { cause?: { code?: string } }).cause?.code ?? (e as Error).name;
    throw new ColorcheckError(
      `No se pudo conectar con Storybook en ${baseUrl} (${cause}). ` +
        '¿Está en marcha? Si colorcheck corre en Docker, usa --network=host o una URL accesible desde el contenedor.',
    );
  }
  if (!res.ok) {
    throw new ColorcheckError(
      `Storybook respondió ${res.status} a ${url}. Se necesita Storybook 7+ con index.json (¿URL correcta?).`,
    );
  }
  let json: { entries?: Record<string, unknown>; stories?: Record<string, unknown> };
  try {
    json = (await res.json()) as typeof json;
  } catch {
    throw new ColorcheckError(`${url} no devolvió JSON válido (¿es realmente un Storybook?).`);
  }
  const raw = json.entries ?? json.stories;
  if (!raw || typeof raw !== 'object') {
    throw new ColorcheckError(
      `${url} no contiene "entries" ni "stories": formato de índice no reconocido.`,
    );
  }
  const out = new Map<string, StoryEntry>();
  for (const [id, e] of Object.entries(raw)) {
    const entry = e as { type?: string; title?: string; name?: string };
    if (entry.type && entry.type !== 'story') continue;
    out.set(id, { id, title: entry.title ?? '', name: entry.name ?? '' });
  }
  return out;
}

function encodeArg(key: string, value: ArgValue): string {
  const v = typeof value === 'boolean' ? `!${value}` : String(value);
  if (!/^[\w.-]+$/.test(key)) {
    throw new ColorcheckError(`Nombre de arg no válido para la URL de Storybook: "${key}"`);
  }
  if (typeof value !== 'boolean' && !/^[\w .-]*$/.test(v)) {
    throw new ColorcheckError(
      `El valor "${v}" del arg "${key}" no se puede pasar por URL: Storybook solo admite letras, números, espacios, "_", "-" y ".".`,
    );
  }
  return `${key}:${v}`;
}

export function storyUrl(baseUrl: string, id: string, args: Record<string, ArgValue> = {}): string {
  const parts = Object.entries(args).map(([k, v]) => encodeArg(k, v));
  const q = new URLSearchParams({ id, viewMode: 'story' });
  if (parts.length) q.set('args', parts.join(';'));
  return `${baseUrl}/iframe.html?${q.toString().replace(/%3A/g, ':').replace(/%3B/g, ';')}`;
}

/** Sugiere ids parecidos para un id inexistente. */
export function suggestIds(id: string, known: Iterable<string>, max = 5): string[] {
  const prefix = id.split('--')[0] ?? id;
  return [...known].filter((k) => k.startsWith(prefix) || k.includes(prefix)).slice(0, max);
}
