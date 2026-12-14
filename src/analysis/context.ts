import type { ContextCapture, ContextSide, ContextSnapshot, Features } from '../capture/types.ts';
import {
  CVD_TYPES,
  contrastRatio,
  deltaE2000,
  simulate,
  type CvdType,
  type Rgb,
} from '../core/index.ts';
import { SUGGESTION_CONTEXT, type ContextChecks, type PairResult } from '../results.ts';

export const G183_MIN_CONTRAST = 3;

/** De dónde sale el color de cada lado. El MVP usa el color computado; queda previsto `pixel-region`. */
export type ColorSource = { kind: 'computed-color'; side: ContextSide };

/** Color sRGB opaco de una fuente, o null si no se puede determinar con fiabilidad. */
export function resolveColor(source: ColorSource): Rgb | null {
  const { foreground, background, backgroundImage, translucent } = source.side;
  if (backgroundImage || translucent) return null;
  const a = foreground[3];
  return [0, 1, 2].map((k) => foreground[k]! * a + background[k]! * (1 - a)) as unknown as Rgb;
}

const CUE_KEYS = [
  'decoration',
  'border',
  'outline',
  'shadow',
  'fontWeight',
  'fontStyle',
  'fontSize',
  'fontFamily',
  'textTransform',
  'letterSpacing',
  'before',
  'after',
] as const;

/** Rasgos no cromáticos que distinguen al objetivo del contexto en reposo. */
export function restCues(target: Features[], context: Features): string[] {
  const found = new Set<string>();
  for (const [i, f] of target.entries()) {
    if (f['icon']) found.add('icon');
    for (const k of CUE_KEYS) {
      const value = f[k] ?? '';
      // Los descendientes heredan la tipografía: basta con que difiera del contexto.
      if (value !== (context[k] ?? '') && (i === 0 || value !== '')) found.add(k);
    }
  }
  return [...found];
}

/** Rasgos no cromáticos que cambian entre reposo y un estado (:hover / :focus). */
export function stateCues(rest: ContextSnapshot, state: ContextSnapshot): string[] {
  const list = (s: ContextSnapshot) => [...(s.targetFeatures ?? []), s.wrapperFeatures ?? {}];
  const a = list(rest);
  const b = list(state);
  if (a.length !== b.length) return ['structure'];
  const found = new Set<string>();
  a.forEach((f, i) => {
    for (const k of Object.keys(f)) if (f[k] !== b[i]![k]) found.add(k);
  });
  return [...found];
}

export interface ContextOptions {
  simulations: CvdType[];
}

const FAILED_LABEL: Record<string, string> = {
  contrast: `contraste con el texto circundante < ${G183_MIN_CONTRAST}:1`,
  hover: 'sin señal no cromática en :hover',
  focus: 'sin señal no cromática en :focus',
};

export function analyzeContext(
  id: string,
  name: string,
  capture: ContextCapture,
  selectors: { target: string; context: string },
  o: ContextOptions,
): PairResult {
  const base = {
    id,
    kind: 'context' as const,
    name,
    affected: [] as CvdType[],
    borderline: [] as CvdType[],
    statistic: null,
    normal: null,
    simulations: {},
    nonChromatic: [],
    inputs: {
      a: `${capture.url} · ${selectors.target}`,
      b: `${capture.url} · ${selectors.context}`,
    },
  };
  const inconclusive = (reason: string, message: string): PairResult => ({
    ...base,
    verdict: 'NO_CONCLUYENTE',
    reason,
    message,
  });

  const rest = capture.rest.snapshot;
  if (rest.targetCount !== 1) {
    return inconclusive(
      rest.targetCount === 0 ? 'target-not-found' : 'target-ambiguous',
      `El selector objetivo "${selectors.target}" coincide con ${rest.targetCount} elementos (debe ser 1).`,
    );
  }
  if (rest.contextCount !== 1) {
    return inconclusive(
      rest.contextCount === 0 ? 'context-not-found' : 'context-ambiguous',
      `El selector de contexto "${selectors.context}" coincide con ${rest.contextCount} elementos (debe ser 1).`,
    );
  }

  const cues = restCues(rest.targetFeatures!, rest.contextFeatures!);
  if (cues.length > 0) {
    return {
      ...base,
      verdict: 'PASA',
      reason: 'secondary-signal-at-rest',
      message: `Se distingue del contexto sin depender del color (${cues.join(', ')}).`,
      checks: { contrast: null, restCues: cues, hoverCues: null, focusCues: null, failed: [] },
    };
  }

  const fg = resolveColor({ kind: 'computed-color', side: rest.target! });
  const ctx = resolveColor({ kind: 'computed-color', side: rest.context! });
  if (!fg || !ctx) {
    return inconclusive(
      'unknown-background',
      'No se puede determinar el color: hay imagen de fondo u opacidad.',
    );
  }
  if (
    rest.target!.background.some((v, k) => Math.abs(v - rest.context!.background[k]!) > 1 / 255)
  ) {
    return inconclusive(
      'different-background',
      'El objetivo tiene un fondo distinto al del contexto: la comparación de texto no es concluyente.',
    );
  }

  const contrast = contrastRatio(fg, ctx);
  const hoverCues = capture.hover ? stateCues(rest, capture.hover.snapshot) : null;
  const focusCues = capture.focus ? stateCues(rest, capture.focus.snapshot) : null;
  const failed: ContextChecks['failed'] = [];
  if (contrast < G183_MIN_CONTRAST) failed.push('contrast');
  if (hoverCues?.length === 0) failed.push('hover');
  if (focusCues?.length === 0) failed.push('focus');

  const warnings: string[] = [];
  const simulations: PairResult['simulations'] = {};
  for (const s of CVD_TYPES.filter((t) => o.simulations.includes(t))) {
    simulations[s] = { value: deltaE2000(fg, ctx, s) };
    const simulated = contrastRatio(simulate(fg, s), simulate(ctx, s));
    if (contrast >= G183_MIN_CONTRAST && simulated < G183_MIN_CONTRAST) {
      warnings.push(
        `En ${s} el contraste baja a ${simulated.toFixed(2)}:1 (< ${G183_MIN_CONTRAST}:1).`,
      );
    }
  }
  const details = {
    normal: deltaE2000(fg, ctx),
    simulations,
    warnings: warnings.length ? warnings : undefined,
    checks: { contrast, restCues: [], hoverCues, focusCues, failed },
  };

  if (failed.length > 0) {
    return {
      ...base,
      ...details,
      verdict: 'FALLA',
      reason: `g183-${failed.join('-')}`,
      message: `Sin señal no cromática en reposo y ${failed.map((f) => FAILED_LABEL[f]).join('; ')} (contraste ${contrast.toFixed(2)}:1).`,
      suggestion: SUGGESTION_CONTEXT,
    };
  }
  if (hoverCues === null || focusCues === null) {
    const missing = [hoverCues === null ? ':hover' : '', focusCues === null ? ':focus' : ''].filter(
      Boolean,
    );
    return {
      ...base,
      ...details,
      verdict: 'NO_CONCLUYENTE',
      reason: 'state-not-exercisable',
      message: `No se pudo ejercitar ${missing.join(' ni ')} sobre el objetivo: no se puede comprobar G183.`,
    };
  }
  return {
    ...base,
    ...details,
    verdict: 'PASA',
    reason: 'g183-satisfied',
    message: `Cumple G183: contraste ${contrast.toFixed(2)}:1 y señal no cromática en :hover (${hoverCues.join(', ')}) y :focus (${focusCues.join(', ')}).`,
  };
}
