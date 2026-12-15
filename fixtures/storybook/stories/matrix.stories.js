// Componente paramétrico para calibrar: forma x color x señal adicional.
const COLORS = {
  red: '#d32f2f',
  green: '#388e3c',
  bsRed: '#dc3545',
  bsGreen: '#198754',
  navy: '#0d47a1',
  yellow: '#ffd600',
  black: '#212121',
  lightGray: '#eeeeee',
  darkRed: '#7f0000',
  mint: '#a5d6a7',
  greenA: '#388e3c',
  greenB: '#3a9140',
  grayA: '#757575',
  grayB: '#7a7a7a',
};
const BASE = 'box-sizing:border-box;width:240px;height:48px;padding:10px;font:16px sans-serif;';
const SHAPE = {
  fill: (c) => `background:${c};color:#888;border-radius:4px`,
  border: (c) => `background:#fff;color:#222;border:3px solid ${c}`,
  text: (c) => `background:#fff;color:${c};font-size:20px`,
  underline: (c) =>
    `background:#fff;color:#222;text-decoration:underline;text-decoration-color:${c};text-decoration-thickness:4px`,
  dot: () => 'background:#fff;color:#222',
};
const CUE = {
  none: '',
  bold: 'font-weight:700',
  underline: 'text-decoration:underline',
  dashed: 'border-style:dashed',
  outline: 'outline:3px solid #222;outline-offset:-6px',
  icon: '',
};
export default {
  title: 'Fixtures/Matrix',
  argTypes: {
    shape: { control: 'select', options: Object.keys(SHAPE) },
    color: { control: 'select', options: Object.keys(COLORS) },
    cue: { control: 'select', options: Object.keys(CUE) },
  },
  args: { shape: 'fill', color: 'red', cue: 'none' },
  render: ({ shape, color, cue }) => {
    const c = COLORS[color];
    const dot =
      shape === 'dot'
        ? `<span style="display:inline-block;width:16px;height:16px;border-radius:8px;margin-right:8px;background:${c}"></span>`
        : '';
    const icon = cue === 'icon' ? '<span style="margin-left:8px">&#9888;</span>' : '';
    return `<div style="${BASE}${SHAPE[shape](c)};${CUE[cue]}">${dot}Pedido${icon}</div>`;
  },
};
export const Default = {};
