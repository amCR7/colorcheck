import { z } from 'zod';
import { CVD_TYPES } from '../core/index.ts';

const cvd = z.enum(CVD_TYPES as [string, ...string[]]);
const verdict = z.enum(['PASA', 'FALLA', 'NO_CONCLUYENTE']);
const count = z.number().int().nonnegative();
const cues = z.array(z.string()).nullable();

const result = z.strictObject({
  id: z.string(),
  kind: z.enum(['state-pair', 'tokens', 'context']),
  name: z.string(),
  verdict,
  reason: z.string(),
  message: z.string(),
  affected: z.array(cvd),
  borderline: z.array(cvd),
  statistic: z.number().nullable(),
  normal: z.number().nullable(),
  simulations: z.partialRecord(cvd, z.strictObject({ value: z.number() })),
  nonChromatic: z.array(
    z.strictObject({
      kind: z.enum(['text', 'structure', 'attribute', 'style', 'geometry', 'pseudo', 'svg']),
      where: z.string(),
      detail: z.string(),
    }),
  ),
  mask: z.strictObject({ count, areaFraction: z.number() }).optional(),
  suggestion: z.string().optional(),
  inputs: z.strictObject({ a: z.string(), b: z.string() }),
  colors: z.strictObject({ a: z.string(), b: z.string() }).optional(),
  checks: z
    .strictObject({
      contrast: z.number().nullable(),
      restCues: z.array(z.string()),
      hoverCues: cues,
      focusCues: cues,
      failed: z.array(z.enum(['contrast', 'hover', 'focus'])),
    })
    .optional(),
  warnings: z.array(z.string()).optional(),
});

/** Formato de `report.json`, versión 1. Se publica en `docs/report.schema.json`. */
export const reportSchema = z.strictObject({
  schemaVersion: z.literal(1),
  tool: z.strictObject({ name: z.string(), version: z.string() }),
  source: z.strictObject({ kind: z.enum(['storybook', 'tokens']), location: z.string() }),
  config: z.strictObject({
    mode: z.enum(['fail', 'warn']),
    thresholds: z.strictObject({
      failBelow: z.number(),
      passAtLeast: z.number(),
      normalFloor: z.number(),
    }),
    percentile: z.number(),
    simulations: z.array(cvd),
    viewport: z.strictObject({ width: count, height: count }),
  }),
  summary: z.strictObject({
    total: count,
    PASA: count,
    FALLA: count,
    NO_CONCLUYENTE: count,
  }),
  results: z.array(result),
});

export function reportJsonSchema(): string {
  return JSON.stringify(z.toJSONSchema(reportSchema), null, 2) + '\n';
}
