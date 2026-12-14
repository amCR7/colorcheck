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
  kind: 'state-pair' | 'tokens' | 'context';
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
  /** Solo comparación de contexto (G183). */
  checks?: ContextChecks;
  /** Avisos que no cambian el veredicto. */
  warnings?: string[];
  /** Colores de entrada en hex (solo tokens). */
  colors?: { a: string; b: string };
}

export interface ContextChecks {
  contrast: number | null;
  restCues: string[];
  /** null = no comprobado o no se pudo ejercitar el estado. */
  hoverCues: string[] | null;
  focusCues: string[] | null;
  failed: ('contrast' | 'hover' | 'focus')[];
}

export const SUGGESTION_CONTEXT =
  'Subraya el elemento (o márcalo con negrita o icono) en reposo. Si no, asegura un contraste ≥ 3:1 ' +
  'con el texto circundante y añade subrayado o anillo visible en :hover y :focus.';

export const SUGGESTION =
  'Añade una señal que no dependa del color: un icono (✕/✓), texto (“Error”), un cambio de borde o ' +
  'subrayado, o un patrón.';
