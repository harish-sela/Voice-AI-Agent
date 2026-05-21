import { Injectable } from '@nestjs/common';
import { SUPPORTED_LANGUAGES, SupportedLanguage } from '../config/app-config';
import { LatencyTracker } from '../latency/latency-tracker';
import { RedisMemoryService } from '../redis/redis-memory.service';
import { LanguageDetectionRequestDto, TranscriptionRequestDto, VoiceAudioRequestDto, VoiceTranscriptRequestDto } from './dto/voice-request.dto';
import { AiServiceClient } from './ai-service.client';
import { OpenAiToolCallingService } from './openai-tool-calling.service';
import { BackendToolName, BackendToolResult, ToolExecutorService } from './tool-executor.service';

export interface OrchestrationResponse {
  sessionId: string;
  transcript: string;
  language: SupportedLanguage;
  responseText: string;
  toolCalls: BackendToolName[];
  toolResults: unknown[];
  tts?: {
    audioUrl: string;
    contentType: string;
  };
  latency: ReturnType<LatencyTracker['summary']>;
}

@Injectable()
export class AiOrchestratorService {
  constructor(
    private readonly memory: RedisMemoryService,
    private readonly openAi: OpenAiToolCallingService,
    private readonly tools: ToolExecutorService,
    private readonly aiService: AiServiceClient,
  ) {}

  async handleTranscript(request: VoiceTranscriptRequestDto): Promise<OrchestrationResponse> {
    const tracker = new LatencyTracker();
    const detected = request.language
      ? undefined
      : await tracker.track('sttLatencyMs', () =>
          this.aiService.detectLanguage({
            text: request.transcript,
            fallbackLanguage: 'en',
          }),
        );
    if (detected) tracker.add('sttLatencyMs', detected.latencyMs);

    const language = this.normalizeLanguage(request.language ?? detected?.language);
    const memory = await this.memory.getOrCreateSession(
      request.sessionId,
      request.patient,
      language,
    );

    await this.memory.appendMessage(request.sessionId, {
      role: 'user',
      content: request.transcript,
      language,
      timestamp: new Date().toISOString(),
    });

    const selection = await tracker.track('llmLatencyMs', () =>
      this.openAi.selectTools(request.transcript, memory),
    );

    const toolResults: BackendToolResult[] = [];
    for (const call of selection.toolCalls) {
      toolResults.push(await tracker.track('dbLatencyMs', () => this.tools.execute(call)));
    }

    await this.memory.updateState(request.sessionId, {
      pendingIntent: selection.toolCalls[0]?.name ?? null,
      languagePreference: language,
      patientContext: request.patient,
    });

    const responseText = await tracker.track('llmLatencyMs', () =>
      this.openAi.finalResponse(request.transcript, memory, toolResults),
    );

    const tts = await tracker
      .track('ttsLatencyMs', () =>
        this.aiService.synthesizeSpeech(responseText, language),
      )
      .catch((error) => {
        console.warn(
          JSON.stringify({
            level: 'warn',
            message: 'tts_unavailable',
            sessionId: request.sessionId,
            error:
              error instanceof Error
                ? error.message
                : 'Text-to-speech unavailable',
          }),
        );
        return undefined;
      });
    if (tts) tracker.add('ttsLatencyMs', tts.latencyMs);

    await this.memory.appendMessage(request.sessionId, {
      role: 'assistant',
      content: responseText,
      language,
      timestamp: new Date().toISOString(),
    });

    const latency = tracker.summary();
    console.log(
      JSON.stringify({
        level: 'info',
        message: 'ai_request_finished',
        sessionId: request.sessionId,
        patientId: request.patient.patientId,
        language,
        toolCalls: selection.toolCalls.map((call) => call.name),
        latency,
      }),
    );

    return {
      sessionId: request.sessionId,
      transcript: request.transcript,
      language,
      responseText,
      toolCalls: selection.toolCalls.map((call) => call.name),
      toolResults,
      tts: tts
        ? {
            audioUrl: tts.audioUrl,
            contentType: tts.contentType,
          }
        : undefined,
      latency,
    };
  }

  async handleAudio(request: VoiceAudioRequestDto): Promise<OrchestrationResponse> {
    const tracker = new LatencyTracker();
    const transcription = await tracker.track('sttLatencyMs', () =>
      this.aiService.transcribeAudio({
        audioBase64: request.audioBase64,
        fileName: request.fileName,
        contentType: request.contentType,
        language: request.language,
      }),
    );
    tracker.add('sttLatencyMs', transcription.latencyMs);

    const result = await this.handleTranscript({
      sessionId: request.sessionId,
      transcript: transcription.text,
      language: transcription.language,
      patient: request.patient,
    });

    return {
      ...result,
      latency: {
        ...result.latency,
        sttLatencyMs: tracker.summary().sttLatencyMs,
        totalLatencyMs: result.latency.totalLatencyMs + tracker.summary().totalLatencyMs,
      },
    };
  }

  transcribe(request: TranscriptionRequestDto) {
    return this.aiService.transcribeAudio(request);
  }

  async detectLanguage(request: LanguageDetectionRequestDto) {
    return this.aiService.detectLanguage({
      text: request.text,
      fallbackLanguage: request.fallbackLanguage,
      minConfidence: request.minConfidence,
    });
  }

  private normalizeLanguage(language: SupportedLanguage | undefined): SupportedLanguage {
    return language && SUPPORTED_LANGUAGES[language] ? language : 'en';
  }
}
