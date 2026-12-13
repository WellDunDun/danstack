import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { cp, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

test('Start builds shared aliases and rejects aliased and relative server imports', async t => {
  const project = fileURLToPath(new URL('../', import.meta.url));
  const root = await mkdtemp(join(tmpdir(), 'start-browser-boundary-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  for (const file of ['src', 'package.json', 'tsconfig.json', 'vite.config.ts']) {
    await cp(join(project, file), join(root, file), { recursive: true });
  }
  await symlink(join(project, 'node_modules'), join(root, 'node_modules'), 'dir');
  await writeFile(join(root, 'src/lib/fixture.server.ts'), "export const label = 'server fixture';");
  await writeFile(join(root, 'src/lib/fixture.ts'), "export const label = 'shared fixture';");

  const route = join(root, 'src/routes/index.tsx');
  const setImport = specifier => writeFile(route, `
    import { createFileRoute } from '@tanstack/react-router';
    import { label } from '${specifier}';
    export const Route = createFileRoute('/')({ component: () => <p>{label}</p> });
  `);
  const build = () => promisify(execFile)(process.execPath, ['node_modules/vite/bin/vite.js', 'build'], {
    cwd: root, timeout: 30_000,
  });

  await setImport('@/lib/fixture');
  await build();
  for (const specifier of ['../lib/fixture.server', '@/lib/fixture.server', '~/lib/fixture.server']) {
    await setImport(specifier);
    await assert.rejects(build(), error =>
      /\[import-protection\].*client environment/.test(error.stderr) &&
      error.stderr.includes('Resolved: src/lib/fixture.server.ts'),
    );
  }
});
