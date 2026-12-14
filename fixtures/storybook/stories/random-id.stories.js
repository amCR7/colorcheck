// ids y data-* aleatorios por render, mismo aspecto: no deben contar como señal.
export default {
  title: 'Fixtures/RandomId',
  argTypes: { variant: { control: 'select', options: ['a', 'b'] } },
  args: { variant: 'a' },
  render: () => {
    const id = 'f-' + Math.random().toString(36).slice(2);
    return `<div id="${id}" data-testid="${id}" style="box-sizing:border-box;width:240px;height:48px;padding:12px;font:16px sans-serif;color:#fff;background:#37474f;border-radius:4px">Aleatorio</div>`;
  },
};
export const Default = {};
