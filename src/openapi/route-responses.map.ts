import type { z } from 'zod';
import * as r from './responses.schema.js';

/** Success body of every route that returns one. */
export const ROUTE_RESPONSES = new Map<string, z.ZodType>(
  Object.entries({
    'GET /api/v1/health': r.health,
    'POST /api/v1/assistant/search': r.assistantAnswer,

    'POST /api/v1/auth/sign-up': r.message,
    'POST /api/v1/auth/resend-verification': r.message,
    'POST /api/v1/auth/forgot-password': r.message,
    'POST /api/v1/auth/login': r.session,
    'POST /api/v1/auth/google/start': r.redirect,
    'POST /api/v1/auth/google/callback': r.session,

    'GET /api/v1/me': r.profile,
    'PATCH /api/v1/me': r.profile,

    'GET /api/v1/specialties': r.specialtyList,
    'GET /api/v1/specialties/search': r.specialtyRefList,
    'GET /api/v1/clinics': r.publicClinicList,
    'GET /api/v1/cities': r.textList,
    'GET /api/v1/doctors': r.doctorPage,
    'GET /api/v1/doctors/:id': r.doctor,
    'GET /api/v1/doctors/:id/slots': r.textList,

    'POST /api/v1/appointments': r.appointment,
    'GET /api/v1/appointments': r.appointmentPage,
    'GET /api/v1/appointments/:id': r.appointment,
    'POST /api/v1/appointments/:id/cancel': r.appointment,

    'GET /api/v1/doctor/appointments': r.doctorAppointmentPage,
    'GET /api/v1/doctor/availability/rules': r.availabilityRuleList,
    'POST /api/v1/doctor/availability/rules': r.availabilityRule,
    'PUT /api/v1/doctor/availability/rules/:id': r.availabilityRule,
    'GET /api/v1/doctor/availability/exceptions': r.availabilityExceptionList,
    'POST /api/v1/doctor/availability/exceptions': r.availabilityException,
    'PUT /api/v1/doctor/availability/exceptions/:id': r.availabilityException,
    'PATCH /api/v1/doctor/profile': r.profile,
    'GET /api/v1/doctor/dashboard': r.doctorDashboard,

    'POST /api/v1/admin/doctors': r.created,
    'GET /api/v1/admin/doctors': r.adminDoctorPage,
    'GET /api/v1/admin/clinics': r.adminClinicPage,
    'POST /api/v1/admin/clinics': r.adminClinic,
    'PUT /api/v1/admin/clinics/:id': r.adminClinic,
    'POST /api/v1/admin/specialties': r.specialty,
    'PUT /api/v1/admin/specialties/:id': r.specialty,
    'GET /api/v1/admin/stats': r.adminStats,
  }),
);
