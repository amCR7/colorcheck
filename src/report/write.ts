import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cropImage, maskBox, maskOverlay, simulateImage } from '../analysis/simulate-image.ts';
import { encodePng } from '../analysis/png.ts';
import type { Config } from '../config/schema.ts';
import {
  CVD_TYPES,
  parseHex,
  rgbToHex,
  simulate,
  type CvdType,
  type Mask,
  type RgbaImage,
} from '../core/index.ts';
import type { PairResult } from '../results.ts';
import { REPORT_SCHEMA_VERSION, TOOL_NAME, TOOL_VERSION } from '../version.ts';
import { summarize } from './console.ts';

export type Artifacts =
  | { kind: 'states'; a: RgbaImage; b: RgbaImage; mask: Mask }
  | { kind: 'context'; rest: RgbaImage; hover: RgbaImage | null; focus: RgbaImage | null };

export interface ReportContext {
  results: PairResult[];
  artifacts: Map<string, Artifacts>;
  config: Config;
  mode: 'fail' | 'warn';
  source: { kind: 'storybook' | 'tokens'; location: string };
}

const SIM_LABEL: Record<CvdType, string> = {
  protanopia: 'Protanopía',
  deuteranopia: 'Deuteranopía',
  tritanopia: 'Tritanopía',
};

