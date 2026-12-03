import { DateTime } from 'luxon';
import type { AppointmentDetails, EmailJob } from '../queues/email-job.js';
import { type EmailBody, emailLayout } from './email-layout.js';

type Content = Omit<EmailBody, 'firstName'> & { subject: string };

function appointmentLines(details: AppointmentDetails, timeZone: string): string[] {
  const when = DateTime.fromISO(details.startsAt, { zone: timeZone })
    .setLocale('fr')
    .toFormat("cccc d LLLL yyyy 'à' HH:mm");
  return [
    `Médecin : ${details.doctorName}`,
    `Date : ${when}`,
    `Lieu : ${details.clinicName}, ${details.clinicAddress}`,
  ];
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
        paragraphs: [
          'Votre rendez-vous est confirmé.',
          ...appointmentLines(job, timeZone),
        ],
        button: { label: 'Annuler le rendez-vous', url: job.url, danger: true },
      };
    case 'appointment-cancellation':
      return {
        subject: 'Medislot : rendez-vous annulé',
        paragraphs: [
          'Votre rendez-vous a été annulé.',
          ...appointmentLines(job, timeZone),
        ],
        button: { label: 'Voir le rendez-vous', url: job.url },
      };
    case 'appointment-reminder':
      return {
        subject: 'Medislot : rappel de votre rendez-vous',
        paragraphs: [
          'Rappel de votre prochain rendez-vous.',
          ...appointmentLines(job, timeZone),
        ],
        button: { label: 'Voir le rendez-vous', url: job.url },
      };
  }
}

export function renderEmail(job: EmailJob, timeZone: string) {
  const { subject, ...body } = content(job, timeZone);
  return { subject, ...emailLayout({ firstName: job.firstName, ...body }) };
}
