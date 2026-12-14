// Borde rojo vs verde; además cambia aria-invalid, que no se ve: no cuenta como señal.
const COLORS = { ok: '#388e3c', error: '#d32f2f' };
export default {
  title: 'Fixtures/AriaOnly',
  argTypes: { status: { control: 'select', options: Object.keys(COLORS) } },
  args: { status: 'ok' },
  render: ({ status }) =>
    `<input value="Texto" readonly aria-invalid="${status === 'error'}" style="box-sizing:border-box;width:240px;height:40px;padding:8px;font:16px sans-serif;border:2px solid ${COLORS[status]};border-radius:4px;background:#fff;color:#222">`,
};
export const Default = {};
