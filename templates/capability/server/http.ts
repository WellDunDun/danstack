import { createServer } from 'node:http';
import { Effect, Schema } from 'effect';
import { greetContract, invalidName } from '../src/greet-contract.ts';
import { greet } from './greet.server.ts';

const host = '127.0.0.1';
const port = Number(process.argv[2] ?? 4180);
const origin = `http://${host}`;
const decode = Schema.decodeUnknownEffect(greetContract.input);

const server = createServer((request, response) => {
  const url = URL.parse(request.url ?? '', origin);
  if (url?.pathname !== '/greet') {
    response.writeHead(404).end();
    return;
  }
  if (request.method !== 'GET') {
    response.writeHead(405, { allow: 'GET' }).end();
    return;
  }

  const names = url.searchParams.getAll('name');
  const program = decode({ name: names.length === 1 ? names[0] : undefined }).pipe(
    Effect.mapError(() => invalidName),
    Effect.flatMap(greet),
    Effect.match({ onFailure: error => [400, error] as const, onSuccess: output => [200, output] as const }),
  );
  const [status, body] = Effect.runSync(program);
  response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
});
server.listen(port, host, () => {
  const address = server.address();
  if (address && typeof address !== 'string') console.log(`${origin}:${address.port}`);
});
