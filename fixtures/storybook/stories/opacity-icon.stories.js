// Un icono que aparece cambiando la opacidad.
export default {
  title: 'Fixtures/OpacityIcon',
  argTypes: { error: { control: 'boolean' } },
  args: { error: false },
  render: ({ error }) =>
    `<div style="box-sizing:border-box;width:200px;padding:8px;background:#fff;font:16px sans-serif;color:${error ? '#d32f2f' : '#388e3c'}">Campo <span style="opacity:${error ? 1 : 0}">✕</span></div>`,
};
export const Default = {};
