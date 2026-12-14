// Dos verdes casi idénticos: diferencia dudosa incluso con visión normal.
const COLORS = { a: '#4caf50', b: '#47a84c' };
export default {
  title: 'Fixtures/Subtle',
  argTypes: { variant: { control: 'select', options: Object.keys(COLORS) } },
  args: { variant: 'a' },
  render: ({ variant }) =>
    `<div style="box-sizing:border-box;width:240px;height:48px;padding:12px;font:16px sans-serif;color:#fff;background:${COLORS[variant]};border-radius:4px">Estado del pedido</div>`,
};
export const Default = {};
