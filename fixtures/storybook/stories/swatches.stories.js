// Insignia rellena con un color nombrado; sirve para construir pares de colores dudosos.
const COLORS = {
  red: '#d32f2f',
  orange: '#f57c00',
  green: '#388e3c',
  brown: '#8d6e63',
  blue: '#1976d2',
  violet: '#7b1fa2',
  turquoise: '#26a69a',
  gray: '#8a8a8a',
  navy: '#0d47a1',
  yellow: '#ffd600',
};
export default {
  title: 'Fixtures/Swatches',
  argTypes: { color: { control: 'select', options: Object.keys(COLORS) } },
  args: { color: 'red' },
  render: ({ color }) =>
    `<div style="box-sizing:border-box;width:240px;height:48px;padding:12px;font:16px sans-serif;color:#fff;background:${COLORS[color]};border-radius:4px">Estado del pedido</div>`,
};
export const Default = {};
