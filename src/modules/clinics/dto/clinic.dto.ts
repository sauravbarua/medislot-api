import { z } from 'zod';

export const clinicSchema = z.strictObject({
  name: z.string().trim().min(1).max(120),
  address: z.string().trim().min(1).max(200),
  postalCode: z.string().regex(/^\d{5}$/, 'must be 5 digits'),
  city: z.string().trim().min(1).max(80),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[\d .-]{6,20}$/, 'must be a phone number'),
  isActive: z.boolean().default(true),
});

export type ClinicData = z.infer<typeof clinicSchema>;
