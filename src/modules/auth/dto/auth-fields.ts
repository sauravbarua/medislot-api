import { z } from 'zod';

export const email = z.string().trim().toLowerCase().pipe(z.email());
export const otpCode = z.string().regex(/^\d{6}$/, 'must be 6 digits');
export const newPassword = z
  .string()
  .min(8)
  .refine((value) => Buffer.byteLength(value) <= 72, 'must be at most 72 bytes');
