import { describe, expect, it } from 'vitest';
import {
  diffSnapshots,
  isInvisibleDiff,
  isVisibleShadowChange,
} from '../../src/analysis/nonchromatic.ts';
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
  diffSnapshots(a, b).filter((d) => !isInvisibleDiff(d));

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

describe('sombras', () => {
  const soft = 'C 0px 1px 0px 0px';
  it('un cambio de desenfoque o de 1px no es señal', () => {
    expect(isVisibleShadowChange(soft, 'C 0px 1px 1px 0px, C 0px 1px 2px 0px')).toBe(false);
    expect(isVisibleShadowChange('none', soft)).toBe(false);
    expect(
      visual(node({ style: { boxShadow: soft } }), node({ style: { boxShadow: 'none' } })),
    ).toEqual([]);
  });
  it('un anillo o un desplazamiento apreciable sí', () => {
    expect(isVisibleShadowChange('none', 'C 0px 0px 0px 3px')).toBe(true);
    expect(isVisibleShadowChange('none', 'C 0px 0px 0px 1px inset')).toBe(true);
    expect(isVisibleShadowChange(soft, 'C 0px 4px 8px 0px')).toBe(true);
  });
});

describe('atributos invisibles', () => {
  it.each(['title', 'role', 'alt', 'href', 'name'])('%s no es señal', (attr) => {
    expect(visual(node({ attrs: { [attr]: 'a' } }), node({ attrs: { [attr]: 'b' } }))).toEqual([]);
  });
  it.each(['src', 'value', 'placeholder', 'type'])('%s sí puede verse', (attr) => {
    expect(visual(node({ attrs: { [attr]: 'a' } }), node({ attrs: { [attr]: 'b' } }))).toHaveLength(
      1,
    );
  });
});
