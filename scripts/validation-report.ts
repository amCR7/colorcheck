// Resume las respuestas de personas daltónicas: pnpm validation:report
// Lee corpus/validation/responses/*.jsonl (no versionadas) y escribe corpus/validation/summary.md
// (solo agregados, sin códigos de participante ni datos de pantalla).
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { validationRuns } from './validation-runs.ts';
import { analyze } from '../src/validation/analyze.ts';
import { parseResponses } from '../src/validation/schema.ts';
import { truthsFromRuns } from '../src/validation/truths.ts';

const dir = 'corpus/validation/responses';
const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.jsonl')) : [];
if (files.length === 0) {
  console.log(`Sin respuestas en ${dir}/ (un .jsonl por participante).`);
  process.exit(0);
}
const runs = validationRuns().map((x) => x.run);
const responses = files.flatMap((f) => parseResponses(readFileSync(`${dir}/${f}`, 'utf8'), f));
const a = analyze(responses, truthsFromRuns(runs));

const pct = (x: number) => `${(x * 100).toFixed(0)} %`;
const ci = (c: [number, number]) => `[${pct(c[0])}, ${pct(c[1])}]`;
const reliable = a.participants.filter((p) => p.reliable);
const byType = new Map<string, number>();
for (const p of reliable) byType.set(p.cvdType, (byType.get(p.cvdType) ?? 0) + 1);

const L: string[] = [
  '# Validación con personas daltónicas',
  '',
  `Participantes: ${a.participants.length} (${a.excluded.length} excluidos por fallar pruebas de control). ` +
    `Tipos incluidos: ${[...byType].map(([t, n]) => `${t} ×${n}`).join(', ') || '—'}.`,
  '',
  '> Muestra pequeña y autodeclarada en su mayoría: indicativa, no concluyente.',
  '',
  '## Acuerdo con la herramienta',
  '',
  `- **FALLA** (personas del tipo afectado que dicen «no los distingo»): ${a.failAgreement.agree}/${a.failAgreement.total}` +
    (a.failAgreement.total
      ? ` = ${pct(a.failAgreement.agree / a.failAgreement.total)} ${ci(a.failAgreement.ci)}`
      : ''),
  `- **PASA por color** (respuestas «no los distingo» de cualquier participante, posibles omisiones): ${a.passDisagreement.disagree}/${a.passDisagreement.total}` +
    (a.passDisagreement.total
      ? ` = ${pct(a.passDisagreement.disagree / a.passDisagreement.total)} ${ci(a.passDisagreement.ci)}`
      : ''),
  '',
  '## Posibles falsos positivos',
  '',
  '(FALLA de la herramienta que un dicrómata del tipo afectado distingue con confianza ≥ 4.)',
  '',
];
const fp = a.pairs.filter((p) => p.contradictions.length > 0);
L.push(
  ...(fp.length
    ? fp.map(
        (p) => `- ${p.truth.system} · ${p.truth.name}: ${p.contradictions.length} respuesta(s)`,
      )
    : ['Ninguno.']),
);
L.push('', '## Posibles omisiones', '', '(PASA por color que alguien no distingue.)', '');
const miss = a.pairs.filter((p) => p.misses.length > 0);
L.push(
  ...(miss.length
    ? miss.map((p) => `- ${p.truth.system} · ${p.truth.name}: ${p.misses.length} respuesta(s)`)
    : ['Ninguna.']),
);
L.push(
  '',
  '## Por par',
  '',
  '| Sistema | Par | Herramienta | Afectados | Respuestas (distingo / no / no seguro) |',
  '|---|---|---|---|---|',
);
for (const p of a.pairs) {
  const tallies = [...Object.values(p.byType), p.anomalous];
  const d = tallies.reduce((s, t) => s + t.distinguishable, 0);
  const n = tallies.reduce((s, t) => s + t.notDistinguishable, 0);
  const u = tallies.reduce((s, t) => s + t.unsure, 0);
  L.push(
    `| ${p.truth.system} | ${p.truth.name} | ${p.truth.verdict} (${p.truth.reason}) | ${p.affected.join(', ') || '—'} | ${d} / ${n} / ${u} |`,
  );
}
// Con pocos participantes, los agregados (tipo de daltonismo, respuestas por par) los identifican:
// el resumen versionable solo se escribe a partir de MIN_PUBLISH participantes fiables.
const MIN_PUBLISH = 5;
const target =
  reliable.length >= MIN_PUBLISH ? 'corpus/validation/summary.md' : `${dir}/summary.local.md`;
writeFileSync(target, L.join('\n') + '\n');
console.log(
  `\nEscrito en ${target}` +
    (reliable.length < MIN_PUBLISH
      ? ` (local, no versionable: hacen falta ${MIN_PUBLISH} participantes fiables para publicar un resumen)`
      : ''),
);
console.log(L.slice(0, 10).join('\n'));
