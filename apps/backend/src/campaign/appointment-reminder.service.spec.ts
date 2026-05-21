import { AppointmentStatus, CampaignRecipientStatus, CampaignStatus, PreferredLanguage, ReminderType } from '../common/enums';
import { AppointmentReminderService } from './appointment-reminder.service';

const repo = () => ({
  find: jest.fn(),
  findOne: jest.fn(),
  findOneBy: jest.fn(),
  create: jest.fn((value) => value),
  save: jest.fn(async (value) => ({ id: value.id ?? 'saved-id', ...value })),
  increment: jest.fn(async () => undefined),
});

function appointment(overrides = {}) {
  return {
    id: 'appt-1',
    patientId: 'patient-1',
    doctorId: 'doctor-1',
    scheduledAt: new Date('2026-06-01T10:00:00.000Z'),
    status: AppointmentStatus.CONFIRMED,
    patient: {
      id: 'patient-1',
      firstName: 'Maya',
      lastName: 'Rao',
      phone: '+919999999999',
      preference: { preferredLanguage: PreferredLanguage.ENGLISH },
    },
    doctor: { id: 'doctor-1', name: 'Dr. Sen' },
    ...overrides,
  };
}

describe('AppointmentReminderService', () => {
  it('schedules initial reminders for appointments within the next 24 hours', async () => {
    const appointmentRepo = repo();
    const campaignRepo = repo();
    const recipientRepo = repo();
    const rejectionRepo = repo();
    appointmentRepo.find.mockResolvedValue([appointment()]);
    recipientRepo.findOne.mockResolvedValue(null);
    campaignRepo.save.mockResolvedValue({
      id: 'campaign-1',
      scriptContent: 'Reminder message',
    });
    const service = new AppointmentReminderService(
      appointmentRepo as any,
      campaignRepo as any,
      recipientRepo as any,
      rejectionRepo as any,
      { render: jest.fn(() => 'Reminder message') } as any,
      { send: jest.fn() } as any,
    );

    const result = await service.scheduleUpcomingReminders(new Date('2026-05-31T10:00:00.000Z'));

    expect(result).toHaveLength(1);
    expect(campaignRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        appointmentId: 'appt-1',
        status: CampaignStatus.SCHEDULED,
      }),
    );
    expect(recipientRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        appointmentId: 'appt-1',
        reminderType: ReminderType.INITIAL,
        status: CampaignRecipientStatus.PENDING,
      }),
    );
  });

  it('does not duplicate non-reschedule reminders for the same appointment', async () => {
    const appointmentRepo = repo();
    const campaignRepo = repo();
    const recipientRepo = repo();
    const rejectionRepo = repo();
    appointmentRepo.find.mockResolvedValue([appointment()]);
    recipientRepo.findOne.mockResolvedValue({ id: 'recipient-existing' });
    const service = new AppointmentReminderService(
      appointmentRepo as any,
      campaignRepo as any,
      recipientRepo as any,
      rejectionRepo as any,
      { render: jest.fn() } as any,
      { send: jest.fn() } as any,
    );

    const result = await service.scheduleUpcomingReminders(new Date('2026-05-31T10:00:00.000Z'));

    expect(result).toEqual([]);
    expect(campaignRepo.save).not.toHaveBeenCalled();
  });

  it('logs delivery rejections and increments campaign counters', async () => {
    const appointmentRepo = repo();
    const campaignRepo = repo();
    const recipientRepo = repo();
    const rejectionRepo = repo();
    recipientRepo.findOne.mockResolvedValue({
      id: 'recipient-1',
      campaignId: 'campaign-1',
      appointmentId: 'appt-1',
      status: CampaignRecipientStatus.PENDING,
    });
    campaignRepo.findOneBy.mockResolvedValue({
      id: 'campaign-1',
      completedCount: 1,
      targetCount: 1,
      status: CampaignStatus.RUNNING,
    });
    const service = new AppointmentReminderService(
      appointmentRepo as any,
      campaignRepo as any,
      recipientRepo as any,
      rejectionRepo as any,
      { render: jest.fn() } as any,
      { send: jest.fn() } as any,
    );

    const result = await service.logRejection('recipient-1', 'patient_declined', 'No longer needed');

    expect(result.status).toBe(CampaignRecipientStatus.REJECTED);
    expect(rejectionRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        reason: 'patient_declined',
        notes: 'No longer needed',
      }),
    );
    expect(campaignRepo.increment).toHaveBeenCalledWith({ id: 'campaign-1' }, 'rejectedCount', 1);
  });
});
