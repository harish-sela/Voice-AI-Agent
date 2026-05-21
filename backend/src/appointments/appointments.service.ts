import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { appConfig, SupportedLanguage } from '../config/app-config';
import { PostgresService } from '../database/postgres.service';
import {
  Appointment,
  AvailabilityResult,
  BookAppointmentInput,
  CancelAppointmentInput,
  CheckAvailabilityInput,
  RescheduleAppointmentInput,
} from '../ai-orchestrator/interfaces/appointment.interfaces';

type AppointmentRow = {
  id: string;
  patient_id: string;
  doctor_id: string;
  start_time: Date;
  end_time: Date;
  status: Appointment['status'];
  reason: string | null;
  language: SupportedLanguage | null;
  created_at: Date;
  updated_at: Date;
};

const ACTIVE_STATUSES = ['booked', 'rescheduled'];

@Injectable()
export class AppointmentsService {
  constructor(private readonly postgres: PostgresService) {}

  async checkAvailability(input: CheckAvailabilityInput): Promise<AvailabilityResult> {
    const start = this.parseFutureStart(input.startTime, false);
    if (start.error) {
      return {
        available: false,
        doctorId: input.doctorId,
        startTime: input.startTime,
        reason: start.error,
        alternatives: await this.suggestAlternatives(input.doctorId, new Date()),
      };
    }

    const conflict = await this.findConflict(input.doctorId, start.value);
    if (conflict) {
      return {
        available: false,
        doctorId: input.doctorId,
        startTime: start.value.toISOString(),
        reason: 'requested_slot_conflicts_with_existing_appointment',
        conflictingAppointmentId: conflict.id,
        alternatives: await this.suggestAlternatives(input.doctorId, start.value),
      };
    }

    return {
      available: true,
      doctorId: input.doctorId,
      startTime: start.value.toISOString(),
      alternatives: await this.suggestAlternatives(input.doctorId, start.value),
    };
  }

  async bookAppointment(input: BookAppointmentInput): Promise<{ appointment?: Appointment; availability: AvailabilityResult }> {
    const start = this.parseFutureStart(input.startTime, true).value;
    const availability = await this.checkAvailability({
      doctorId: input.doctorId,
      startTime: start.toISOString(),
    });
    if (!availability.available) return { availability };

    const end = this.endFor(start);
    const id = randomUUID();

    const result = await this.postgres.query<AppointmentRow>(
      `
      INSERT INTO appointments (id, patient_id, doctor_id, start_time, end_time, status, reason, language)
      VALUES ($1, $2, $3, $4, $5, 'booked', $6, $7)
      RETURNING *
      `,
      [
        id,
        input.patientId,
        input.doctorId,
        start.toISOString(),
        end.toISOString(),
        input.reason ?? null,
        input.language ?? null,
      ],
    );

    return { appointment: this.mapRow(result.rows[0]), availability };
  }

  async cancelAppointment(input: CancelAppointmentInput): Promise<Appointment> {
    const existing = await this.findById(input.appointmentId);
    if (input.patientId && existing.patientId !== input.patientId) {
      throw new BadRequestException('Appointment does not belong to this patient.');
    }
    if (existing.status === 'cancelled') return existing;

    const result = await this.postgres.query<AppointmentRow>(
      `
      UPDATE appointments
      SET status = 'cancelled', reason = COALESCE($2, reason), updated_at = NOW()
      WHERE id = $1
      RETURNING *
      `,
      [input.appointmentId, input.reason ?? null],
    );
    return this.mapRow(result.rows[0]);
  }

  async rescheduleAppointment(
    input: RescheduleAppointmentInput,
  ): Promise<{ appointment?: Appointment; availability: AvailabilityResult }> {
    const existing = await this.findById(input.appointmentId);
    if (input.patientId && existing.patientId !== input.patientId) {
      throw new BadRequestException('Appointment does not belong to this patient.');
    }

    const start = this.parseFutureStart(input.newStartTime, true).value;
    const availability = await this.checkAvailability({
      doctorId: existing.doctorId,
      startTime: start.toISOString(),
    });
    if (!availability.available) return { availability };

    const result = await this.postgres.query<AppointmentRow>(
      `
      UPDATE appointments
      SET start_time = $2, end_time = $3, status = 'rescheduled', updated_at = NOW()
      WHERE id = $1
      RETURNING *
      `,
      [existing.id, start.toISOString(), this.endFor(start).toISOString()],
    );

    return { appointment: this.mapRow(result.rows[0]), availability };
  }

