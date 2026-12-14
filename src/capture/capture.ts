import { chromium, type Browser, type BrowserContext } from 'playwright';
import { ColorcheckError } from '../errors.ts';
import {
  FONTS_READY_EXPR,
  RENDER_DONE_EXPR,
  RENDER_STATE_EXPR,
  SNAPSHOT_EXPR,
  stableExpr,
} from './snapshot-script.ts';
import type { Capture, SnapshotNode } from './types.ts';

export const DEFAULT_ROOT = '#storybook-root > *:first-child';

const FREEZE_CSS =
  '*,*::before,*::after{animation:none!important;transition:none!important;' +
  'scroll-behavior:auto!important;caret-color:transparent!important}';

export interface CapturerOptions {
  viewport: { width: number; height: number };
  timeoutMs?: number;
  /** Perturbación para calibración; por defecto 1. */
  deviceScaleFactor?: number;
}

export class Capturer {
  private readonly browser: Browser;
  private readonly context: BrowserContext;
  private readonly timeoutMs: number;
  private readonly dpr: number;

  private constructor(browser: Browser, context: BrowserContext, timeoutMs: number, dpr: number) {
    this.dpr = dpr;
    this.browser = browser;
    this.context = context;
    this.timeoutMs = timeoutMs;
  }

  static async launch(opts: CapturerOptions): Promise<Capturer> {
    let browser: Browser;
    try {
      browser = await chromium.launch({
        args: ['--force-color-profile=srgb', '--font-render-hinting=none', '--disable-lcd-text'],
      });
    } catch (e) {
      throw new ColorcheckError(
        `No se pudo iniciar Chromium: ${(e as Error).message.split('\n')[0]}\n` +
          'Instala el navegador con `pnpm exec playwright install chromium` o ejecuta colorcheck en ' +
          'la imagen oficial de Playwright (`pnpm docker:run`).',
      );
    }
    const context = await browser.newContext({
      viewport: opts.viewport,
      deviceScaleFactor: opts.deviceScaleFactor ?? 1,
      colorScheme: 'light',
      reducedMotion: 'reduce',
      locale: 'en-US',
      timezoneId: 'UTC',
    });
    return new Capturer(browser, context, opts.timeoutMs ?? 30_000, opts.deviceScaleFactor ?? 1);
  }

  async capture(storyId: string, url: string, root: string = DEFAULT_ROOT): Promise<Capture> {
    const page = await this.context.newPage();
    page.setDefaultTimeout(this.timeoutMs);
    try {
      const res = await page.goto(url, { waitUntil: 'load' });
      if (!res || !res.ok()) {
        throw new ColorcheckError(
          `La historia "${storyId}" respondió ${res?.status() ?? 'sin respuesta'} (${url})`,
        );
      }
      await page.waitForFunction(RENDER_DONE_EXPR);
      const state = (await page.evaluate(RENDER_STATE_EXPR)) as {
        error: boolean;
        noPreview: boolean;
        message: string;
      };
      if (state.error)
        throw new ColorcheckError(`La historia "${storyId}" falló al renderizar: ${state.message}`);
      if (state.noPreview)
        throw new ColorcheckError(`Storybook no encontró la historia "${storyId}".`);

      await page.addStyleTag({ content: FREEZE_CSS });
      await page.evaluate(FONTS_READY_EXPR);
      const target = page.locator(root).first();
      try {
        // Los frameworks con render asíncrono (React) pintan después de `sb-show-main`.
        await target.waitFor({ state: 'attached', timeout: 10_000 });
      } catch {
        throw new ColorcheckError(
          `La historia "${storyId}" no tiene ningún elemento que coincida con "${root}" (tras 10 s). ` +
            'Indica otro selector con `root` en la configuración.',
        );
      }
      // Estabilidad: la caja del elemento no cambia durante varios fotogramas.
      await page.evaluate(stableExpr(root));
      const png = await target.screenshot({
        animations: 'disabled',
        caret: 'hide',
        scale: this.dpr === 1 ? 'css' : 'device',
      });
      const snapshot = (await page.evaluate(
        `${SNAPSHOT_EXPR}(${JSON.stringify(root)})`,
      )) as SnapshotNode | null;
      if (!snapshot) throw new ColorcheckError(`No se pudo leer el DOM de "${storyId}".`);
      const box = snapshot.rect;
      return { storyId, url, png, width: Math.round(box.w), height: Math.round(box.h), snapshot };
    } catch (e) {
      if (e instanceof ColorcheckError) throw e;
      throw new ColorcheckError(
        `Fallo al capturar "${storyId}": ${(e as Error).message.split('\n')[0]}`,
      );
    } finally {
      await page.close();
    }
  }

  async close(): Promise<void> {
    await this.context.close();
    await this.browser.close();
  }
}
