import { z } from 'zod';

export const intentSchema = z.object({
  intent: z.enum(['find_doctor', 'symptom', 'other']),
  specialty: z.string().max(80).optional(),
  city: z.string().max(80).optional(),
});

export type Intent = z.infer<typeof intentSchema>;
