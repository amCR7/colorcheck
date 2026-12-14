// Enlace dentro de un párrafo (WCAG 1.4.1, técnica G183). Texto #222 sobre blanco.
const BASE = '.t a{text-decoration:none;color:#3b82f6} .t a:focus{outline:none}';
const CSS = {
  // Contraste < 3:1 con el texto, aunque tiene señal en hover y focus.
  lowContrast:
    '.t a{text-decoration:none;color:#1a5fb4} .t a:hover{text-decoration:underline} .t a:focus-visible{outline:2px solid #222}',
  noCues: BASE,
  noFocus: `${BASE} .t a:hover{text-decoration:underline}`,
  good: '.t a{text-decoration:none;color:#3b82f6} .t a:hover{text-decoration:underline}',
  underline: '.t a{color:#1a5fb4;text-decoration:underline}',
  bold: '.t a{text-decoration:none;color:#1a5fb4;font-weight:700}',
  // Subrayado transparente en reposo que se vuelve visible: sí es una señal.
  transparentUnderline:
    '.t a{color:#3b82f6;text-decoration:underline;text-decoration-color:transparent} .t a:hover,.t a:focus-visible{text-decoration-color:currentColor}',
};
export default {
  title: 'Fixtures/Link',
  argTypes: { variant: { control: 'select', options: Object.keys(CSS) } },
  args: { variant: 'noCues' },
  render: ({ variant }) =>
    `<div class="t" style="box-sizing:border-box;width:420px;padding:8px;font:16px sans-serif;color:#222;background:#fff"><style>${CSS[variant]}</style><p style="margin:0">Consulta las <a href="#x">condiciones del envío</a> antes de pagar.</p></div>`,
};
export const Default = {};
