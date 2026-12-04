import { z } from 'zod';
import { appointmentStatus, userRole } from '../database/schema/index.js';

const id = z.uuid();
const dateTime = z.iso.datetime();
const text = z.string();
const nullableText = z.string().nullable();
const total = z.number().int();

const page = <T extends z.ZodType>(item: T) =>
  z.object({ items: z.array(item), page: total, pageSize: total, total });

export const message = z.object({ message: text });
export const created = z.object({ id });
export const redirect = z.object({ url: text });
export const health = z.object({
  status: z.literal('ok'),
  database: z.literal('up'),
  redis: z.literal('up'),
});
export const textList = z.array(text);

const specialtyRef = z.object({ id, name: text, slug: text });
export const specialtyRefList = z.array(specialtyRef);
export const specialty = z.object({
  id,
  name: text,
  slug: text,
  description: text,
  synonyms: textList,
  imageUrl: nullableText,
});
export const specialtyList = z.array(specialty);

const address = {
  name: text,
  address: text,
  postalCode: text,
  city: text,
  phone: text,
};
const clinicRef = z.object({ id, ...address });
const publicClinic = z.object({ id, ...address, imageUrl: nullableText });
export const publicClinicList = z.array(publicClinic);
export const adminClinic = z.object({
  id,
  ...address,
  isActive: z.boolean(),
  imageUrl: nullableText,
});
export const adminClinicPage = page(adminClinic);

const doctorDetails = {
  bio: nullableText,
  yearsOfExperience: total,
  languages: textList,
  specialty: specialtyRef,
  clinic: clinicRef,
};
export const doctor = z.object({
  id,
  firstName: text,
  lastName: text,
  imageUrl: nullableText,
  ...doctorDetails,
});
export const doctorPage = page(doctor);

export const adminDoctorPage = page(
  z.object({
    id,
    email: text,
    firstName: text,
    lastName: text,
    isActive: z.boolean(),
    specialty: z.object({ id, name: text }),
    clinic: z.object({ id, name: text, city: text }),
  }),
);

const role = z.enum(userRole.enumValues);

export const session = z.object({
  user: z.object({
    id,
    email: text,
    role,
    firstName: text,
    lastName: text,
    doctorProfileId: id.optional(),
  }),
});

export const profile = z.object({
  id,
  email: text,
  role,
  firstName: text,
  lastName: text,
  phone: nullableText,
  city: nullableText,
  imageUrl: nullableText,
  emailVerifiedAt: dateTime.nullable(),
  createdAt: dateTime,
  updatedAt: dateTime,
  // Present for doctors only.
  doctorProfile: z
    .object({ id, isActive: z.boolean(), ...doctorDetails })
    .nullable()
    .optional(),
});

const status = z.enum(appointmentStatus.enumValues);
const visit = {
  id,
  startsAt: dateTime,
  endsAt: dateTime,
  status,
  patientNote: nullableText,
};

export const appointment = z.object({
  ...visit,
  cancelledAt: dateTime.nullable(),
  createdAt: dateTime,
  cancellableUntil: dateTime,
  doctor: z.object({ id, firstName: text, lastName: text }),
  specialty: z.object({ name: text, slug: text }),
  clinic: z.object(address),
});
export const appointmentPage = page(appointment);

export const doctorAppointmentPage = page(
  z.object({
    ...visit,
    patient: z.object({ firstName: text, lastName: text, phone: nullableText }),
  }),
);

export const availabilityRule = z.object({
  id,
  weekday: z.number().int(),
  startTime: text,
  endTime: text,
});
export const availabilityRuleList = z.array(availabilityRule);

export const availabilityException = z.object({
  id,
  date: z.iso.date(),
  startTime: nullableText,
  endTime: nullableText,
  reason: text,
});
export const availabilityExceptionList = z.array(availabilityException);

const perDay = z.array(z.object({ date: z.iso.date(), count: total }));

export const doctorDashboard = z.object({
  kpis: z.object({
    today: total,
    upcoming: total,
    completedLast30Days: total,
    cancelledLast30Days: total,
  }),
  appointmentsPerDay: perDay,
});

export const adminStats = z.object({
  usersByRole: z.object({ PATIENT: total, DOCTOR: total, ADMIN: total }),
  appointmentsByStatus: z.object({
    CONFIRMED: total,
    COMPLETED: total,
    CANCELLED: total,
  }),
  appointmentsPerDay: perDay,
  topSpecialties: z.array(z.object({ id, name: text, appointments: total })),
  perClinic: z.array(z.object({ id, name: text, city: text, appointments: total })),
});

export const assistantAnswer = z.object({
  kind: z.enum([
    'RESULTS',
    'ASK_CITY',
    'ASK_SPECIALTY',
    'NO_RESULTS',
    'UNKNOWN_CITY',
    'REFUSAL_SYMPTOM',
    'EMERGENCY',
    'OUT_OF_SCOPE',
    'UNAVAILABLE',
  ]),
  reply: text,
  filters: z.object({ specialty: text.optional(), city: text.optional() }),
  doctors: z.array(doctor),
  searchUrl: text,
  suggestions: textList.optional(),
});
