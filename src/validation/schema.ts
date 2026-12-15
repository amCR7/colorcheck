import { z } from 'zod';

export const CVD_GROUPS = [
  'protan',
  'deutan',
  'tritan',
  'anomalous-protan',
  'anomalous-deutan',
  'anomalous-tritan',
  'unknown',
] as const;
export type CvdGroup = (typeof CVD_GROUPS)[number];

/** Una respuesta de un participante (una línea por respuesta en `*.jsonl`). */
export const responseSchema = z.strictObject({
  schemaVersion: z.literal(1),
  pairId: z.string(),
  participantId: z.string().regex(/^p-[0-9]{3,}$/, 'Anónimo: p-001, p-002…'),
  cvdType: z.enum(CVD_GROUPS),
  cvdAssessment: z.strictObject({
    method: z.enum(['self-report', 'anomaloscope', 'farnsworth', 'ishihara']),
    result: z.string(),
  }),
  task: z.literal('forced-choice-distinguish'),
  response: z.enum(['distinguishable', 'not-distinguishable', 'unsure']),
  confidence: z.number().int().min(1).max(5),
  responseTimeMs: z.number().int().nonnegative(),
  /** `true` si B se mostró a la izquierda. */
  swapped: z.boolean().optional(),
  display: z.strictObject({
    device: z.string().optional(),
    colorProfile: z.string().optional(),
    brightness: z.string().optional(),
  }),
  sessionDate: z.iso.date(),
  consentRef: z.string(),
});
export type Response = z.infer<typeof responseSchema>;

export function validationJsonSchema(): string {
  return JSON.stringify(z.toJSONSchema(responseSchema), null, 2) + '\n';
}

/** Parsea un `.jsonl` (una respuesta por línea). */
export function parseResponses(text: string, source: string): Response[] {
  return text
    .split('\n')
    .filter((l) => l.trim() !== '')
    .map((line, i) => {
      const r = responseSchema.safeParse(JSON.parse(line));
      if (!r.success) {
        throw new Error(
          `${source}, línea ${i + 1}: ${r.error.issues.map((x) => x.message).join('; ')}`,
        );
      }
      return r.data;
    });
}
