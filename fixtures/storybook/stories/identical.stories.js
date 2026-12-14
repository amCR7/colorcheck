// El arg no cambia nada: A y B son idénticos (no hay nada que comparar).
export default {
  title: 'Fixtures/Identical',
  argTypes: { variant: { control: 'select', options: ['a', 'b'] } },
  args: { variant: 'a' },
  render: () =>
    `<div style="box-sizing:border-box;width:240px;height:48px;padding:12px;font:16px sans-serif;color:#fff;background:#37474f;border-radius:4px">Sin cambios</div>`,
};
export const Default = {};
