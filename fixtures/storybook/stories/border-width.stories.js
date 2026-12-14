// El error engrosa el borde (box-sizing: border-box mantiene el tamaño).
const S = { neutral: ['#757575', 2], error: ['#d32f2f', 5] };
export default {
  title: 'Fixtures/BorderWidth',
  argTypes: { status: { control: 'select', options: Object.keys(S) } },
  args: { status: 'neutral' },
  render: ({ status }) =>
    `<input value="Texto" readonly style="box-sizing:border-box;width:240px;height:40px;padding:8px;font:16px sans-serif;border:${S[status][1]}px solid ${S[status][0]};border-radius:4px;background:#fff;color:#222">`,
};
export const Default = {};
