// Cambia el texto ("Activo" → "Inactivo") además del color.
const STYLE = { on: { t: 'Activo', c: '#388e3c' }, off: { t: 'Inactivo', c: '#d32f2f' } };
export default {
  title: 'Fixtures/TextChange',
  argTypes: { state: { control: 'select', options: Object.keys(STYLE) } },
  args: { state: 'on' },
  render: ({ state }) =>
    `<div style="box-sizing:border-box;width:240px;height:48px;padding:12px;font:16px sans-serif;color:#fff;background:${STYLE[state].c};border-radius:4px">${STYLE[state].t}</div>`,
};
export const Default = {};
