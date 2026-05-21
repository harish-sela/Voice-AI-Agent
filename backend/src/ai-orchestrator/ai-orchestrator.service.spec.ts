import { AiOrchestratorService } from './ai-orchestrator.service';

describe('AiOrchestratorService', () => {
  it('uses Whisper transcription before orchestrating audio requests', async () => {
    const memory = {
      getOrCreateSession: jest.fn().mockResolvedValue({
        sessionId: 'session-1',
        languagePreference: 'en',
        pendingIntent: null,
        patientContext: { patientId: 'patient-1' },
        conversationContext: [],
        updatedAt: new Date().toISOString(),
      }),
      appendMessage: jest.fn(),
      updateState: jest.fn(),
    };
    const openAi = {
      selectTools: jest.fn().mockResolvedValue({ toolCalls: [], rawText: '' }),
      finalResponse: jest.fn().mockResolvedValue('Your appointment request is being reviewed.'),
    };
    const tools = { execute: jest.fn() };
    const aiService = {
      transcribeAudio: jest.fn().mockResolvedValue({
        text: 'Book an appointment tomorrow',
        language: 'en',
        languageName: 'English',
        model: 'base',
        latencyMs: 15,
        segments: [],
      }),
      detectLanguage: jest.fn(),
      synthesizeSpeech: jest.fn().mockResolvedValue({
        audioUrl: 'http://localhost:8000/static/audio/test.mp3',
        contentType: 'audio/mpeg',
        language: 'en',
        latencyMs: 20,
      }),
    };
    const service = new AiOrchestratorService(
      memory as never,
      openAi as never,
      tools as never,
      aiService as never,
    );

    const result = await service.handleAudio({
      sessionId: 'session-1',
      audioBase64: Buffer.from('audio').toString('base64'),
      fileName: 'input.wav',
      contentType: 'audio/wav',
      patient: { patientId: 'patient-1' },
    });

    expect(aiService.transcribeAudio).toHaveBeenCalled();
    expect(openAi.selectTools).toHaveBeenCalledWith(
      'Book an appointment tomorrow',
      expect.objectContaining({ sessionId: 'session-1' }),
    );
    expect(result.transcript).toBe('Book an appointment tomorrow');
    expect(result.latency.sttLatencyMs).toBeGreaterThan(0);
  });
});
