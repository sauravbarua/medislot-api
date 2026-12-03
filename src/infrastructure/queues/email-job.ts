interface Recipient {
  to: string;
  firstName: string;
  /** Queued but never sent, so unknown addresses follow the same path. */
  skip?: boolean;
}

export interface AppointmentDetails {
  doctorName: string;
  startsAt: string;
  clinicName: string;
  clinicAddress: string;
  url: string;
}

export type EmailJob = Recipient &
  (
    | { template: 'verification-code' | 'password-reset-code'; code: string }
    | { template: 'doctor-welcome'; url: string }
    | ({
        template:
          | 'appointment-confirmation'
          | 'appointment-cancellation'
          | 'appointment-reminder';
      } & AppointmentDetails)
  );
