interface Recipient {
  to: string;
  firstName: string;
  /** Queued but never sent, so unknown addresses follow the same path. */
  skip?: boolean;
}

export interface AppointmentDetails {
  doctorName: string;
  startsAt: string;
  endsAt: string;
  clinicName: string;
  clinicAddress: string;
  url: string;
}

export type AppointmentTemplate =
  'appointment-confirmation' | 'appointment-cancellation' | 'appointment-reminder';

export type EmailJob = Recipient &
  (
    | { template: 'verification-code' | 'password-reset-code'; code: string }
    | { template: 'doctor-welcome'; url: string }
    | ({ template: AppointmentTemplate } & AppointmentDetails)
  );

/** Only the id is queued: the worker reads the appointment again before sending. */
export interface AppointmentEmailJob {
  template: AppointmentTemplate;
  appointmentId: string;
}
