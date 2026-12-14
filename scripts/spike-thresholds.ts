// Spike de fase 1: ΔE00 bajo simulación sobre pares de colores sintéticos.
// Sirve para ver órdenes de magnitud antes de calibrar con capturas reales (fase 4a).
// Uso: pnpm spike:thresholds  (imprime Markdown; docs/spike-thresholds.md es esta salida)
import {
  CVD_TYPES,
  deltaE2000,
  parseHex,
  rgbToLab,
  type CvdType,
  type Rgb,
} from '../src/core/index.ts';

const hex = (s: string): Rgb => {
  const c = parseHex(s);
  if (!c) throw new Error(`color inválido: ${s}`);
  return c;
};

const pairs: [string, string, string][] = [
  ['rojo vs verde (Material 700)', '#d32f2f', '#388e3c'],
  ['rojo vs verde, misma luminancia aprox.', '#c0392b', '#2e8b57'],
  ['rojo puro vs verde puro', '#ff0000', '#00ff00'],
  ['rojo vs naranja', '#d32f2f', '#f57c00'],
  ['verde vs marrón', '#388e3c', '#8d6e63'],
  ['azul vs amarillo', '#1565c0', '#f9a825'],
  ['azul vs amarillo, luminancia similar', '#4a6fa5', '#9a8f2a'],
  ['azul vs violeta', '#1976d2', '#7b1fa2'],
  ['azul claro vs rosa claro', '#90caf9', '#f8bbd0'],
  ['turquesa vs gris', '#26a69a', '#8a8a8a'],
  ['rojo oscuro vs verde claro (luminancia distinta)', '#7f0000', '#a5d6a7'],
  ['negro vs blanco', '#000000', '#ffffff'],
  ['gris 50% vs gris 55%', '#808080', '#8c8c8c'],
  ['idénticos', '#336699', '#336699'],
];

const f = (n: number) => n.toFixed(1).padStart(5);
const lines: string[] = [];
lines.push('| Par | ΔL* | ΔE00 normal | protan | deutan | tritan | mín. sim |');
lines.push('|---|---:|---:|---:|---:|---:|---:|');
for (const [name, a, b] of pairs) {
  const ca = hex(a);
  const cb = hex(b);
  const sims = CVD_TYPES.map((t: CvdType) => deltaE2000(ca, cb, t));
  const dl = Math.abs(rgbToLab(ca)[0] - rgbToLab(cb)[0]);
  lines.push(
    `| ${name} (${a}/${b}) | ${f(dl)} | ${f(deltaE2000(ca, cb))} | ${sims.map(f).join(' | ')} | ${f(Math.min(...sims))} |`,
  );
}

// Barrido: para cada tono de referencia a L*≈55 (aprox., vía HSL), ΔE00 mínimo bajo simulación
// frente a colores con tono desplazado.
function hsl(h: number, s: number, l: number): Rgb {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const g = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [g(0), g(8), g(4)];
}
lines.push('');
lines.push('Barrido: S=0.6, L(HSL)=0.45, desplazamiento de tono y mínimo ΔE00 entre simulaciones.');
lines.push('');
lines.push('| tono base | +30° | +60° | +120° | +180° |');
lines.push('|---:|---:|---:|---:|---:|');
for (let h = 0; h < 360; h += 30) {
  const base = hsl(h, 0.6, 0.45);
  const cells = [30, 60, 120, 180].map((d) => {
    const other = hsl((h + d) % 360, 0.6, 0.45);
    return f(Math.min(...CVD_TYPES.map((t) => deltaE2000(base, other, t))));
  });
  lines.push(`| ${h}° | ${cells.join(' | ')} |`);
}
console.log(lines.join('\n'));
