import { describe, expect, it } from 'vitest';
import { diffSnapshots, isAriaOnlyDiff } from '../../src/analysis/nonchromatic.ts';
import type { SnapshotNode } from '../../src/capture/types.ts';

const node = (over: Partial<SnapshotNode> = {}): SnapshotNode => ({
  tag: 'div',
  text: '',
  attrs: {},
  style: {},
  rect: { x: 0, y: 0, w: 10, h: 10 },
  pseudo: {},
  children: [],
  ...over,
});
const visual = (a: SnapshotNode, b: SnapshotNode) =>
  diffSnapshots(a, b).filter((d) => !isAriaOnlyDiff(d));

describe('diferencias no cromáticas', () => {
  it('aria-* se detecta pero no cuenta como señal visual', () => {
    const a = node({ attrs: { 'aria-invalid': 'false' } });
    const b = node({ attrs: { 'aria-invalid': 'true' } });
    expect(diffSnapshots(a, b)).toHaveLength(1);
    expect(visual(a, b)).toEqual([]);
  });
  it('texto y otros atributos sí cuentan, también si el texto menciona aria', () => {
    expect(visual(node({ text: 'a' }), node({ text: 'atributo aria-x' }))).toHaveLength(1);
    expect(visual(node(), node({ attrs: { disabled: '' } }))).toHaveLength(1);
  });
});
