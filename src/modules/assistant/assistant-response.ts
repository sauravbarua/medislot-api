import type { PublicDoctorsService } from '../doctors/public-doctors.service.js';

export type AssistantKind =
  | 'RESULTS'
  | 'ASK_CITY'
  | 'ASK_SPECIALTY'
  | 'NO_RESULTS'
  | 'UNKNOWN_CITY'
  | 'REFUSAL_SYMPTOM'
  | 'EMERGENCY'
  | 'OUT_OF_SCOPE'
  | 'UNAVAILABLE';

export interface AssistantFilters {
  specialty?: string;
  city?: string;
}

export interface AssistantResponse {
  kind: AssistantKind;
  reply: string;
  filters: AssistantFilters;
  doctors: Awaited<ReturnType<PublicDoctorsService['search']>>['items'];
  searchUrl: string;
  suggestions?: string[];
}
