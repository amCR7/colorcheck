// El error añade un icono SVG: señal no cromática.
const COLORS = { neutral: '#757575', error: '#d32f2f', success: '#388e3c' };
export default {
  title: 'Fixtures/BorderIcon',
  argTypes: { status: { control: 'select', options: Object.keys(COLORS) } },
  args: { status: 'neutral' },
  render: ({ status }) =>
    `<div style="display:flex;gap:8px;align-items:center;width:300px"><input value="Texto" readonly style="box-sizing:border-box;width:240px;height:40px;padding:8px;font:16px sans-serif;border:2px solid ${COLORS[status]};border-radius:4px;background:#fff;color:#222">${status === 'error' ? `<svg width="24" height="24" viewBox="0 0 24 24" role="img" aria-label="Error"><path d="M5 5l14 14M19 5L5 19" stroke="${COLORS.error}" stroke-width="3" fill="none"/></svg>` : '<span style="display:inline-block;width:24px;height:24px"></span>'}</div>`,
};
export const Default = {};
