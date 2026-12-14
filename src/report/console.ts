import type { PairResult } from '../results.ts';

const ICON = { PASA: '✓', FALLA: '✗', NO_CONCLUYENTE: '?' } as const;

export function summarize(results: readonly PairResult[]): Record<PairResult['verdict'], number> {
  const c = { PASA: 0, FALLA: 0, NO_CONCLUYENTE: 0 };
  for (const r of results) c[r.verdict]++;
  return c;
}

export function formatConsole(results: readonly PairResult[]): string {
  const lines = results.map(
    (r) => `${ICON[r.verdict]} ${r.verdict.padEnd(14)} ${r.name}\n    ${r.message}`,
  );
  const c = summarize(results);
  lines.push(
    '',
    `${results.length} pares: ${c.PASA} pasan, ${c.FALLA} fallan, ${c.NO_CONCLUYENTE} no concluyentes`,
  );
  return lines.join('\n');
}

/** 1 si hay fallos y el modo es `fail`; 0 en cualquier otro caso. */
export function exitCodeFor(results: readonly PairResult[], mode: 'fail' | 'warn'): number {
  return mode === 'fail' && results.some((r) => r.verdict === 'FALLA') ? 1 : 0;
}
