// Captura de pantalla completa de un report.html (para revisión visual).
// Uso: pnpm docker:run node scripts/screenshot-report.ts colorcheck-report/report.html out.png
import { chromium } from 'playwright';
import { resolve } from 'node:path';

const [input, output, height, offset] = process.argv.slice(2);
if (!input || !output) throw new Error('Uso: screenshot-report.ts <report.html> <salida.png>');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1100, height: Number(height ?? 900) } });
await page.goto(`file://${resolve(input)}`);
await page.screenshot({
  path: output,
  fullPage: true,
  ...(height
    ? { clip: { x: 0, y: Number(offset ?? 0), width: 1100, height: Number(height) } }
    : {}),
});
await browser.close();
