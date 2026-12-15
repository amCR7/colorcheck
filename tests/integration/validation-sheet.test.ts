import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Page } from 'playwright';
import { describe, expect, it } from 'vitest';
import { renderValidationSheet } from '../../src/validation/sheet.ts';
import { parseResponses } from '../../src/validation/schema.ts';

const PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const trials = ['s:a', 's:b', 'catch-identical-1', 'catch-different-1'].map((id) => ({
  id,
  a: PNG,
  b: PNG,
}));

async function fillIntro(page: Page, pid: string, consent = true) {
  await page.fill('#pid', pid);
  await page.selectOption('#cvd', 'deutan');
  await page.fill('#device', 'portátil');
  if (consent) await page.check('#consent');
  await page.click('#start');
}

describe('hoja de validación (navegador real)', () => {
  it('exige consentimiento, mantiene el orden por participante y descarga un jsonl válido', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'vsheet-'));
    const file = join(dir, 'sheet.html');
    writeFileSync(file, renderValidationSheet(trials));
    const html = readFileSync(file, 'utf8');
    expect(html).not.toMatch(/(simulaci|veredicto|FALLA)/i); // no enseña nada de la herramienta

    const browser = await chromium.launch();
    try {
      const page = await browser.newPage({ acceptDownloads: true });
      await page.goto(`file://${file}`);

      await fillIntro(page, 'p-001', false);
      expect(await page.textContent('#introerr')).toContain('aceptar');
      await page.fill('#pid', 'Ana');
      await page.check('#consent');
      await page.click('#start');
      expect(await page.textContent('#introerr')).toContain('p-001');

      await fillIntro(page, 'p-007');
      for (let i = 0; i < trials.length; i++) {
        await page.check('input[name=resp][value=not-distinguishable]');
        await page.check('input[name=conf][value="4"]');
        await page.click('#next');
      }
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.click('#download'),
      ]);
      const rows = parseResponses(readFileSync(await download.path(), 'utf8'), 'descarga');
      expect(rows).toHaveLength(trials.length);
      expect(new Set(rows.map((x) => x.pairId))).toEqual(new Set(trials.map((t) => t.id)));
      expect(rows.every((x) => x.participantId === 'p-007' && x.cvdType === 'deutan')).toBe(true);
      expect(typeof rows[0]!.swapped).toBe('boolean');

      // Recargar y volver a entrar con el mismo código retoma el avance: ya está todo contestado.
      await page.reload();
      await fillIntro(page, 'p-007');
      expect(await page.isVisible('#done')).toBe(true);
    } finally {
      await browser.close();
    }
  });
});
