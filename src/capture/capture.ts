import { chromium, type Browser, type BrowserContext, type Locator, type Page } from 'playwright';
import { ColorcheckError } from '../errors.ts';
import {
  FONTS_READY_EXPR,
  RENDER_DONE_EXPR,
  RENDER_STATE_EXPR,
  SNAPSHOT_EXPR,
  stableExpr,
} from './snapshot-script.ts';
import { CONTEXT_EXPR, focusedExpr } from './context-script.ts';
import type { Capture, ContextCapture, ContextSnapshot, SnapshotNode, StateShot } from './types.ts';

export const DEFAULT_ROOT = '#storybook-root > *:first-child';

const FREEZE_CSS =
  '*,*::before,*::after{animation:none!important;transition:none!important;' +
  'scroll-behavior:auto!important;caret-color:transparent!important}';

export interface CapturerOptions {
  viewport: { width: number; height: number };
  timeoutMs?: number;
  /** Perturbación para calibración; por defecto 1. */
  deviceScaleFactor?: number;
  /** Cortesía con servidores ajenos: intervalo mínimo entre cargas de historias. */
  minIntervalMs?: number;
  /** Texto que se añade al User-Agent. */
  userAgentSuffix?: string;
  /** Perturbación para calibración (p. ej. otro fondo de página). */
  extraCss?: string;
}

export class Capturer {
  private readonly browser: Browser;
  private readonly context: BrowserContext;
  private readonly timeoutMs: number;
  private readonly dpr: number;
  private minIntervalMs = 0;
  private extraCss = '';
  private lastLoad = 0;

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
    let userAgent: string | undefined;
    if (opts.userAgentSuffix) {
      const probe = await browser.newPage();
      userAgent = `${(await probe.evaluate('navigator.userAgent')) as string} ${opts.userAgentSuffix}`;
      await probe.close();
    }
    const context = await browser.newContext({
      userAgent,
      viewport: opts.viewport,
      deviceScaleFactor: opts.deviceScaleFactor ?? 1,
      colorScheme: 'light',
      reducedMotion: 'reduce',
      locale: 'en-US',
      timezoneId: 'UTC',
    });
    const capturer = new Capturer(
      browser,
      context,
      opts.timeoutMs ?? 30_000,
      opts.deviceScaleFactor ?? 1,
    );
    capturer.minIntervalMs = opts.minIntervalMs ?? 0;
    capturer.extraCss = opts.extraCss ?? '';
    return capturer;
  }

  private async open(page: Page, storyId: string, url: string, root: string): Promise<Locator> {
    const wait = this.lastLoad + this.minIntervalMs - Date.now();
    if (wait > 0) await page.waitForTimeout(wait);
    this.lastLoad = Date.now();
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

    await page.addStyleTag({ content: FREEZE_CSS + this.extraCss });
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
    return target;
  }

  /** Captura en reposo, con :hover y con :focus para comparar un elemento con su contexto. */
  async captureContext(
    storyId: string,
    url: string,
    selectors: { target: string; context: string },
    root: string = DEFAULT_ROOT,
  ): Promise<ContextCapture> {
    const page = await this.context.newPage();
    page.setDefaultTimeout(this.timeoutMs);
    try {
      const rootEl = await this.open(page, storyId, url, root);
      const away = page.viewportSize()!;
      const shot = async (): Promise<StateShot> => ({
        snapshot: (await page.evaluate(
          `${CONTEXT_EXPR}(${JSON.stringify(selectors.target)}, ${JSON.stringify(selectors.context)})`,
        )) as ContextSnapshot,
        png: await rootEl.screenshot({ animations: 'disabled', caret: 'hide', scale: 'css' }),
      });
      await page.mouse.move(away.width - 1, away.height - 1);
      const rest = await shot();
      let hover: StateShot | null = null;
      let focus: StateShot | null = null;
      if (rest.snapshot.targetCount === 1 && rest.snapshot.contextCount === 1) {
        const el = page.locator('#storybook-root').locator(selectors.target);
        try {
          await el.hover({ timeout: 5_000 });
          await page.evaluate(stableExpr(root));
          hover = await shot();
        } catch {
          hover = null;
        }
        await page.mouse.move(away.width - 1, away.height - 1);
        // Una pulsación de teclado previa hace que el foco programático active :focus-visible.
        await page.keyboard.press('Tab');
        await el.focus();
        await page.evaluate(stableExpr(root));
        const focused = await page.evaluate(focusedExpr(selectors.target));
        if (focused) focus = await shot();
      }
      return { url, rest, hover, focus };
    } catch (e) {
      if (e instanceof ColorcheckError) throw e;
      throw new ColorcheckError(
        `Fallo al capturar "${storyId}": ${(e as Error).message.split('\n')[0]}`,
      );
    } finally {
      await page.close();
    }
  }

  async capture(storyId: string, url: string, root: string = DEFAULT_ROOT): Promise<Capture> {
    const page = await this.context.newPage();
    page.setDefaultTimeout(this.timeoutMs);
    try {
      const target = await this.open(page, storyId, url, root);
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
