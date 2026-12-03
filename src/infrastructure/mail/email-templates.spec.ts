import { describe, expect, it } from 'vitest';
import { renderEmail } from './email-templates.js';

const appointment = {
  to: 'patient@example.test',
  firstName: 'Alice',
  doctorName: 'Dr Camille Martin',
  startsAt: '2027-01-12T08:30:00.000Z',
  clinicName: 'Clinique Test',
  clinicAddress: '1 rue de Paris',
  url: 'http://localhost:3000/patient/appointments/1',
};

describe('email templates', () => {
  it('writes the confirmation in French, in local time, with a cancel button', () => {
    const email = renderEmail(
      { ...appointment, template: 'appointment-confirmation' },
      'Europe/Paris',
    );

    expect(email.subject).toBe('Medislot : rendez-vous confirmé');
    expect(email.text).toContain('mardi 12 janvier 2027 à 09:30');
    expect(email.html).toContain('Annuler le rendez-vous</a>');
    expect(email.html).toContain(appointment.url);
    expect(email.html).toContain('background:#b91c1c');
  });

  it('keeps other buttons in the brand colour', () => {
    const email = renderEmail(
      { ...appointment, template: 'appointment-reminder' },
      'Europe/Paris',
    );

    expect(email.html).toContain('background:#0f766e');
    expect(email.html).not.toContain('#b91c1c');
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
