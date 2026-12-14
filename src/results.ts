import type { CvdType, Verdict } from './core/index.ts';

export interface SimMetric {
  /** Estadístico (percentil robusto de ΔE00) bajo la simulación. */
  value: number;
}

export interface NonChromaticDiff {
  kind: 'text' | 'structure' | 'attribute' | 'style' | 'geometry' | 'pseudo' | 'svg';
  /** Ruta legible del nodo, p. ej. `div > input`. */
  where: string;
  detail: string;
}

export interface PairResult {
  id: string;
  kind: 'state-pair' | 'tokens';
  name: string;
  verdict: Verdict;
  /** Código estable del motivo. */
  reason: string;
  /** Texto legible para el informe. */
  message: string;
  affected: CvdType[];
  borderline: CvdType[];
  statistic: number | null;
  normal: number | null;
  simulations: Partial<Record<CvdType, SimMetric>>;
  nonChromatic: NonChromaticDiff[];
  mask?: { count: number; areaFraction: number };
  suggestion?: string;
  inputs: { a: string; b: string };
  /** Colores de entrada en hex (solo tokens). */
  colors?: { a: string; b: string };
}

export const SUGGESTION =
  'Añade una señal que no dependa del color: un icono (✕/✓), texto (“Error”), un cambio de borde o ' +
  'subrayado, o un patrón.';