  async health() {
    return this.postgres.health();
  }

  async listUpcoming(): Promise<Appointment[]> {
    const result = await this.postgres.query<AppointmentRow>(
      `
      SELECT *
      FROM appointments
      WHERE status = ANY($1)
        AND start_time >= NOW()
      ORDER BY start_time ASC
      LIMIT 100
      `,
      [ACTIVE_STATUSES],
    );
    return result.rows.map((row) => this.mapRow(row));
  }

  async getAppointment(id: string): Promise<Appointment> {
    return this.findById(id);
  }

  private async findById(id: string): Promise<Appointment> {
    const result = await this.postgres.query<AppointmentRow>('SELECT * FROM appointments WHERE id = $1', [id]);
    if (!result.rows[0]) throw new NotFoundException('Appointment not found.');
    return this.mapRow(result.rows[0]);
  }

  private async findConflict(doctorId: string, start: Date): Promise<Appointment | null> {
    const result = await this.postgres.query<AppointmentRow>(
      `
      SELECT *
      FROM appointments
      WHERE doctor_id = $1
        AND status = ANY($2)
        AND start_time < $4
        AND end_time > $3
      ORDER BY start_time ASC
      LIMIT 1
      `,
      [doctorId, ACTIVE_STATUSES, start.toISOString(), this.endFor(start).toISOString()],
    );
    return result.rows[0] ? this.mapRow(result.rows[0]) : null;
  }

  private async suggestAlternatives(doctorId: string, near: Date): Promise<string[]> {
    const alternatives: string[] = [];
    const slotMs = appConfig.appointmentSlotMinutes * 60 * 1000;
    let cursor = new Date(Math.max(Date.now() + slotMs, near.getTime()));
    cursor = this.roundToNextSlot(cursor);

    for (let attempts = 0; attempts < 80 && alternatives.length < 5; attempts += 1) {
      if (this.isInsideWorkday(cursor) && !(await this.findConflict(doctorId, cursor))) {
        alternatives.push(cursor.toISOString());
      }
      cursor = new Date(cursor.getTime() + slotMs);
    }

    return alternatives;
  }

  private parseFutureStart(value: string, throwOnError: true): { value: Date; error?: never };
  private parseFutureStart(value: string, throwOnError: false): { value: Date; error?: string };
  private parseFutureStart(
    value: string,
    throwOnError: boolean,
  ): { value: Date; error?: string } {
    const start = new Date(value);
    let error: string | undefined;
    if (!value || Number.isNaN(start.getTime())) error = 'invalid_start_time';
    if (!error && start.getTime() <= Date.now()) error = 'past_times_are_not_allowed';
    if (!error && !this.isInsideWorkday(start)) error = 'requested_time_is_outside_working_hours';

    if (error && throwOnError) throw new BadRequestException(error);
    return { value: start, error };
  }

  private endFor(start: Date) {
    return new Date(start.getTime() + appConfig.appointmentSlotMinutes * 60 * 1000);
  }

  private roundToNextSlot(value: Date) {
    const slotMs = appConfig.appointmentSlotMinutes * 60 * 1000;
    return new Date(Math.ceil(value.getTime() / slotMs) * slotMs);
  }

  private isInsideWorkday(value: Date) {
    const hour = value.getHours();
    return hour >= appConfig.workdayStartHour && hour < appConfig.workdayEndHour;
  }

  private mapRow(row: AppointmentRow): Appointment {
    return {
      id: row.id,
      patientId: row.patient_id,
      doctorId: row.doctor_id,
      startTime: row.start_time.toISOString(),
      endTime: row.end_time.toISOString(),
      status: row.status,
      reason: row.reason ?? undefined,
      language: row.language ?? undefined,
      createdAt: row.created_at.toISOString(),
      updatedAt: row.updated_at.toISOString(),
    };
  }
}
