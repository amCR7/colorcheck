// Solo el color del borde cambia (con transición CSS a propósito: la captura debe desactivarla).
const COLORS = { neutral: '#757575', error: '#d32f2f', success: '#388e3c' };
export default {
  title: 'Fixtures/BorderOnly',
  argTypes: { status: { control: 'select', options: Object.keys(COLORS) } },
  args: { status: 'neutral' },
  render: ({ status }) =>
    `<input value="Texto" readonly style="box-sizing:border-box;width:240px;height:40px;padding:8px;font:16px sans-serif;border:2px solid ${COLORS[status]};border-radius:4px;transition:border-color 1s;background:#fff;color:#222">`,
};
export const Default = {};
