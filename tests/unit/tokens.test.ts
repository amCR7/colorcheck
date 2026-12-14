import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { configSchema } from '../../src/config/schema.ts';
import { ColorcheckError } from '../../src/errors.ts';
import { checkTokens } from '../../src/tokens/check.ts';
import { parseTokens } from '../../src/tokens/parse.ts';

const load = (f: string) =>
  JSON.parse(readFileSync(new URL(`../../fixtures/tokens/${f}`, import.meta.url), 'utf8'));
const cfg = (pairs: { a: string; b: string }[]) => configSchema.parse({ tokens: { pairs } });

describe('parseTokens', () => {
  it('lee DTCG con $type heredado y resuelve alias', () => {
    const t = parseTokens(load('ok.json'));
    expect(t.get('color.success')).toEqual(t.get('color.ok-alias'));
    expect(t.size).toBe(5);
  });
  it('lee JSON plano con alias', () => {
    const t = parseTokens(load('flat.json'));
    expect(t.get('success-alias')).toEqual(t.get('success'));
  });
  it('acepta objeto de color DTCG srgb', () => {
    const t = parseTokens({
      c: { $type: 'color', $value: { colorSpace: 'srgb', components: [1, 0, 0] } },
    });
    expect(t.get('c')).toEqual([1, 0, 0]);
  });
  it('ignora tokens que no son color', () => {
    const t = parseTokens({
      g: { $type: 'dimension', s: { $value: '4px' } },
      c: { $type: 'color', $value: '#fff' },
    });
    expect([...t.keys()]).toEqual(['c']);
  });
  it('alias roto y circular dan error claro', () => {
    expect(() => parseTokens(load('broken-alias.json'))).toThrow(/alias \{color\.nope\}/);
    expect(() =>
      parseTokens({ a: { $type: 'color', $value: '{b}' }, b: { $type: 'color', $value: '{a}' } }),
    ).toThrow(/circular/);
  });
  it('rechaza colores inválidos o con transparencia', () => {
    expect(() => parseTokens({ a: '#zzz' })).toThrow(ColorcheckError);
    expect(() => parseTokens({ a: '#ff000080' })).toThrow(/transparencia/);
  });
});

describe('checkTokens', () => {
  const tokens = parseTokens(load('ok.json'));
  it('amarillo vs azul oscuro PASA', () => {
    const [r] = checkTokens(tokens, cfg([{ a: 'color.warning', b: 'color.info' }]));
    expect(r!.verdict).toBe('PASA');
  });
  it('rojo vs verde FALLA e indica tipo afectado', () => {
    const [r] = checkTokens(
      parseTokens(load('bad.json')),
      cfg([{ a: 'color.success', b: 'color.error' }]),
    );
    expect(r!.verdict).toBe('FALLA');
    expect(r!.affected).toContain('deuteranopia');
    expect(r!.suggestion).toBeTruthy();
  });
  it('un token inexistente lanza error claro', () => {
    expect(() => checkTokens(tokens, cfg([{ a: 'color.warning', b: 'nope' }]))).toThrow(/"nope"/);
  });
  it('sin pares configurados lanza error', () => {
    expect(() => checkTokens(tokens, cfg([]))).toThrow(/tokens\.pairs/);
  });
  it('es determinista', () => {
    const c = cfg([{ a: 'color.warning', b: 'color.info' }]);
    expect(checkTokens(tokens, c)).toEqual(checkTokens(tokens, c));
  });
});

describe('configSchema', () => {
  it('aplica valores por defecto', () => {
    const c = configSchema.parse({});
    expect(c.mode).toBe('fail');
    expect(c.simulations).toHaveLength(3);
  });
  it('rechaza umbrales invertidos', () => {
    expect(() => configSchema.parse({ thresholds: { failBelow: 30, passAtLeast: 10 } })).toThrow();
  });
});
