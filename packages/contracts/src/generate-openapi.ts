// Writes openapi.json next to package.json. Run by `pnpm build`; the file is committed so that
// the Android client generator and reviewers can diff contract changes.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildOpenApiDocument } from './openapi.js';

const write = (name: string, doc: unknown) =>
  writeFileSync(
    fileURLToPath(new URL(`../${name}`, import.meta.url)),
    `${JSON.stringify(doc, null, 2)}\n`,
  );

write('openapi.json', buildOpenApiDocument());
// Same contract in OpenAPI 3.0 for the Kotlin client generator, whose 3.1 support is still partial.
write('openapi-3.0.json', buildOpenApiDocument('3.0.3'));
