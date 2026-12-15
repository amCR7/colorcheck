import type { ArgValue } from '../capture/storybook.ts';
import { ColorcheckError } from '../errors.ts';
import type { Config } from './schema.ts';

export interface PairSpec {
  id: string;
  name: string;
  a: { story: string; args: Record<string, ArgValue> };
  b: { story: string; args: Record<string, ArgValue> };
  root?: string;
}

function ref(r: Config['pairs'][number]['a']): PairSpec['a'] {
  return typeof r === 'string' ? { story: r, args: {} } : { story: r.story, args: r.args ?? {} };
}

function argsKey(args: Record<string, ArgValue>): string {
  return Object.entries(args)
    .sort(([x], [y]) => x.localeCompare(y))
    .map(([k, v]) => `${k}=${v}`)
    .join(',');
}

/** Expande `components` (todas las parejas de valores) y `pairs` explícitos. */
export function expandPairs(config: Config): PairSpec[] {
  const out: PairSpec[] = [];
  for (const c of config.components) {
    const label = c.name ?? c.story;
    // Los args fijos forman parte del id: dos entradas que solo difieren en ellos son pares distintos.
    const fixed = c.args ? `[${argsKey(c.args)}]` : '';
    for (let i = 0; i < c.values.length; i++) {
      for (let j = i + 1; j < c.values.length; j++) {
        const va = c.values[i]!;
        const vb = c.values[j]!;
        out.push({
          id: `${c.story}${fixed}|${c.prop}:${va}|${vb}`,
          name: `${label} · ${c.prop}: ${va} vs ${vb}`,
          a: { story: c.story, args: { ...c.args, [c.prop]: va } },
          b: { story: c.story, args: { ...c.args, [c.prop]: vb } },
          root: c.root,
        });
      }
    }
  }
  for (const p of config.pairs) {
    const a = ref(p.a);
    const b = ref(p.b);
    out.push({
      id: `${a.story}[${argsKey(a.args)}]|${b.story}[${argsKey(b.args)}]`,
      name: p.name ?? `${a.story} vs ${b.story}`,
      a,
      b,
      root: p.root,
    });
  }
  const seen = new Set<string>();
  for (const spec of out) {
    if (seen.has(spec.id)) {
      throw new ColorcheckError(`Par repetido en la configuración: "${spec.name}" (${spec.id}).`);
    }
    seen.add(spec.id);
  }
  return out;
}
