import { BadRequestException } from '@nestjs/common';
import { AppointmentsService } from './appointments.service';

class FakePostgres {
  rows: any[] = [];

  async query(sql: string, values: unknown[] = []) {
    if (sql.includes('FROM appointments') && sql.includes('WHERE id = $1')) {
      return { rows: this.rows.filter((row) => row.id === values[0]) };
    }

    if (sql.includes('FROM appointments') && sql.includes('doctor_id = $1')) {
      const doctorId = values[0];
      const start = new Date(String(values[2]));
      const end = new Date(String(values[3]));
      return {
        rows: this.rows.filter(
          (row) =>
            row.doctor_id === doctorId &&
            ['booked', 'rescheduled'].includes(row.status) &&
            row.start_time < end &&
            row.end_time > start,
        ),
      };
    }

    if (sql.includes('INSERT INTO appointments')) {
      const now = new Date();
      const row = {
        id: values[0],
        patient_id: values[1],
        doctor_id: values[2],
        start_time: new Date(String(values[3])),
        end_time: new Date(String(values[4])),
        status: 'booked',
        reason: values[5] ?? null,
        language: values[6] ?? null,
        created_at: now,
        updated_at: now,
      };
      this.rows.push(row);
      return { rows: [row] };
    }

    if (sql.includes('UPDATE appointments')) {
      return { rows: [this.rows[0]] };
    }

    if (sql.includes('ORDER BY start_time ASC') && sql.includes('LIMIT 100')) {
      return { rows: this.rows };
    }

    return { rows: [] };
  }

  async health() {
    return { status: 'ok', latencyMs: 1 };
  }
}

describe('AppointmentsService', () => {
  let postgres: FakePostgres;
  let service: AppointmentsService;

  beforeEach(() => {
    postgres = new FakePostgres();
    service = new AppointmentsService(postgres as never);
  });

  it('rejects past booking times', async () => {
    await expect(
      service.bookAppointment({
        patientId: 'patient-1',
        doctorId: 'doctor-1',
        startTime: '2020-01-01T10:00:00.000Z',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('prevents double booking and suggests alternatives', async () => {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    tomorrow.setHours(10, 0, 0, 0);

    const first = await service.bookAppointment({
      patientId: 'patient-1',
      doctorId: 'doctor-1',
      startTime: tomorrow.toISOString(),
      language: 'en',
    });

    const second = await service.bookAppointment({
      patientId: 'patient-2',
      doctorId: 'doctor-1',
      startTime: tomorrow.toISOString(),
      language: 'hi',
    });

    expect(first.appointment?.id).toBeDefined();
    expect(second.appointment).toBeUndefined();
    expect(second.availability.available).toBe(false);
    expect(second.availability.alternatives.length).toBeGreaterThan(0);
  });

  it('lists upcoming persisted appointments', async () => {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    tomorrow.setHours(11, 0, 0, 0);

    await service.bookAppointment({
      patientId: 'patient-1',
      doctorId: 'doctor-2',
      startTime: tomorrow.toISOString(),
    });

    const upcoming = await service.listUpcoming();

    expect(upcoming).toHaveLength(1);
    expect(upcoming[0].doctorId).toBe('doctor-2');
  });
});
