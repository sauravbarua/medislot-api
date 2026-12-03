import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, between, eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { AppError } from '../../common/errors/app-error.js';
import { ERROR_CODES } from '../../common/errors/error-codes.js';
import type { Executor } from '../../database/executor.js';
import {
  availabilityExceptions,
  availabilityRules,
  doctorProfiles,
} from '../../database/schema/index.js';
import { assertValidRule, assertValidTimeOff } from './rule-validation.js';
import type { TimeOff, WeeklyRule } from './slot-grid.js';

type Transaction = Parameters<Parameters<NodePgDatabase['transaction']>[0]>[0];

@Injectable()
export class AvailabilityService {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  async findProfileId(userId: string): Promise<string> {
    const [profile] = await this.db
      .select({ id: doctorProfiles.id })
      .from(doctorProfiles)
      .where(eq(doctorProfiles.userId, userId));
    if (!profile) throw this.notFound('Doctor not found');
    return profile.id;
  }

  // Callers inside a transaction must pass it, or they would take a second connection.
  listRules(doctorProfileId: string, executor: Executor = this.db) {
    return executor
      .select()
      .from(availabilityRules)
      .where(eq(availabilityRules.doctorProfileId, doctorProfileId));
  }

  listExceptions(
    doctorProfileId: string,
    from: string,
    to: string,
    executor: Executor = this.db,
  ) {
    return executor
      .select()
      .from(availabilityExceptions)
      .where(
        and(
          eq(availabilityExceptions.doctorProfileId, doctorProfileId),
          between(availabilityExceptions.date, from, to),
        ),
      );
  }

  addRule(doctorProfileId: string, rule: WeeklyRule) {
    return this.db.transaction(async (tx) => {
      await this.lockDoctor(tx, doctorProfileId);
      const existing = await this.listRules(doctorProfileId, tx);
      assertValidRule(rule, existing);

      const [created] = await tx
        .insert(availabilityRules)
        .values({ ...rule, doctorProfileId })
        .returning();
      return created;
    });
  }

  updateRule(doctorProfileId: string, ruleId: string, rule: WeeklyRule) {
    return this.db.transaction(async (tx) => {
      await this.lockDoctor(tx, doctorProfileId);
      const existing = await this.listRules(doctorProfileId, tx);
      if (!existing.some((item) => item.id === ruleId)) {
        throw this.notFound('Rule not found');
      }
      // A rule must not count as overlapping itself.
      assertValidRule(
        rule,
        existing.filter((item) => item.id !== ruleId),
      );

      const [updated] = await tx
        .update(availabilityRules)
        .set(rule)
        .where(eq(availabilityRules.id, ruleId))
        .returning();
      return updated;
    });
  }

  removeRule(doctorProfileId: string, ruleId: string) {
    return this.db.transaction(async (tx) => {
      await this.lockDoctor(tx, doctorProfileId);
      const removed = await tx
        .delete(availabilityRules)
        .where(
          and(
            eq(availabilityRules.id, ruleId),
            eq(availabilityRules.doctorProfileId, doctorProfileId),
          ),
        )
        .returning({ id: availabilityRules.id });
      if (removed.length === 0) throw this.notFound('Rule not found');
    });
  }

  addException(doctorProfileId: string, timeOff: TimeOff & { reason: string }) {
    assertValidTimeOff(timeOff);
    return this.db.transaction(async (tx) => {
      await this.lockDoctor(tx, doctorProfileId);
      const [created] = await tx
        .insert(availabilityExceptions)
        .values({ ...timeOff, doctorProfileId })
        .returning();
      return created;
    });
  }

  updateException(
    doctorProfileId: string,
    exceptionId: string,
    timeOff: TimeOff & { reason: string },
  ) {
    assertValidTimeOff(timeOff);
    return this.db.transaction(async (tx) => {
      await this.lockDoctor(tx, doctorProfileId);
      const [updated] = await tx
        .update(availabilityExceptions)
        .set(timeOff)
        .where(
          and(
            eq(availabilityExceptions.id, exceptionId),
            eq(availabilityExceptions.doctorProfileId, doctorProfileId),
          ),
        )
        .returning();
      if (!updated) throw this.notFound('Exception not found');
      return updated;
    });
  }

  removeException(doctorProfileId: string, exceptionId: string) {
    return this.db.transaction(async (tx) => {
      await this.lockDoctor(tx, doctorProfileId);
      const removed = await tx
        .delete(availabilityExceptions)
        .where(
          and(
            eq(availabilityExceptions.id, exceptionId),
            eq(availabilityExceptions.doctorProfileId, doctorProfileId),
          ),
        )
        .returning({ id: availabilityExceptions.id });
      if (removed.length === 0) throw this.notFound('Exception not found');
    });
  }

  // Booking takes FOR SHARE on this row, so no edit can slip between its check and insert.
  private async lockDoctor(tx: Transaction, doctorProfileId: string): Promise<void> {
    const rows = await tx
      .select({ id: doctorProfiles.id })
      .from(doctorProfiles)
      .where(eq(doctorProfiles.id, doctorProfileId))
      .for('update');
    if (rows.length === 0) throw this.notFound('Doctor not found');
  }

  private notFound(message: string): AppError {
    return new AppError(404, ERROR_CODES.NOT_FOUND, message);
  }
}
