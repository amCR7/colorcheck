import type { ArgValue } from '../capture/storybook.ts';
import type { Verdict } from '../core/index.ts';

export interface RunSide {
  storyId: string;
  args: Record<string, ArgValue>;
  captureSha256: string;
  /** Ruta de la imagen relativa a la carpeta de la ejecución. */
  image: string;
}

export interface RunPair {
  pairId: string;
  name: string;
  verdict: Verdict;
  reason: string;
  metrics: Record<string, number>;
  /** Ausente si la captura falló. */
  a?: RunSide;
  b?: RunSide;
}

export interface CorpusRun {
  system: string;
  storybookUrl: string;
  indexSha256: string;
  date: string;
  toolVersion: string;
  thresholdsVersion: string;
  pairs: RunPair[];
}
