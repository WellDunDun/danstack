import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { build } from 'vite';
import config from '../vite.config.mjs';

test('Vite allows shared modules and blocks browser imports of server code', async t => {
  const root = await mkdtemp(join(tmpdir(), 'browser-boundary-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const entry = join(root, 'src/main.ts');
  await mkdir(join(root, 'src'));
  await mkdir(join(root, 'convex'));
  await writeFile(join(root, 'convex/demo.ts'), 'export const value = 1;');
  await writeFile(join(root, 'src/demo.server.ts'), 'export const value = 2;');
  await writeFile(join(root, 'src/shared.ts'), 'export const value = 3;');
  const bundle = () => build({
    ...config, configFile: false, root, logLevel: 'silent',
    resolve: { alias: { '@': join(root, 'src') } },
    build: { write: false, lib: { entry, formats: ['es'], fileName: 'fixture' } },
  });
  await writeFile(entry, "export { value } from '@/shared';");
  await bundle();
  for (const [specifier, file] of [
    ['../convex/demo', 'convex/demo.ts'],
    ['@/demo.server', 'src/demo.server.ts'],
  ]) {
    await writeFile(entry, `export { value } from '${specifier}';`);
    await assert.rejects(bundle(), error => error.message.includes(`Browser import of server-only module: ${file}`));
  }
});
