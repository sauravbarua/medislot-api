import { z } from 'zod';

export const specialtySchema = z.strictObject({
  name: z.string().trim().min(1).max(80),
  slug: z
    .string()
    .max(80)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'must be a URL slug'),
  description: z.string().trim().min(1).max(500),
  synonyms: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
});

export type SpecialtyData = z.infer<typeof specialtySchema>;
