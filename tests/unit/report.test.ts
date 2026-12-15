import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { configSchema } from '../../src/config/schema.ts';
import { exitCodeFor } from '../../src/report/console.ts';
import { reportJsonSchema, reportSchema } from '../../src/report/schema.ts';
import {
  buildReportJson,
  renderHtml,
  renderSummaryMd,
  type ReportContext,
} from '../../src/report/write.ts';
import { checkTokens } from '../../src/tokens/check.ts';
import { parseTokens } from '../../src/tokens/parse.ts';

const config = configSchema.parse({
  tokens: {
    pairs: [
      { name: 'éxito vs error <b>', a: 'ok', b: 'error' },
      { name: 'aviso vs info', a: 'warn', b: 'info' },
    ],
  },
});
const tokens = parseTokens({ ok: '#388e3c', error: '#d32f2f', warn: '#ffd600', info: '#0d47a1' });
const ctx: ReportContext = {
  results: checkTokens(tokens, config),
  artifacts: new Map(),
  config,
  mode: 'fail',
  source: { kind: 'tokens', location: 'tokens.json' },
};

describe('informes', () => {
  it('report.json valida contra el esquema', () => {
    const json: unknown = JSON.parse(JSON.stringify(buildReportJson(ctx)));
    expect(() => reportSchema.parse(json)).not.toThrow();
  });
  it('el esquema rechaza campos desconocidos', () => {
    expect(reportSchema.safeParse({ ...buildReportJson(ctx), extra: 1 }).success).toBe(false);
  });
  it('docs/report.schema.json está al día (pnpm schema)', () => {
    const published = JSON.parse(readFileSync('docs/report.schema.json', 'utf8')) as unknown;
    expect(published).toEqual(JSON.parse(reportJsonSchema()));
  });
  it('report.html es autocontenido, escapa el texto y no cambia', () => {
    const html = renderHtml(ctx);
    expect(html).not.toMatch(/(src|href)="https?:/);
    expect(html).toContain('&lt;b&gt;');
    expect(html).toMatchSnapshot();
  });
  it('summary.md no cambia', () => {
    expect(renderSummaryMd(ctx)).toMatchSnapshot();
  });
  it('exit code: 1 en modo fail y 0 en modo warn', () => {
    expect(exitCodeFor(ctx.results, 'fail')).toBe(1);
    expect(exitCodeFor(ctx.results, 'warn')).toBe(0);
  });
});
