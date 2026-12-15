import { describe, expect, it } from 'vitest';
import { expandPairs } from '../../src/config/expand.ts';
import { configSchema } from '../../src/config/schema.ts';

const entry = { story: 's', prop: 'p', values: [false, true] };
const config = (components: unknown[]) => configSchema.parse({ components });

describe('expandPairs', () => {
  it('entradas que solo difieren en args fijos tienen ids distintos', () => {
    const ids = expandPairs(
      config([
        { ...entry, args: { kind: 'a' } },
        { ...entry, args: { kind: 'b' } },
      ]),
    ).map((s) => s.id);
    expect(new Set(ids).size).toBe(2);
  });
  it('un par repetido es un error de configuración', () => {
    expect(() => expandPairs(config([entry, entry]))).toThrow(/Par repetido/);
  });
});
