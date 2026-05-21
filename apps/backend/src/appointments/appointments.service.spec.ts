import { NotFoundException } from '@nestjs/common';
import { AppointmentStatus } from '../common/enums';
import { AppointmentsService } from './appointments.service';

const repo = () => ({
  create: jest.fn((value) => value),
  save: jest.fn(async (value) => ({ id: value.id ?? 'appt-1', ...value })),
  find: jest.fn(),
  findOne: jest.fn(),
  findOneBy: jest.fn(),
  remove: jest.fn(async (value) => value),
});

describe('AppointmentsService', () => {
  it('creates a pending web appointment', async () => {
    const mockRepo = repo();
    const service = new AppointmentsService(mockRepo as any);

    const result = await service.create({
      customerName: 'Anaya',
      scheduledAt: '2026-06-01T10:00:00.000Z',
    });

    expect(mockRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        status: AppointmentStatus.PENDING,
        source: 'web',
        notes: 'Created for Anaya',
      }),
    );
    expect(result.id).toBe('appt-1');
  });

  it('throws when an appointment cannot be found', async () => {
    const mockRepo = repo();
    mockRepo.findOneBy.mockResolvedValue(null);
    const service = new AppointmentsService(mockRepo as any);

    await expect(service.findOne('missing')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('marks appointment cancelled with a reason', async () => {
    const mockRepo = repo();
    mockRepo.findOneBy.mockResolvedValue({
      id: 'appt-1',
      status: AppointmentStatus.CONFIRMED,
    });
    const service = new AppointmentsService(mockRepo as any);

    const result = await service.cancelAppointment({
      appointmentId: 'appt-1',
      reason: 'Patient unavailable',
    });

    expect(result.status).toBe(AppointmentStatus.CANCELLED);
    expect(result.cancelReason).toBe('Patient unavailable');
  });

  it('reschedules appointment to a new time', async () => {
    const mockRepo = repo();
    mockRepo.findOneBy.mockResolvedValue({
      id: 'appt-1',
      scheduledAt: new Date('2026-06-01T10:00:00.000Z'),
      status: AppointmentStatus.CONFIRMED,
    });
    const service = new AppointmentsService(mockRepo as any);

    const result = await service.rescheduleAppointment({
      appointmentId: 'appt-1',
      newStartTime: '2026-06-02T11:30:00.000Z',
    });

    expect(result.status).toBe(AppointmentStatus.RESCHEDULED);
    expect(result.scheduledAt.toISOString()).toBe('2026-06-02T11:30:00.000Z');
  });
});
