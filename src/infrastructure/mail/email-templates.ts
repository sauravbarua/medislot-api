import { DateTime } from 'luxon';
import type { AppointmentDetails, EmailJob } from '../queues/email-job.js';
import { type AppointmentCard, type EmailBody, emailLayout } from './email-layout.js';

type Content = Omit<EmailBody, 'firstName'> & { subject: string };

const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

// A link that opens Google Calendar with the appointment filled in.
function calendarUrl(details: AppointmentDetails): string {
  const stamp = (iso: string) =>
    DateTime.fromISO(iso, { zone: 'utc' }).toFormat("yyyyLLdd'T'HHmmss'Z'");
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `Rendez-vous avec ${details.doctorName}`,
    dates: `${stamp(details.startsAt)}/${stamp(details.endsAt)}`,
    location: `${details.clinicName}, ${details.clinicAddress}`,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function appointmentCard(
  details: AppointmentDetails,
  timeZone: string,
  heading: string,
): AppointmentCard {
  const start = DateTime.fromISO(details.startsAt, { zone: timeZone }).setLocale('fr');
  return {
    heading,
    date: capitalize(start.toFormat('cccc d LLLL yyyy')),
    time: start.toFormat('HH:mm'),
    doctor: details.doctorName,
    place: `${details.clinicName}, ${details.clinicAddress}`,
    detailsUrl: details.url,
  };
}

function content(job: EmailJob, timeZone: string): Content {
  switch (job.template) {
    case 'verification-code':
      return {
        subject: 'Medislot : confirmez votre adresse e-mail',
        paragraphs: [
          `Votre code de vérification : ${job.code}`,
          'Ce code expire dans 10 minutes.',
        ],
      };
    case 'password-reset-code':
      return {
        subject: 'Medislot : réinitialisation du mot de passe',
        paragraphs: [
          `Votre code de réinitialisation : ${job.code}`,
          'Ce code expire dans 10 minutes. Si vous n’avez rien demandé, ignorez ce message.',
        ],
      };
    case 'doctor-welcome':
      return {
        subject: 'Bienvenue sur Medislot',
        paragraphs: [
          'Un compte médecin a été créé pour vous.',
          'Définissez votre mot de passe pour vous connecter.',
        ],
        button: { label: 'Définir mon mot de passe', url: job.url },
      };
    case 'appointment-confirmation':
      return {
        subject: 'Medislot : rendez-vous confirmé',
        paragraphs: [],
        card: {
          ...appointmentCard(job, timeZone, 'Votre rendez-vous est confirmé'),
          calendarUrl: calendarUrl(job),
          cancelUrl: job.url,
        },
      };
    case 'appointment-cancellation':
      return {
        subject: 'Medislot : rendez-vous annulé',
        paragraphs: [],
        card: appointmentCard(job, timeZone, 'Votre rendez-vous est annulé'),
      };
    case 'appointment-reminder':
      return {
        subject: 'Medislot : rappel de votre rendez-vous',
        paragraphs: [],
        card: {
          ...appointmentCard(job, timeZone, 'Rappel de votre rendez-vous'),
          cancelUrl: job.url,
        },
      };
  }
}

export function renderEmail(job: EmailJob, timeZone: string) {
  const { subject, ...body } = content(job, timeZone);
  return { subject, ...emailLayout({ firstName: job.firstName, ...body }) };
}
