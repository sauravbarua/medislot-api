import { z } from 'zod';

const name = z.string().trim().min(1).max(80);

export const updateProfileSchema = z
  .strictObject({
    firstName: name,
    lastName: name,
    phone: z
      .string()
      .trim()
      .regex(/^\+?[\d .-]{6,20}$/, 'must be a phone number')
      .nullable(),
    city: z.string().trim().min(1).max(80).nullable(),
  })
  .partial();

export type ProfileChanges = z.infer<typeof updateProfileSchema>;
