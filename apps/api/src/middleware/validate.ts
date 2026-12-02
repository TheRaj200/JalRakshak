import { validator } from 'hono/validator';
import type { z } from 'zod';
import { AppError } from '../lib/errors';

export const validate = <T extends z.ZodType>(schema: T) => validator('json', (value) => {
  const result = schema.safeParse(value);
  if (!result.success) throw new AppError(400, 'VALIDATION_ERROR', result.error.issues.map(i => i.message).join(' '));
  return result.data as z.infer<T>;
});
