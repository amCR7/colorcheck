// Interruptor dibujado con ::after: la bolita se desplaza (cambio de forma, no solo de color).
export default {
  title: 'Fixtures/Switch',
  argTypes: { on: { control: 'boolean' } },
  args: { on: false },
  render: ({ on }) =>
    `<div style="width:80px;padding:8px;background:#fff"><style>.sw{position:relative;width:48px;height:24px;border-radius:12px;background:${on ? '#388e3c' : '#8d6e63'}}.sw::after{content:'';position:absolute;top:2px;left:2px;width:20px;height:20px;border-radius:10px;background:#fff;transform:translateX(${on ? 24 : 0}px)}</style><div class="sw"></div></div>`,
};
export const Default = {};
