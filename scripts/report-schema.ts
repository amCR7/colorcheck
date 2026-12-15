// Regenera docs/report.schema.json: pnpm schema
import { writeFileSync } from 'node:fs';
import { reportJsonSchema } from '../src/report/schema.ts';
import { validationJsonSchema } from '../src/validation/schema.ts';

writeFileSync('docs/report.schema.json', reportJsonSchema());
writeFileSync('corpus/validation/schema.json', validationJsonSchema());
