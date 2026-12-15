import type { SnapshotNode } from '../capture/types.ts';
import type { NonChromaticDiff } from '../results.ts';

/** Tolerancia (px) para considerar que cambió la geometría. */
export const GEOMETRY_TOLERANCE = 0.5;

function label(n: SnapshotNode, path: string): string {
  return path || n.tag;
}

/** Capas de un `box-shadow` computado sin colores: [x, y, desenfoque, extensión, inset]. */
function shadowLayers(value: string): number[][] {
  if (value === 'none') return [];
  return value.split(',').map((layer) => {
    const [x = 0, y = 0, blur = 0, spread = 0] = (layer.match(/-?[\d.]+(?=px)/g) ?? []).map(Number);
    return [x, y, blur, spread, /\binset\b/.test(layer) ? 1 : 0];
  });
}

/**
 * Una sombra solo es señal si cambia su forma de manera apreciable: extensión (anillos) ≥ 1px o
 * desplazamiento ≥ 2px. Cambios de desenfoque o de 1px casi no se ven.
 */
export function isVisibleShadowChange(a: string, b: string): boolean {
  const la = shadowLayers(a);
  const lb = shadowLayers(b);
  const none = [0, 0, 0, 0, 0];
  for (let i = 0; i < Math.max(la.length, lb.length); i++) {
    const [x1, y1, , s1, in1] = la[i] ?? none;
    const [x2, y2, , s2, in2] = lb[i] ?? none;
    if (Math.abs(s1! - s2!) >= 1) return true;
    if (Math.abs(x1! - x2!) >= 2 || Math.abs(y1! - y2!) >= 2) return true;
    if (in1 !== in2 && (s1! >= 1 || s2! >= 1)) return true;
  }
  return false;
}

function diffNode(a: SnapshotNode, b: SnapshotNode, path: string, out: NonChromaticDiff[]): void {
  const where = label(a, path);
  if (a.tag !== b.tag) {
    out.push({ kind: 'structure', where, detail: `elemento <${a.tag}> en A y <${b.tag}> en B` });
    return;
  }
  if (a.text !== b.text) {
    out.push({ kind: 'text', where, detail: `texto "${a.text}" → "${b.text}"` });
  }
  for (const k of new Set([...Object.keys(a.attrs), ...Object.keys(b.attrs)])) {
    if (a.attrs[k] !== b.attrs[k]) {
      const kind =
        a.tag === 'svg' ||
        ['path', 'circle', 'line', 'polyline', 'polygon', 'rect', 'g'].includes(a.tag)
          ? 'svg'
          : 'attribute';
      out.push({
        kind,
        where,
        detail: `atributo ${k}: ${a.attrs[k] === undefined ? '(ausente)' : `"${a.attrs[k]}"`} → ${b.attrs[k] === undefined ? '(ausente)' : `"${b.attrs[k]}"`}`,
      });
    }
  }
  for (const k of Object.keys(a.style)) {
    if (k === 'boxShadow' && !isVisibleShadowChange(a.style[k]!, b.style[k] ?? 'none')) continue;
    if (a.style[k] !== b.style[k]) {
      out.push({ kind: 'style', where, detail: `${k}: ${a.style[k]} → ${b.style[k]}` });
    }
  }
  for (const w of ['before', 'after'] as const) {
    if (a.pseudo[w] !== b.pseudo[w]) {
      out.push({
        kind: 'pseudo',
        where,
        detail: `::${w} content ${a.pseudo[w] ?? '(ninguno)'} → ${b.pseudo[w] ?? '(ninguno)'}`,
      });
    }
  }
  const dw = Math.abs(a.rect.w - b.rect.w);
  const dh = Math.abs(a.rect.h - b.rect.h);
  const dx = Math.abs(a.rect.x - b.rect.x);
  const dy = Math.abs(a.rect.y - b.rect.y);
  if (Math.max(dw, dh, dx, dy) > GEOMETRY_TOLERANCE) {
    out.push({
      kind: 'geometry',
      where,
      detail: `caja ${a.rect.w}×${a.rect.h} en (${a.rect.x},${a.rect.y}) → ${b.rect.w}×${b.rect.h} en (${b.rect.x},${b.rect.y})`,
    });
  }
  if (a.children.length !== b.children.length) {
    out.push({
      kind: 'structure',
      where,
      detail: `${a.children.length} hijos en A y ${b.children.length} en B`,
    });
  }
  const n = Math.min(a.children.length, b.children.length);
  for (let i = 0; i < n; i++) {
    const ca = a.children[i]!;
    diffNode(ca, b.children[i]!, `${where} > ${ca.tag}${i > 0 ? `:nth(${i + 1})` : ''}`, out);
  }
}

/**
 * Diferencias NO cromáticas entre dos snapshots: texto, estructura, atributos aria/relevantes,
 * estilos computados no cromáticos (bordes, outline, decoración, peso…), pseudo-contenido y geometría.
 * Se ignoran ids, clases, data-* y todos los colores.
 */
export function diffSnapshots(a: SnapshotNode, b: SnapshotNode): NonChromaticDiff[] {
  const out: NonChromaticDiff[] = [];
  diffNode(a, b, '', out);
  return out;
}

/** Atributos que no cambian nada a la vista en reposo. */
const INVISIBLE_ATTRS = new Set([
  'title',
  'role',
  'alt',
  'name',
  'for',
  'href',
  'required',
  'readonly',
]);

/** `aria-*` y demás atributos invisibles ayudan a lectores de pantalla, pero no son señal visual. */
export function isInvisibleDiff(d: NonChromaticDiff): boolean {
  if (d.kind !== 'attribute') return false;
  const name = /^atributo ([^:]+):/.exec(d.detail)?.[1] ?? '';
  return name.startsWith('aria-') || INVISIBLE_ATTRS.has(name);
}
