import { Schema } from 'effect';

export const greetContract = {
  name: 'greet' as const,
  input: Schema.Struct({ name: Schema.String }),
  output: Schema.Struct({ message: Schema.String }),
  error: Schema.Struct({
    code: Schema.Literal('INVALID_NAME'),
    message: Schema.String,
  }),
};

export const invalidName: typeof greetContract.error.Type = {
  code: 'INVALID_NAME',
  message: 'Enter a name between 1 and 100 characters.',
};
