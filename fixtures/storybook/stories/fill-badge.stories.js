// Insignia rellena: mismo texto, solo cambia el color de fondo (rojo vs verde).
const COLORS = { ok: '#388e3c', error: '#d32f2f' };
export default {
  title: 'Fixtures/FillBadge',
  argTypes: { status: { control: 'select', options: Object.keys(COLORS) } },
  args: { status: 'ok' },
  render: ({ status }) =>
    `<div style="box-sizing:border-box;width:240px;height:48px;padding:12px;font:16px sans-serif;color:#fff;background:${COLORS[status]};border-radius:4px">Estado del pedido</div>`,
};
export const Default = {};
