// Cambio de color con cambio claro de luminancia (claro vs oscuro).
const STYLE = {
  ok: { bg: '#fff176', fg: '#222' },
  error: { bg: '#1a237e', fg: '#fff' },
};
export default {
  title: 'Fixtures/Luminance',
  argTypes: { status: { control: 'select', options: Object.keys(STYLE) } },
  args: { status: 'ok' },
  render: ({ status }) =>
    `<div style="box-sizing:border-box;width:240px;height:48px;padding:12px;font:16px sans-serif;background:${STYLE[status].bg};color:${STYLE[status].fg};border-radius:4px">Estado del pedido</div>`,
};
export const Default = {};
