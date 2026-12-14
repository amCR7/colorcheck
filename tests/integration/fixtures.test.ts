import { readFileSync } from 'node:fs';
import type { Server } from 'node:http';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { collectStorybook } from '../../src/cli/run.ts';
import { Capturer, DEFAULT_ROOT } from '../../src/capture/capture.ts';
import { storyUrl } from '../../src/capture/storybook.ts';
import { loadConfig } from '../../src/config/load.ts';
import { ColorcheckError } from '../../src/errors.ts';
import type { PairResult } from '../../src/results.ts';
import { startStaticServer } from '../../scripts/static-server.ts';

const expected = JSON.parse(readFileSync('fixtures/storybook/expected.json', 'utf8')) as Record<
  string,
  {
    verdict?: string;
    acceptable?: string[];
    uncertain?: boolean;
    affected?: string[];
    knownLimitation?: boolean;
    failed?: string[];
  }
>;

let server: Server;
let url: string;
let results: PairResult[];

beforeAll(async () => {
  ({ url, server } = await startStaticServer(resolve('fixtures/storybook-static')));
  const config = await loadConfig('fixtures/storybook/colorcheck.config.json');
  ({ results } = await collectStorybook(url, config));
});
afterAll(() => {
  server.close();
});

describe('veredictos de los fixtures', () => {
  it('hay un veredicto esperado por cada par', () => {
    expect(results.map((r) => r.name).sort()).toEqual(Object.keys(expected).sort());
  });

  it.each(Object.entries(expected))('%s', (name, exp) => {
    const r = results.find((x) => x.name === name)!;
    if (exp.uncertain) return; // sin criterio claro: solo se registra (ver docs/calibration.md)
    if (exp.acceptable) expect(exp.acceptable, `${r.reason}: ${r.message}`).toContain(r.verdict);
    else expect(r.verdict, `${r.reason}: ${r.message}`).toBe(exp.verdict);
    if (exp.failed) expect(r.checks?.failed ?? []).toEqual(exp.failed);
    if (exp.affected) expect(r.affected).toEqual(exp.affected);
  });

  it('cero falsos positivos: ningún par esperado PASA o NO CONCLUYENTE sale FALLA', () => {
    const fp = results.filter(
      (r) =>
        r.verdict === 'FALLA' &&
        expected[r.name]!.verdict !== 'FALLA' &&
        !expected[r.name]!.uncertain,
    );
    expect(fp.map((r) => r.name)).toEqual([]);
  });

  it('un cambio no cromático nunca da FALLA', () => {
    for (const r of results.filter((x) => x.reason === 'secondary-signal')) {
      expect(r.verdict).toBe('PASA');
      expect(r.nonChromatic.length).toBeGreaterThan(0);
    }
  });
});

describe('determinismo y robustez de la captura', () => {
  it('dos capturas consecutivas de cada historia dan píxeles idénticos', async () => {
    const cap = await Capturer.launch({ viewport: { width: 800, height: 600 } });
    try {
      for (const id of [
        'fixtures-borderonly--default',
        'fixtures-fillbadge--default',
        'fixtures-bordericon--default',
      ]) {
        const u = storyUrl(
          url,
          id,
          id.includes('fill') ? { status: 'error' } : { status: 'error' },
        );
        const a = await cap.capture(id, u, DEFAULT_ROOT);
        const b = await cap.capture(id, u, DEFAULT_ROOT);
        expect(Buffer.from(a.png).equals(Buffer.from(b.png)), id).toBe(true);
        expect(a.snapshot).toEqual(b.snapshot);
      }
    } finally {
      await cap.close();
    }
  });

  it('la transición CSS de 1 s del fixture no afecta a la captura', async () => {
    const cap = await Capturer.launch({ viewport: { width: 800, height: 600 } });
    try {
      const c = await cap.capture(
        'x',
        storyUrl(url, 'fixtures-borderonly--default', { status: 'error' }),
      );
      // El borde debe estar ya en su color final (#d32f2f), no a medias.
      const { PNG } = await import('pngjs');
      const img = PNG.sync.read(Buffer.from(c.png));
      const i = (1 * img.width + 100) * 4; // 2.ª fila, dentro del borde de 2 px
      expect([img.data[i], img.data[i + 1], img.data[i + 2]]).toEqual([0xd3, 0x2f, 0x2f]);
    } finally {
      await cap.close();
    }
  });
});

describe('errores claros', () => {
  it('Storybook caído', async () => {
    const config = await loadConfig('fixtures/storybook/colorcheck.config.json');
    await expect(collectStorybook('http://127.0.0.1:1', config)).rejects.toThrow(
      /No se pudo conectar con Storybook/,
    );
  });

  it('historia inexistente en la config', async () => {
    const config = await loadConfig('fixtures/storybook/colorcheck.config.json');
    config.components = [
      { story: 'fixtures-borderonly--nope', prop: 'status', values: ['a', 'b'] },
    ];
    await expect(collectStorybook(url, config)).rejects.toThrow(
      /Historias inexistentes[\s\S]*borderonly--nope/,
    );
  });

  it('URL que no es un Storybook', async () => {
    const config = await loadConfig('fixtures/storybook/colorcheck.config.json');
    await expect(collectStorybook(`${url}/assets`, config)).rejects.toThrow(ColorcheckError);
  });

  it('valor de arg no representable en URL: error de configuración antes de capturar', async () => {
    const config = await loadConfig('fixtures/storybook/colorcheck.config.json');
    config.components = [
      { story: 'fixtures-borderonly--default', prop: 'status', values: ['a;b', 'c'] },
    ];
    await expect(collectStorybook(url, config)).rejects.toThrow(/no se puede pasar por URL/);
  });
});
