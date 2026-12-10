import { Layer } from 'effect';
import { McpProtocol, McpServer, Tool, Toolkit } from 'effect/ai';
import { layer as stdio } from '@effect/platform-node-shared/NodeStdio';
import { runMain } from '@effect/platform-node-shared/NodeRuntime';
import { greetContract } from '../src/greet-contract.ts';
import { greet } from './greet.server.ts';

const tools = Toolkit.make(Tool.make(greetContract.name, {
  description: 'Return a greeting for a synthetic name.',
  parameters: greetContract.input,
  success: greetContract.output,
  failure: greetContract.error,
}).annotate(Tool.Readonly, true));

const registrations = McpServer.toolkit(tools).pipe(Layer.provide(tools.toLayer({ [greetContract.name]: greet })));
const server = McpServer.layerStdio({
  name: 'danstack-greeting',
  version: '0.0.0',
  protocols: [McpProtocol.v2025_11_25],
  registrations,
});

runMain(Layer.launch(Layer.provide(server, stdio)));
