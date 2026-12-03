import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { asc, count, desc, eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { appointments, doctorProfiles, users } from '../../database/schema/index.js';

@Injectable()
export class DoctorAppointmentsService {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  async list(doctorUserId: string, page: number, pageSize: number) {
    const own = eq(doctorProfiles.userId, doctorUserId);
    const items = await this.db
      .select({
        id: appointments.id,
        startsAt: appointments.startsAt,
        endsAt: appointments.endsAt,
        status: appointments.status,
        patientNote: appointments.patientNote,
        patient: {
          firstName: users.firstName,
          lastName: users.lastName,
          phone: users.phone,
        },
      })
      .from(appointments)
      .innerJoin(doctorProfiles, eq(doctorProfiles.id, appointments.doctorProfileId))
      .innerJoin(users, eq(users.id, appointments.patientId))
      .where(own)
      .orderBy(desc(appointments.startsAt), asc(appointments.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize);
    const [{ total }] = await this.db
      .select({ total: count() })
      .from(appointments)
      .innerJoin(doctorProfiles, eq(doctorProfiles.id, appointments.doctorProfileId))
      .where(own);
    return { items, page, pageSize, total };
  }
}
