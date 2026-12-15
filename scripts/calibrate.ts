// Calibración de umbrales con los fixtures (fase 4a). Se ejecuta en Docker: pnpm calibrate
// Escribe docs/calibration.md de forma determinista (sin fechas): misma entrada, mismo archivo.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { collectStorybook } from '../src/cli/run.ts';
import { loadConfig } from '../src/config/load.ts';
import type { PairResult } from '../src/results.ts';
import { startStaticServer } from './static-server.ts';

interface Label {
  verdict?: string;
  acceptable?: string[];
  uncertain?: boolean;
  knownLimitation?: boolean;
  why: string;
}
const labels = JSON.parse(readFileSync('fixtures/storybook/expected.json', 'utf8')) as Record<
  string,
  Label
>;
const f1 = (n: number | null) => (n === null ? '—' : n.toFixed(1));

const { url, server } = await startStaticServer(resolve('fixtures/storybook-static'));
const config = await loadConfig('fixtures/storybook/colorcheck.config.json');
// La comparación de contexto (G183) no usa estos umbrales: se excluye de la calibración.
config.context = [];
const base = (await collectStorybook(url, config)).results;
// Perturbaciones: cada una repite la captura completa cambiando una sola cosa.
const PERTURBATIONS = {
  'DPR 2': () => collectStorybook(url, config, () => {}, { deviceScaleFactor: 2 }),
  'viewport 420×300': () =>
    collectStorybook(url, { ...config, viewport: { width: 420, height: 300 } }),
  'fondo gris': () =>
    collectStorybook(url, config, () => {}, { extraCss: 'body{background:#e8e8e8!important}' }),
  'orden inverso': () =>
    collectStorybook(url, {
      ...config,
      components: [...config.components].reverse(),
      pairs: [...config.pairs].reverse(),
    }),
};
const runs: { name: string; results: PairResult[] }[] = [];
for (const [name, fn] of Object.entries(PERTURBATIONS)) {
  runs.push({ name, results: (await fn()).results });
}
server.close();

const colorOnly = (r: PairResult) => r.statistic !== null; // llegó a la comparación de píxeles
const kindOf = (l: Label) =>
  l.uncertain ? 'dudoso' : l.acceptable ? 'no-FALLA' : (l.verdict ?? '?');

// Estadístico S por par, mayor variación y cambios de veredicto entre condiciones.
const rows = base.map((r) => {
  const l = labels[r.name]!;
  let d = 0;
  const flips: string[] = [];
  for (const run of runs) {
    const p = run.results.find((x) => x.id === r.id)!;
    if (r.statistic !== null && p.statistic !== null)
      d = Math.max(d, Math.abs(r.statistic - p.statistic));
    if (p.verdict !== r.verdict) flips.push(`${run.name}: ${p.verdict}`);
  }
  return { r, l, d, flips };
});
const maxDrift = Math.max(...rows.map((x) => x.d));
// Los rellenos planos casi no varían al perturbar: se exige al menos este margen (política).
const MIN_MARGIN = 2;
const margin = Math.max(maxDrift, MIN_MARGIN);
const failS = rows
  .filter((x) => x.l.verdict === 'FALLA' && colorOnly(x.r))
  .map((x) => x.r.statistic!);
const passS = rows
  .filter((x) => x.l.verdict === 'PASA' && colorOnly(x.r))
  .map((x) => x.r.statistic!);
const maxFail = Math.max(...failS);
const minPass = Math.min(...passS);
const { failBelow, passAtLeast } = config.thresholds;

const fp = rows.filter((x) => x.r.verdict === 'FALLA' && x.l.verdict !== 'FALLA' && !x.l.uncertain);
const fn = rows.filter((x) => x.l.verdict === 'FALLA' && x.r.verdict !== 'FALLA');
const mismatch = rows.filter(
  (x) =>
    !x.l.uncertain &&
    (x.l.acceptable ? !x.l.acceptable.includes(x.r.verdict) : x.l.verdict !== x.r.verdict),
);
const driftV = rows.filter((x) => x.flips.length > 0);

// Leave-one-out: se quita cada par y se recalculan los límites; los umbrales deben seguir dentro.
const bounded = rows.filter(
  (x) => colorOnly(x.r) && (x.l.verdict === 'FALLA' || x.l.verdict === 'PASA'),
);
const folds = bounded.map((left) => {
  const rest = bounded.filter((x) => x !== left);
  return {
    low: Math.max(...rest.filter((x) => x.l.verdict === 'FALLA').map((x) => x.r.statistic!)),
    high: Math.min(...rest.filter((x) => x.l.verdict === 'PASA').map((x) => x.r.statistic!)),
  };
});
const looOk = folds.every((f) => failBelow > f.low && passAtLeast <= f.high);

