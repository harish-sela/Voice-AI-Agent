import { ToolExecutorService } from './tool-executor.service';

describe('ToolExecutorService', () => {
  it('dispatches checkAvailability to appointments service', async () => {
    const appointments = {
      checkDoctorAvailability: jest.fn(async () => ({ available: true })),
    };
    const service = new ToolExecutorService(appointments as any);

    const result = await service.execute({
      tool: 'checkAvailability',
      args: { doctorId: 'doctor-1', startTime: '2026-06-01T10:00:00.000Z' },
    });

    expect(result).toEqual({ tool: 'checkAvailability', result: { available: true } });
    expect(appointments.checkDoctorAvailability).toHaveBeenCalledWith({
      doctorId: 'doctor-1',
      startTime: '2026-06-01T10:00:00.000Z',
    });
  });

  it('throws for unknown tool names', async () => {
    const service = new ToolExecutorService({} as any);

    await expect(
      service.execute({ tool: 'unknown' as any, args: {} }),
    ).rejects.toThrow('Unknown tool');
  });
});
