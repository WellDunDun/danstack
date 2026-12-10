import { Effect } from 'effect';
import { greeting } from '../src/domain.ts';
import { greetContract, invalidName } from '../src/greet-contract.ts';

export function greet(
  input: typeof greetContract.input.Type,
): Effect.Effect<typeof greetContract.output.Type, typeof greetContract.error.Type> {
  const name = input.name.trim();
  if (name.length < 1 || name.length > 100) return Effect.fail(invalidName);
  return greeting(name).pipe(Effect.map(message => ({ message })));
}