const L: string[] = [];
L.push('# Calibración de umbrales (fixtures)', '');
L.push(
  'Generado por `pnpm calibrate` (Docker, imagen de Playwright fijada). No editar a mano.',
  '',
);
L.push('## Método', '');
L.push(
  '1. Cada par de `fixtures/storybook/` lleva una etiqueta decidida por criterio WCAG, no por la salida de la herramienta (`expected.json`). Los pares sin criterio claro se marcan `dudoso`: se registran pero no cuentan.',
  `2. Estadístico **S** = mínimo, entre protanopía/deuteranopía/tritanopía, del percentil ${config.percentile} de ΔE00 sobre la máscara de píxeles que cambian.`,
  '3. FALLA si S < `failBelow`; PASA si S ≥ `passAtLeast`; entre ambos, NO CONCLUYENTE. Además, NO CONCLUYENTE si ΔE00 en visión normal < `normalFloor`.',
  '4. Condición de umbrales: `failBelow` > máx. S de los FALLA etiquetados, y `passAtLeast` ≤ mín. S de los PASA etiquetados menos un margen. El margen es max(variación máxima de S al perturbar la captura (DPR 2, viewport, fondo de página, orden), 2,0 ΔE00): los rellenos planos casi no varían, así que se impone un mínimo por política.',
  '5. Éxito: **cero falsos positivos** (esperado ≠ FALLA, obtenido FALLA).',
  '',
);
L.push('## Valores vigentes', '');
L.push(
  `- \`failBelow\` = ${failBelow}`,
  `- \`passAtLeast\` = ${passAtLeast}`,
  `- \`normalFloor\` = ${config.thresholds.normalFloor}`,
  `- percentil = ${config.percentile}`,
  '',
);
L.push('## Resultados por par', '');
L.push(
  '| Par | Etiqueta | S | Máx. variación | ΔE00 normal | Veredicto | Motivo |',
  '|---|---|---:|---:|---:|---|---|',
);
for (const x of rows) {
  L.push(
    `| ${x.r.name} | ${kindOf(x.l)} | ${f1(x.r.statistic)} | ${x.d.toFixed(2)} | ${f1(x.r.normal)} | ${x.r.verdict} | ${x.r.reason} |`,
  );
}
L.push('', '## Comprobaciones', '');
L.push(
  `- Falsos positivos: **${fp.length}** ${fp.length ? '← ' + fp.map((x) => x.r.name).join('; ') : ''}`,
);
L.push(`- Falsos negativos (esperado FALLA, obtenido otro): ${fn.length}`);
L.push(
  `- Pares con veredicto distinto al esperado (excluye dudosos): ${mismatch.length}${mismatch.length ? ' ← ' + mismatch.map((x) => x.r.name).join('; ') : ''}`,
);
L.push(
  `- Pares cuyo veredicto cambia con alguna perturbación: ${driftV.length}${driftV.length ? ' ← ' + driftV.map((x) => `${x.r.name} (${x.flips.join(', ')})`).join('; ') : ''}`,
);
L.push(`- Variación máxima de S entre condiciones: ${maxDrift.toFixed(2)}`);
L.push(
  `- Máx. S entre FALLA etiquetados: ${f1(maxFail)} (n=${failS.length}); mín. S entre PASA claros con comparación de píxeles: ${f1(minPass)} (n=${passS.length}).`,
);
const okFail = failBelow > maxFail + margin;
const okPass = passAtLeast <= minPass - margin;
L.push(
  `- \`failBelow\` ${failBelow} > ${f1(maxFail)} + margen ${margin.toFixed(2)}: ${okFail ? 'sí' : '**NO**'}`,
);
L.push(
  `- \`passAtLeast\` ${passAtLeast} ≤ ${f1(minPass)} − margen ${margin.toFixed(2)}: ${okPass ? 'sí' : '**NO**'}`,
);
L.push(
  `- Leave-one-out (${folds.length} particiones): límite inferior máx. ${f1(Math.max(...folds.map((f) => f.low)))}, superior mín. ${f1(Math.min(...folds.map((f) => f.high)))}; umbrales dentro en todas: ${looOk ? 'sí' : '**NO**'}`,
);
L.push('', '## Limitaciones', '');
L.push(
  `- Los FALLA con comparación de píxeles (n=${failS.length}) usan casi todos el mismo rojo/verde (S ≤ ${f1(maxFail)}): el intervalo admisible para \`failBelow\` es amplio (${f1(maxFail)} … ${f1(minPass)}) y 10/20 es una elección prudente dentro de él, **no** un óptimo.`,
  '- Los pares `dudoso` quedan en la franja que cae entre umbrales o cerca de ella; su comportamiento se documenta pero no valida los umbrales.',
  '- Azul vs amarillo: con Machado 2009 a severidad 1.0 la tritanopía no colapsa el par (S ≈ 36); el modelo es conocido por ser menos fiable en tritan.',
  '- No hay pruebas con personas daltónicas; la verdad de referencia es criterio experto.',
  '',
);
writeFileSync('docs/calibration.md', L.join('\n'));
console.log(L.slice(L.indexOf('## Resultados por par'), L.indexOf('## Limitaciones')).join('\n'));
if (fp.length > 0 || mismatch.length > 0 || !okFail || !okPass || !looOk) process.exitCode = 1;
