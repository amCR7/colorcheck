import type { SnapshotNode } from '../capture/types.ts';
import type { NonChromaticDiff } from '../results.ts';

/** Tolerancia (px) para considerar que cambió la geometría. */
export const GEOMETRY_TOLERANCE = 0.5;

function label(n: SnapshotNode, path: string): string {
  return path || n.tag;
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

/** Los atributos `aria-*` ayudan a lectores de pantalla, pero no se ven: no son señal. */
export function isAriaOnlyDiff(d: NonChromaticDiff): boolean {
  return d.kind !== 'text' && d.detail.startsWith('atributo aria-');
}
