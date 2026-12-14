import { z } from 'zod';
import { CVD_TYPES, DEFAULT_THRESHOLDS } from '../core/index.ts';

const storyRef = z.union([
  z.string().min(1),
  z.object({
    story: z.string().min(1),
    args: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
  }),
]);

const component = z.object({
  name: z.string().optional(),
  /** Id de una historia del componente (p. ej. `forms-input--default`). */
  story: z.string().min(1),
  /** Nombre del arg a variar. */
  prop: z.string().min(1),
  /** Valores a comparar entre sí (todas las parejas). */
  values: z.array(z.union([z.string(), z.number(), z.boolean()])).min(2),
  /** Args fijos adicionales. */
  args: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
  /** Selector del elemento a capturar (por defecto, el primer hijo de la raíz de Storybook). */
  root: z.string().optional(),
});

const storyPair = z.object({
  name: z.string().optional(),
  a: storyRef,
  b: storyRef,
  root: z.string().optional(),
});

const contextCheck = z.object({
  name: z.string().optional(),
  story: z.string().min(1),
  args: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
  /** Selector (dentro de la raíz de Storybook) del elemento a distinguir. */
  target: z.string().min(1),
  /** Selector del texto circundante, o `parent`. */
  context: z.string().min(1).default('parent'),
  root: z.string().optional(),
});

const tokenPair = z.object({
  name: z.string().optional(),
  a: z.string().min(1),
  b: z.string().min(1),
});

export const configSchema = z
  .object({
    thresholds: z
      .object({
        failBelow: z.number().min(0).default(DEFAULT_THRESHOLDS.failBelow),
        passAtLeast: z.number().min(0).default(DEFAULT_THRESHOLDS.passAtLeast),
        /** ΔE00 (visión normal) bajo el cual un par de estados es NO CONCLUYENTE. */
        normalFloor: z.number().min(0).default(5),
      })
      .default({ ...DEFAULT_THRESHOLDS, normalFloor: 5 }),
    /** Percentil robusto del ΔE00 sobre la máscara. */
    percentile: z.number().min(50).max(100).default(90),
    simulations: z
      .array(z.enum(CVD_TYPES as [string, ...string[]]))
      .min(1)
      .default([...CVD_TYPES]),
    mode: z.enum(['fail', 'warn']).default('fail'),
    viewport: z
      .object({ width: z.number().int().positive(), height: z.number().int().positive() })
      .default({ width: 800, height: 600 }),
    components: z.array(component).default([]),
    pairs: z.array(storyPair).default([]),
    /** Comparaciones elemento vs contexto dentro de un mismo render (G183). */
    context: z.array(contextCheck).default([]),
    tokens: z.object({ pairs: z.array(tokenPair).default([]) }).default({ pairs: [] }),
  })
  .refine((c) => c.thresholds.failBelow <= c.thresholds.passAtLeast, {
    message: 'thresholds.failBelow debe ser <= thresholds.passAtLeast',
    path: ['thresholds'],
  });

export type Config = z.infer<typeof configSchema>;
export type ConfigInput = z.input<typeof configSchema>;
export type StoryRef = z.infer<typeof storyRef>;
