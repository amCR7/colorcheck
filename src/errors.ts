/** Error esperado (config, Storybook, tokens…): se muestra sin traza y sale con código 2. */
export class ColorcheckError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ColorcheckError';
  }
}
