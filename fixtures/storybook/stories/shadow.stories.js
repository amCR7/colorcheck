// Botón rojo vs verde con una sombra: casi imperceptible (soft) o un anillo visible (ring).
const SHADOW = {
  soft: ['0 1px 0 0 rgba(0,0,0,.1)', '0 1px 2px 0 rgba(0,0,0,.1)'],
  ring: ['none', '0 0 0 3px #222'],
};
export default {
  title: 'Fixtures/Shadow',
  argTypes: {
    kind: { control: 'select', options: ['soft', 'ring'] },
    error: { control: 'boolean' },
  },
  args: { kind: 'soft', error: false },
  render: ({ kind, error }) =>
    `<div style="width:220px;padding:8px;background:#fff"><div style="box-sizing:border-box;width:200px;height:40px;padding:10px;font:16px sans-serif;color:#fff;background:${error ? '#d32f2f' : '#388e3c'};border-radius:4px;box-shadow:${SHADOW[kind][error ? 1 : 0]}">Guardar</div></div>`,
};
export const Default = {};
