import {
  userResponseSchema,
  type profilePatchSchema,
} from '@easyreading/shared';
import type { z } from 'zod';
import { request } from '@/lib/api';
export const updateProfile = (input: z.infer<typeof profilePatchSchema>) =>
  request('/me', userResponseSchema, undefined, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