export function buildReportJson(ctx: ReportContext): object {
  return {
    schemaVersion: REPORT_SCHEMA_VERSION,
    tool: { name: TOOL_NAME, version: TOOL_VERSION },
    source: ctx.source,
    config: {
      mode: ctx.mode,
      thresholds: ctx.config.thresholds,
      percentile: ctx.config.percentile,
      simulations: ctx.config.simulations,
      viewport: ctx.config.viewport,
    },
    summary: { total: ctx.results.length, ...summarize(ctx.results) },
    results: ctx.results,
  };
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const png64 = (img: RgbaImage) => `data:image/png;base64,${encodePng(img).toString('base64')}`;

const BADGE = {
  PASA: { icon: '✓', cls: 'pass', text: 'PASA' },
  FALLA: { icon: '✗', cls: 'fail', text: 'FALLA' },
  NO_CONCLUYENTE: { icon: '?', cls: 'inc', text: 'NO CONCLUYENTE' },
} as const;

function figure(src: string, caption: string, w: number): string {
  return `<figure><img src="${src}" alt="${esc(caption)}" style="max-width:${Math.max(w, 1) * 3}px"><figcaption>${esc(caption)}</figcaption></figure>`;
}

function swatch(hex: string, caption: string): string {
  return `<figure><div class="sw" style="background:${hex}" role="img" aria-label="${esc(caption)} ${hex}"></div><figcaption>${esc(caption)} <code>${hex}</code></figcaption></figure>`;
}

function visuals(r: PairResult, art: Artifacts | undefined, sims: CvdType[]): string {
  if (r.colors) {
    const a = parseHex(r.colors.a)!;
    const b = parseHex(r.colors.b)!;
    const rows = [`<div class="row">${swatch(r.colors.a, 'A')}${swatch(r.colors.b, 'B')}</div>`];
    for (const s of sims) {
      rows.push(
        `<div class="row">${swatch(rgbToHex(simulate(a, s)), `A · ${SIM_LABEL[s]}`)}${swatch(rgbToHex(simulate(b, s)), `B · ${SIM_LABEL[s]}`)}</div>`,
      );
    }
    return rows.join('');
  }
  if (!art) return '';
  if (art.kind === 'context') {
    const w = art.rest.width;
    const states = [
      figure(png64(art.rest), 'Reposo', w),
      art.hover ? figure(png64(art.hover), ':hover', w) : '',
      art.focus ? figure(png64(art.focus), ':focus', w) : '',
    ].join('');
    const simulated = sims
      .map((s) => figure(png64(simulateImage(art.rest, s)), `Reposo · ${SIM_LABEL[s]}`, w))
      .join('');
    return `<div class="row">${states}</div><div class="row">${simulated}</div>`;
  }
  // Se recorta a la zona que cambia (con margen) para que el detalle sea legible.
  const box = maskBox(art.mask);
  const crop = (img: RgbaImage) => cropImage(img, box);
  const w = box.w;
  const cropped = box.w < art.a.width || box.h < art.a.height;
  const rows = [
    `<div class="row">${figure(png64(crop(art.a)), 'A original', w)}${figure(png64(crop(art.b)), 'B original', w)}${figure(png64(crop(maskOverlay(art.b, art.mask))), 'Píxeles que cambian (magenta)', w)}</div>`,
  ];
  for (const s of sims) {
    rows.push(
      `<div class="row">${figure(png64(crop(simulateImage(art.a, s))), `A · ${SIM_LABEL[s]}`, w)}${figure(png64(crop(simulateImage(art.b, s))), `B · ${SIM_LABEL[s]}`, w)}</div>`,
    );
  }
  if (cropped) {
    rows.push(
      `<p class="small">Imágenes recortadas a la zona que cambia (captura completa ${art.a.width}×${art.a.height} px).</p>`,
    );
  }
  return rows.join('');
}

function checksTable(r: PairResult): string {
  const c = r.checks;
  if (!c || c.contrast === null) return '';
  const row = (
    label: string,
    key: 'contrast' | 'hover' | 'focus',
    detail: string,
    done: boolean,
  ) => {
    const bad = c.failed.includes(key);
    const mark = bad ? '✗ no cumple' : done ? '✓ cumple' : '? no comprobado';
    return `<tr${bad ? ' class="bad"' : ''}><th>${label}</th><td>${mark}</td><td>${esc(detail)}</td></tr>`;
  };
  return `<table class="metrics">${[
    row('Contraste ≥ 3:1', 'contrast', `${c.contrast.toFixed(2)}:1`, true),
    row('Señal en :hover', 'hover', c.hoverCues?.join(', ') || '—', c.hoverCues !== null),
    row('Señal en :focus', 'focus', c.focusCues?.join(', ') || '—', c.focusCues !== null),
  ].join('')}</table>`;
}

function card(r: PairResult, ctx: ReportContext): string {
  const bd = BADGE[r.verdict];
  const sims = ctx.config.simulations as CvdType[];
  const metrics = [
    r.normal !== null ? `<tr><th>Visión normal</th><td>${r.normal.toFixed(1)}</td></tr>` : '',
    ...CVD_TYPES.filter((t) => r.simulations[t]).map(
      (t) =>
        `<tr${r.affected.includes(t) ? ' class="bad"' : ''}><th>${SIM_LABEL[t]}</th><td>${r.simulations[t]!.value.toFixed(1)}${r.affected.includes(t) ? ' ✗ afectado' : r.borderline.includes(t) ? ' ? dudoso' : ''}</td></tr>`,
    ),
  ].join('');
  const diffs = r.nonChromatic.length
    ? `<h4>Señales no cromáticas (${r.nonChromatic.length})</h4><ul>${r.nonChromatic
        .slice(0, 12)
        .map(
          (d) =>
            `<li><b>${esc(d.kind)}</b> · <code>${esc(d.where)}</code>: ${esc(d.detail.length > 160 ? d.detail.slice(0, 157) + '…' : d.detail)}</li>`,
        )
        .join(
          '',
        )}${r.nonChromatic.length > 12 ? `<li>… y ${r.nonChromatic.length - 12} más</li>` : ''}</ul>${r.nonChromatic.every((d) => d.kind === 'attribute' && d.detail.startsWith('atributo aria-')) ? '<p class="note">Solo hay diferencias aria: ayudan a lectores de pantalla, pero no son una señal visual.</p>' : ''}`
    : '';
  return `<section class="card ${bd.cls}" id="${esc(r.id)}" data-verdict="${r.verdict}">
<h3><span class="badge ${bd.cls}">${bd.icon} ${bd.text}</span> ${esc(r.name)}</h3>
<p>${esc(r.message)}</p>
${checksTable(r)}
${r.warnings?.length ? `<ul class="note">${r.warnings.map((x) => `<li>Aviso: ${esc(x)}</li>`).join('')}</ul>` : ''}
${r.suggestion ? `<p class="sugg"><b>Sugerencia:</b> ${esc(r.suggestion)}</p>` : ''}
${metrics ? `<p class="small">${r.kind === 'context' ? 'ΔE00 entre el texto del objetivo y el del contexto (informativo)' : `ΔE00 (percentil ${ctx.config.percentile}) · umbral FALLA &lt; ${ctx.config.thresholds.failBelow}, PASA ≥ ${ctx.config.thresholds.passAtLeast}`}</p><table class="metrics">${metrics}</table>` : ''}
${r.mask ? `<p class="small">Máscara: ${r.mask.count} px (${(r.mask.areaFraction * 100).toFixed(1)} % del área).</p>` : ''}
${diffs}
${visuals(r, ctx.artifacts.get(r.id), sims)}
<p class="small">Entrada A: <code>${esc(r.inputs.a)}</code><br>Entrada B: <code>${esc(r.inputs.b)}</code></p>
</section>`;
}

const CSS = `
:root{--fg:#1b1f23;--bg:#fff;--mut:#586069;--line:#d0d7de}
*{box-sizing:border-box}body{font:15px/1.5 system-ui,sans-serif;color:var(--fg);background:var(--bg);margin:0;padding:24px;max-width:1100px;margin-inline:auto}
h1{margin:0 0 4px}h3{margin:0 0 8px}h4{margin:12px 0 4px}code{font-size:12px;word-break:break-all}
.sum{display:flex;gap:12px;flex-wrap:wrap;margin:16px 0}.sum div{border:2px solid var(--line);border-radius:8px;padding:8px 14px}
.card{border:1px solid var(--line);border-left-width:8px;border-radius:8px;padding:14px 16px;margin:16px 0}
.card.fail{border-left-color:#b71c1c}.card.pass{border-left-color:#1b5e20}.card.inc{border-left-color:#8a6d00;border-left-style:dashed}
.badge{display:inline-block;border-radius:4px;padding:1px 8px;font-size:13px;font-weight:700;border:2px solid currentColor}
.badge.fail{color:#b71c1c}.badge.pass{color:#1b5e20}.badge.inc{color:#6b5300;border-style:dashed}
.row{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin:8px 0}figure{margin:0}figcaption{font-size:12px;color:var(--mut)}
img{width:100%;height:auto;border:1px solid var(--line);display:block}.sw{width:100%;max-width:240px;height:56px;border:1px solid var(--line);border-radius:4px}
table.metrics{border-collapse:collapse;margin:8px 0}
.metrics th,.metrics td{border-bottom:1px solid var(--line);padding:2px 12px 2px 0;text-align:left}.metrics tr.bad{font-weight:700}
.sugg{background:#f6f8fa;border-radius:6px;padding:6px 10px}.small,.note{font-size:12px;color:var(--mut)}
`;

export function renderHtml(ctx: ReportContext): string {
  const c = summarize(ctx.results);
  const ordered = [...ctx.results].sort(
    (x, y) =>
      ['FALLA', 'NO_CONCLUYENTE', 'PASA'].indexOf(x.verdict) -
      ['FALLA', 'NO_CONCLUYENTE', 'PASA'].indexOf(y.verdict),
  );
  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>colorcheck — informe</title><style>${CSS}</style></head><body>
<h1>colorcheck</h1>
<p class="small">${esc(TOOL_NAME)} ${esc(TOOL_VERSION)} · ${esc(ctx.source.kind)}: <code>${esc(ctx.source.location)}</code> · modo ${ctx.mode} · esquema ${REPORT_SCHEMA_VERSION}</p>
<div class="sum"><div>✗ <b>${c.FALLA}</b> fallan</div><div>? <b>${c.NO_CONCLUYENTE}</b> no concluyentes</div><div>✓ <b>${c.PASA}</b> pasan</div><div><b>${ctx.results.length}</b> pares</div></div>
${ordered.map((r) => card(r, ctx)).join('\n')}
</body></html>
`;
}

export function renderSummaryMd(ctx: ReportContext): string {
  const c = summarize(ctx.results);
  const lines = [
    `## colorcheck: ${c.FALLA ? '✗ hay fallos' : '✓ sin fallos'}`,
    '',
    `| ✗ Fallan | ? No concluyentes | ✓ Pasan | Total |`,
    `|---:|---:|---:|---:|`,
    `| ${c.FALLA} | ${c.NO_CONCLUYENTE} | ${c.PASA} | ${ctx.results.length} |`,
  ];
  const fails = ctx.results.filter((r) => r.verdict === 'FALLA');
  if (fails.length) {
    lines.push('', '### Fallos', '');
    for (const r of fails) {
      lines.push(`- **${r.name}**: ${r.message}${r.suggestion ? ` _${r.suggestion}_` : ''}`);
    }
  }
  const inc = ctx.results.filter((r) => r.verdict === 'NO_CONCLUYENTE');
  if (inc.length) {
    lines.push('', '### No concluyentes', '');
    for (const r of inc) lines.push(`- ${r.name}: ${r.message}`);
  }
  return lines.join('\n') + '\n';
}

export function writeReport(
  outDir: string,
  ctx: ReportContext,
): { json: string; html: string; md: string } {
  mkdirSync(outDir, { recursive: true });
  const paths = {
    json: join(outDir, 'report.json'),
    html: join(outDir, 'report.html'),
    md: join(outDir, 'summary.md'),
  };
  writeFileSync(paths.json, JSON.stringify(buildReportJson(ctx), null, 2) + '\n');
  writeFileSync(paths.html, renderHtml(ctx));
  writeFileSync(paths.md, renderSummaryMd(ctx));
  return paths;
}
