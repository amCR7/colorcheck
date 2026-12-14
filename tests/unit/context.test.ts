import { describe, expect, it } from 'vitest';
import { analyzeContext, restCues, stateCues } from '../../src/analysis/context.ts';
import type { ContextCapture, ContextSnapshot, Features } from '../../src/capture/types.ts';
import { CVD_TYPES, parseHex } from '../../src/core/index.ts';

const plain: Features = {
  decoration: '',
  border: '',
  outline: '',
  fontWeight: '400',
  size: '10x10',
};
const rgba = (hex: string): [number, number, number, number] => [...parseHex(hex)!, 1];
const side = (hex: string) => ({
  foreground: rgba(hex),
  background: [1, 1, 1] as [number, number, number],
  backgroundImage: false,
  translucent: false,
});
const snap = (link: string, over: Partial<ContextSnapshot> = {}): ContextSnapshot => ({
  targetCount: 1,
  contextCount: 1,
  target: side(link),
  context: side('#222222'),
  targetFeatures: [plain],
  contextFeatures: plain,
  wrapperFeatures: plain,
  ...over,
});
const shot = (s: ContextSnapshot) => ({ snapshot: s, png: new Uint8Array() });
const underlined = (color: string) =>
  snap(color, { targetFeatures: [{ ...plain, decoration: 'underline' }] });
const run = (c: Partial<ContextCapture> & { rest: ContextCapture['rest'] }) =>
  analyzeContext(
    'id',
    'n',
    { url: 'u', hover: null, focus: null, ...c },
    { target: 'a', context: 'p' },
    { simulations: [...CVD_TYPES] },
  );

describe('G183', () => {
  it('señal en reposo: PASA sin mirar contraste', () => {
    expect(run({ rest: shot(underlined('#1a5fb4')) }).reason).toBe('secondary-signal-at-rest');
  });

  it('contraste < 3:1 FALLA aunque hover y focus tengan señal', () => {
    const r = run({
      rest: shot(snap('#1a5fb4')),
      hover: shot(underlined('#1a5fb4')),
      focus: shot(underlined('#1a5fb4')),
    });
    expect(r.verdict).toBe('FALLA');
    expect(r.checks!.failed).toEqual(['contrast']);
  });

  it('indica qué estado carece de señal', () => {
    const r = run({
      rest: shot(snap('#3b82f6')),
      hover: shot(underlined('#3b82f6')),
      focus: shot(snap('#3b82f6')),
    });
    expect(r.checks!.failed).toEqual(['focus']);
  });

  it('un cambio solo de color en hover no cuenta', () => {
    const r = run({
      rest: shot(snap('#3b82f6')),
      hover: shot(snap('#ff0000')),
      focus: shot(underlined('#3b82f6')),
    });
    expect(r.checks!.failed).toEqual(['hover']);
  });

  it('si un estado no se puede ejercitar y lo demás cumple: NO CONCLUYENTE', () => {
    const r = run({ rest: shot(snap('#3b82f6')), hover: shot(underlined('#3b82f6')) });
    expect(r.verdict).toBe('NO_CONCLUYENTE');
    expect(r.reason).toBe('state-not-exercisable');
  });

  it('fondo desconocido o distinto: NO CONCLUYENTE', () => {
    const image = { ...side('#3b82f6'), backgroundImage: true };
    expect(run({ rest: shot(snap('#3b82f6', { target: image })) }).reason).toBe(
      'unknown-background',
    );
    const chip = { ...side('#3b82f6'), background: [0.9, 0.9, 0.9] as [number, number, number] };
    expect(run({ rest: shot(snap('#3b82f6', { target: chip })) }).reason).toBe(
      'different-background',
    );
  });

  it('selector con 0 o varias coincidencias: NO CONCLUYENTE', () => {
    expect(run({ rest: shot({ targetCount: 0, contextCount: 0 }) }).reason).toBe(
      'target-not-found',
    );
    expect(run({ rest: shot({ targetCount: 2, contextCount: 0 }) }).reason).toBe(
      'target-ambiguous',
    );
  });

  it('la simulación solo añade avisos, no cambia el veredicto', () => {
    // Rojo sobre texto muy oscuro: ≥ 3:1 en visión normal, menos en protanopía.
    const r = run({
      rest: shot(snap('#f04040')),
      hover: shot(underlined('#f04040')),
      focus: shot(underlined('#f04040')),
    });
    expect(r.verdict).toBe('PASA');
    expect(r.warnings?.join(' ')).toMatch(/protanopia/);
  });

  it('restCues y stateCues ignoran lo que no cambia', () => {
    expect(restCues([plain], plain)).toEqual([]);
    expect(stateCues(snap('#000000'), snap('#ffffff'))).toEqual([]);
  });
});
