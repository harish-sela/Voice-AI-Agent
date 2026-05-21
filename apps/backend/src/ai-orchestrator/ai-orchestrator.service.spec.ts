import { AiOrchestratorService } from './ai-orchestrator.service';
import { ToolExecutorService } from './tool-executor.service';

describe('AiOrchestratorService', () => {
  it('runs LLM tool selection, executes tools, and returns final response', async () => {
    const toolExecutor = {
      execute: jest.fn(async (call) => ({
        tool: call.tool,
        result: { available: true },
      })),
    };
    const latencyLogger = { log: jest.fn() };
    const service = new AiOrchestratorService(
      toolExecutor as unknown as ToolExecutorService,
      latencyLogger as any,
    );

    jest.spyOn(service as any, 'callLlmForToolSelection').mockResolvedValue({
      tool_calls: [
        {
          tool: 'checkAvailability',
          args: { doctorId: 'doctor-1', startTime: '2026-06-01T10:00:00.000Z' },
        },
      ],
      reasoning: 'Need to verify doctor availability.',
      response: '',
    });
    jest.spyOn(service as any, 'callLlmForFinalResponse').mockResolvedValue(
      'The doctor is available at that time.',
    );

    const result = await service.orchestrate('Book an appointment', {
      sessionId: 'session-1',
      seq: 1,
    });

    expect(toolExecutor.execute).toHaveBeenCalledWith({
      tool: 'checkAvailability',
      args: { doctorId: 'doctor-1', startTime: '2026-06-01T10:00:00.000Z' },
    });
    expect(result.response).toBe('The doctor is available at that time.');
    expect(result.tool_results).toEqual([
      {
        tool: 'checkAvailability',
        result: { available: true },
      },
    ]);
    expect(result.latency).toEqual(
      expect.objectContaining({
        llmReasoningLatencyMs: expect.any(Number),
        databaseLatencyMs: expect.any(Number),
        totalResponseLatencyMs: expect.any(Number),
      }),
    );
    expect(latencyLogger.log).toHaveBeenCalledTimes(4);
  });

  it('routes legacy tasks through orchestrate', async () => {
    const service = new AiOrchestratorService({ execute: jest.fn() } as any, { log: jest.fn() } as any);
    jest.spyOn(service, 'orchestrate').mockResolvedValue({ response: 'ok' });

    await expect(
      service.routeToService({ userMessage: 'hello', context: { sessionId: 'session-1' } }),
    ).resolves.toEqual({ response: 'ok' });
  });
});
