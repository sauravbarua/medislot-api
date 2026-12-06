import { describe, expect, it } from 'vitest';
import { renderEmail } from './email-templates.js';

const appointment = {
  to: 'patient@example.test',
  firstName: 'Alice',
  doctorName: 'Dr Camille Martin',
  startsAt: '2027-01-12T08:30:00.000Z',
  endsAt: '2027-01-12T09:00:00.000Z',
  clinicName: 'Clinique Test',
  clinicAddress: '1 rue de Paris',
  url: 'http://localhost:3000/patient/appointments/1',
};

describe('email templates', () => {
  it('writes the confirmation in French, in local time, with calendar and cancel links', () => {
    const email = renderEmail(
      { ...appointment, template: 'appointment-confirmation' },
      'Europe/Paris',
    );

    expect(email.subject).toBe('Medislot : rendez-vous confirmé');
    expect(email.text).toContain('Mardi 12 janvier 2027 à 09:30');
    expect(email.html).toContain('Votre rendez-vous est confirmé');
    expect(email.html).toContain('Ajouter à Google Agenda');
    expect(email.html).toContain('dates=20270112T083000Z%2F20270112T090000Z');
    expect(email.html).toContain('Annuler le rendez-vous</a>');
    expect(email.html).toContain(appointment.url);
  });

  it('offers no cancel link once the appointment is cancelled', () => {
    const email = renderEmail(
      { ...appointment, template: 'appointment-cancellation' },
      'Europe/Paris',
    );

    expect(email.html).toContain('Votre rendez-vous est annulé');
    expect(email.html).not.toContain('Annuler le rendez-vous');
    expect(email.html).not.toContain('Google Agenda');
  });

  it('keeps the reminder with the cancel link but without the calendar button', () => {
    const email = renderEmail(
      { ...appointment, template: 'appointment-reminder' },
      'Europe/Paris',
    );

    expect(email.html).toContain('Annuler le rendez-vous</a>');
    expect(email.html).not.toContain('Google Agenda');
  });

  it('uses the brand colour for the doctor welcome button', () => {
    const email = renderEmail(
      {
        template: 'doctor-welcome',
        to: 'doctor@example.test',
        firstName: 'Camille',
        url: 'http://localhost:3000/forgot-password',
      },
      'Europe/Paris',
    );

    expect(email.html).toContain('background:#107ACA');
  });

  it('escapes user text in HTML', () => {
    const email = renderEmail(
      {
        template: 'verification-code',
        to: 'x@example.test',
        firstName: '<script>',
        code: '123456',
      },
      'Europe/Paris',
    );

    expect(email.html).not.toContain('<script>');
    expect(email.html).toContain('&lt;script&gt;');
    expect(email.text).toContain('123456');
  });
});
