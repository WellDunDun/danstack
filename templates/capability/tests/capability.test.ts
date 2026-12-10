import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { test, type TestContext } from 'node:test';
import { invalidName } from '../src/greet-contract.ts';

function start(t: TestContext, ...args: string[]) {
  const child = spawn(process.execPath, ['--import', 'tsx', ...args], {
    stdio: ['pipe', 'pipe', 'inherit'],
    signal: t.signal,
  });
  child.on('error', error => {
    if (error.name !== 'AbortError') throw error;
  });
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  t.after(() => child.kill());
  return { child, lines };
}

test('HTTP and stdio MCP expose the same greeting and domain error', { timeout: 15_000 }, async t => {
  const http = start(t, 'server/http.ts', '0');
  const address = await http.lines.next();
  if (address.done) assert.fail('HTTP server did not report a listening address');
  const origin = address.value;
  assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);

  const mcp = start(t, 'server/mcp.ts');
  let nextId = 0;
  const send = (message: object) => mcp.child.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...message }) + '\n');
  const request = async (method: string, params?: object) => {
    const id = ++nextId;
    send({ id, method, params });
    const line = await mcp.lines.next();
    assert.equal(line.done, false, `MCP closed during ${method}`);
    const reply = JSON.parse(line.value);
    assert.equal(reply.id, id);
    return reply;
  };
  const call = (args: object) => request('tools/call', { name: 'greet', arguments: args });
  const initialized = await request('initialize', {
    protocolVersion: '2025-11-25',
    clientInfo: { name: 'capability-test', version: '0.0.0' },
    capabilities: {},
  });
  assert.equal(initialized.result.protocolVersion, '2025-11-25');
  send({ method: 'notifications/initialized' });
  const listed = await request('tools/list');
  assert.deepEqual(listed.result.tools.map((tool: { name: string }) => tool.name), ['greet']);
  assert.equal(listed.result.tools[0].annotations.readOnlyHint, true);

  const ok = await fetch(`${origin}/greet?name=%20Ada%20`, { signal: t.signal });
  const greeted = await call({ name: ' Ada ' });
  assert.equal(ok.status, 200);
  assert.deepEqual(await ok.json(), { message: 'Hello, Ada!' });
  assert.deepEqual(greeted.result.structuredContent, { message: 'Hello, Ada!' });

  for (const name of [' ', 'a'.repeat(101)]) {
    const bad = await fetch(`${origin}/greet?name=${encodeURIComponent(name)}`, { signal: t.signal });
    assert.equal(bad.status, 400);
    assert.deepEqual(await bad.json(), invalidName);
    const rejected = await call({ name });
    assert.equal(rejected.result.isError, true);
    assert.deepEqual(JSON.parse(rejected.result.content[0].text), invalidName);
  }
  assert.equal((await fetch(`${origin}/greet`, { signal: t.signal })).status, 400);
  assert.equal((await fetch(`${origin}/greet?name=A&name=B`, { signal: t.signal })).status, 400);
  for (const args of [{ name: 42 }, {}]) {
    const rejected = await call(args);
    assert.equal(rejected.result.isError, true);
    assert.match(rejected.result.content[0].text, /Invalid parameters for tool 'greet'/);
  }

  const exited = once(mcp.child, 'exit', { signal: t.signal });
  mcp.child.stdin.end();
  assert.deepEqual(await exited, [0, null]);
});
