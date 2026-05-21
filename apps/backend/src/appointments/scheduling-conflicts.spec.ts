import { AppointmentsService } from './appointments.service';

const repo = () => ({
  create: jest.fn((value) => value),
  save: jest.fn(async (value) => value),
  find: jest.fn(),
  findOne: jest.fn(),
  findOneBy: jest.fn(),
  remove: jest.fn(),
});

describe('Scheduling conflicts', () => {
  it('reports unavailable when a doctor has an appointment inside the 30 minute slot', async () => {
    const mockRepo = repo();
    mockRepo.findOne.mockResolvedValue({
      doctorId: 'doctor-1',
      scheduledAt: new Date('2026-06-01T10:15:00.000Z'),
    });
    const service = new AppointmentsService(mockRepo as any);

    const result = await service.checkDoctorAvailability({
      doctorId: 'doctor-1',
      startTime: '2026-06-01T10:00:00.000Z',
    });

    expect(result.available).toBe(false);
  });

  it('reports available when the next appointment starts after the checked slot', async () => {
    const mockRepo = repo();
    mockRepo.findOne.mockResolvedValue(null);
    const service = new AppointmentsService(mockRepo as any);

    const result = await service.checkDoctorAvailability({
      doctorId: 'doctor-1',
      startTime: '2026-06-01T10:00:00.000Z',
    });

    expect(result.available).toBe(true);
  });

  it('books confirmed voice appointment when a slot is accepted', async () => {
    const mockRepo = repo();
    mockRepo.save.mockImplementation(async (value) => ({ id: 'appt-1', ...value }));
    const service = new AppointmentsService(mockRepo as any);

    const result = await service.bookAppointment({
      patientId: 'patient-1',
      doctorId: 'doctor-1',
      startTime: '2026-06-01T10:00:00.000Z',
      type: 'voice',
    });

    expect(result.id).toBe('appt-1');
    expect(result.patientId).toBe('patient-1');
    expect(result.doctorId).toBe('doctor-1');
    expect(result.source).toBe('voice');
  });
});
