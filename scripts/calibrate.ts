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
const dpr2 = (await collectStorybook(url, config, () => {}, { deviceScaleFactor: 2 })).results;
server.close();

const colorOnly = (r: PairResult) => r.statistic !== null; // llegó a la comparación de píxeles
const kindOf = (l: Label) =>
  l.uncertain ? 'dudoso' : l.acceptable ? 'no-FALLA' : (l.verdict ?? '?');

// Estadístico S por par en las dos condiciones y variación máxima.
const rows = base.map((r) => {
  const p = dpr2.find((x) => x.id === r.id)!;
  const l = labels[r.name]!;
  return {
    r,
    p,
    l,
    d: r.statistic !== null && p.statistic !== null ? Math.abs(r.statistic - p.statistic) : 0,
  };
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
const driftV = rows.filter((x) => x.p.verdict !== x.r.verdict);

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
  '4. Condición de umbrales: `failBelow` > máx. S de los FALLA etiquetados, y `passAtLeast` ≤ mín. S de los PASA etiquetados menos un margen. El margen es max(variación máxima de S al perturbar la captura DPR 1 → 2, 2,0 ΔE00): los rellenos planos casi no varían, así que se impone un mínimo por política.',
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
  '| Par | Etiqueta | S (DPR 1) | S (DPR 2) | ΔE00 normal | Veredicto | Motivo |',
  '|---|---|---:|---:|---:|---|---|',
);
for (const x of rows) {
  L.push(
    `| ${x.r.name} | ${kindOf(x.l)} | ${f1(x.r.statistic)} | ${f1(x.p.statistic)} | ${f1(x.r.normal)} | ${x.r.verdict} | ${x.r.reason} |`,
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
  `- Pares cuyo veredicto cambia entre DPR 1 y DPR 2: ${driftV.length}${driftV.length ? ' ← ' + driftV.map((x) => x.r.name).join('; ') : ''}`,
);
L.push(`- Variación máxima de S entre DPR 1 y DPR 2: ${maxDrift.toFixed(2)}`);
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
L.push('', '## Limitaciones', '');
L.push(
  `- Solo ${failS.length} pares FALLA etiquetados con comparación de píxeles (los dos dan el mismo S, 5,2, por usar el mismo rojo/verde): el intervalo admisible para \`failBelow\` es amplio (${f1(maxFail)} … ${f1(minPass)}) y los valores 10/20 son una elección prudente dentro de él, **no** un óptimo. Los pares \`no-FALLA\` (rojo/naranja) solo cuentan para falsos positivos, no para fijar \`passAtLeast\`. Se revisarán con el corpus público (fase 4c; Fluent UI como conjunto ciego).`,
  '- Los pares `dudoso` quedan en la franja que cae entre umbrales o cerca de ella; su comportamiento se documenta pero no valida los umbrales.',
  '- Azul vs amarillo: con Machado 2009 a severidad 1.0 la tritanopía no colapsa el par (S ≈ 36); el modelo es conocido por ser menos fiable en tritan.',
  '- Un cambio solo en aria (`AriaOnly`) cuenta como señal secundaria (CLAUDE.md), aunque no sea visual: caso no detectado conocido.',
  '- No hay pruebas con personas daltónicas; la verdad de referencia es criterio experto.',
  '',
);
writeFileSync('docs/calibration.md', L.join('\n'));
console.log(L.slice(L.indexOf('## Resultados por par'), L.indexOf('## Limitaciones')).join('\n'));
if (fp.length > 0 || mismatch.length > 0 || !okFail || !okPass) process.exitCode = 1;
