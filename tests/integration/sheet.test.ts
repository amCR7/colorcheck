import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { describe, expect, it } from 'vitest';
import { labelsSchema } from '../../src/corpus/labels.ts';
import { renderSheet } from '../../src/corpus/sheet.ts';

const PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const sha = 'a'.repeat(64);
const side = { storyId: 's', args: {}, captureSha256: sha };
const pair = (i: number) => ({
  pairId: `p${i}`,
  a: side,
  b: side,
  sample: 'all-fail' as const,
  tool: { verdict: 'FALLA' as const, version: '1', thresholdsVersion: '1', metrics: {} },
  review: null,
});
const labels = labelsSchema.parse({
  schemaVersion: 1,
  system: 'x',
  storybookUrl: 'u',
  indexSha256: 'b'.repeat(64),
  samplingSeed: 1,
  pairs: [0, 1, 2, 3, 4, 5].map(pair),
});

describe('hoja de revisión (navegador real)', () => {
  it('deriva el veredicto de las dos preguntas y fija el revisor al descargar', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'sheet-'));
    const file = join(dir, 'review.html');
    writeFileSync(
      file,
      renderSheet(
        labels,
        labels.pairs.map((p) => ({
          pairId: p.pairId,
          name: p.pairId,
          images: [{ label: 'original', a: PNG, b: PNG }],
        })),
      ),
    );
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage({ acceptDownloads: true });
      await page.goto(`file://${file}`);
      const cards = page.locator('.card');
      const answer = async (i: number, o: string, s?: string) => {
        await cards.nth(i).locator(`input[name^="o"][value="${o}"]`).check();
        if (s) await cards.nth(i).locator(`input[name^="s"][value="${s}"]`).check();
      };
      await answer(0, 'si');
      await answer(1, 'no', 'si');
      await answer(2, 'no', 'no');
      await answer(3, 'no', 'dudoso');
      await answer(4, 'dudoso');
      // la tarjeta 5 queda sin responder; el nombre se escribe DESPUÉS de responder
      await page.fill('#reviewer', 'prueba');
      page.on('dialog', (d) => void d.accept());
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.click('#download'),
      ]);
      const out = labelsSchema.parse(JSON.parse(readFileSync(await download.path(), 'utf8')));
      expect(out.pairs.map((p) => p.review?.humanVerdict ?? null)).toEqual([
        'PASA',
        'FALLA',
        'PASA',
        'DUDOSO',
        'DUDOSO',
        null,
      ]);
      expect(out.pairs[1]!.review!.reviewer).toBe('prueba');
      expect(out.pairs[1]!.review!.answers).toEqual({ otherChange: 'no', sameInSimulation: 'si' });
    } finally {
      await browser.close();
    }
  });
});
