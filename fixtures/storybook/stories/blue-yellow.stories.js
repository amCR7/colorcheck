// Azul vs amarillo de luminancia similar (caso tritan; se documenta el comportamiento).
const COLORS = { a: '#4a6fa5', b: '#9a8f2a' };
export default {
  title: 'Fixtures/BlueYellow',
  argTypes: { variant: { control: 'select', options: Object.keys(COLORS) } },
  args: { variant: 'a' },
  render: ({ variant }) =>
    `<div style="box-sizing:border-box;width:240px;height:48px;padding:12px;font:16px sans-serif;color:#fff;background:${COLORS[variant]};border-radius:4px">Estado del pedido</div>`,
};
export const Default = {};
