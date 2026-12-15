import { z } from 'zod';

export const HUMAN_VERDICTS = ['PASA', 'FALLA', 'DUDOSO'] as const;
export const SAMPLES = ['all-fail', 'random-pass', 'random-inconclusive'] as const;

const side = z.object({
  storyId: z.string(),
  args: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
  captureSha256: z.string().regex(/^[0-9a-f]{64}$/),
});

export const labelsSchema = z.object({
  schemaVersion: z.literal(1),
  system: z.string(),
  storybookUrl: z.string(),
  indexSha256: z.string(),
  samplingSeed: z.number().int(),
  pairs: z.array(
    z.object({
      pairId: z.string(),
      a: side,
      b: side,
      sample: z.enum(SAMPLES),
      tool: z.object({
        verdict: z.enum(['PASA', 'FALLA', 'NO_CONCLUYENTE']),
        version: z.string(),
        thresholdsVersion: z.string(),
        metrics: z.record(z.string(), z.number()),
      }),
      review: z
        .object({
          reviewer: z.string(),
          reviewedAt: z.string(),
          humanVerdict: z.enum(HUMAN_VERDICTS),
          nonChromaticCues: z.array(z.string()),
          notes: z.string(),
          /** Respuestas a las dos preguntas de la hoja (de ellas sale `humanVerdict`). */
          answers: z
            .object({
              otherChange: z.enum(['si', 'no', 'dudoso']),
              sameInSimulation: z.enum(['si', 'no', 'dudoso']).nullable(),
            })
            .optional(),
        })
        .nullable(),
    }),
  ),
});

export type Labels = z.infer<typeof labelsSchema>;
export type LabelPair = Labels['pairs'][number];
