import { Injectable } from '@nestjs/common';
import { appConfig, SupportedLanguage } from '../config/app-config';

export interface TextToSpeechResult {
  audioUrl: string;
  contentType: string;
  language: SupportedLanguage;
  latencyMs: number;
}

export interface TranscriptionResult {
  text: string;
  language: SupportedLanguage;
  languageName: string;
  durationSeconds?: number;
  model: string;
  latencyMs: number;
  segments: Array<{
    id: number;
    startSeconds: number;
    endSeconds: number;
    text: string;
  }>;
}

export interface LanguageDetectionResult {
  language: SupportedLanguage;
  languageName: string;
  confidence: number;
  isReliable: boolean;
  fallbackUsed: boolean;
  latencyMs: number;
}

@Injectable()
export class AiServiceClient {
  async transcribeAudio(input: {
    audioBase64: string;
    fileName?: string;
    contentType?: string;
    language?: SupportedLanguage;
  }): Promise<TranscriptionResult> {
    const formData = new FormData();
    const bytes = Buffer.from(input.audioBase64, 'base64');
    const contentType = input.contentType ?? 'audio/wav';
    const fileName = input.fileName ?? 'audio.wav';

    formData.append('file', new Blob([bytes], { type: contentType }), fileName);
    if (input.language) formData.append('language', input.language);

    const response = await fetch(`${appConfig.aiServiceUrl}/api/v1/stt/whisper`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      throw new Error(
        `AI transcription service failed with ${response.status}: ${await this.errorMessage(response)}`,
      );
    }

    const payload = (await response.json()) as {
      text: string;
      language: SupportedLanguage;
      language_name: string;
      duration_seconds?: number;
      model: string;
      latency_ms: number;
      segments: Array<{
        id: number;
        start_seconds: number;
        end_seconds: number;
        text: string;
      }>;
    };

    return {
      text: payload.text,
      language: payload.language,
      languageName: payload.language_name,
      durationSeconds: payload.duration_seconds,
      model: payload.model,
      latencyMs: payload.latency_ms,
      segments: payload.segments.map((segment) => ({
        id: segment.id,
        startSeconds: segment.start_seconds,
        endSeconds: segment.end_seconds,
        text: segment.text,
      })),
    };
  }

  async detectLanguage(input: {
    text: string;
    fallbackLanguage?: SupportedLanguage;
    minConfidence?: number;
  }): Promise<LanguageDetectionResult> {
    const response = await fetch(`${appConfig.aiServiceUrl}/api/v1/language/detect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: input.text,
        fallback_language: input.fallbackLanguage ?? 'en',
        min_confidence: input.minConfidence,
      }),
    });

    if (!response.ok) {
      throw new Error(
        `AI language service failed with ${response.status}: ${await this.errorMessage(response)}`,
      );
    }

    const payload = (await response.json()) as {
      language: SupportedLanguage;
      language_name: string;
      confidence: number;
      is_reliable: boolean;
      fallback_used: boolean;
      latency_ms: number;
    };

    return {
      language: payload.language,
      languageName: payload.language_name,
      confidence: payload.confidence,
      isReliable: payload.is_reliable,
      fallbackUsed: payload.fallback_used,
      latencyMs: payload.latency_ms,
    };
  }

  async synthesizeSpeech(text: string, language: SupportedLanguage): Promise<TextToSpeechResult> {
    const response = await fetch(`${appConfig.aiServiceUrl}/api/v1/tts/synthesize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, language }),
    });

    if (!response.ok) {
      throw new Error(
        `AI TTS service failed with ${response.status}: ${await this.errorMessage(response)}`,
      );
    }

    const payload = (await response.json()) as {
      audio_url: string;
      content_type: string;
      language: SupportedLanguage;
      latency_ms: number;
    };

    return {
      audioUrl: `${appConfig.aiServiceUrl}${payload.audio_url}`,
      contentType: payload.content_type,
      language: payload.language,
      latencyMs: payload.latency_ms,
    };
  }

  async health() {
    const started = performance.now();
    try {
      const response = await fetch(`${appConfig.aiServiceUrl}/health`);
      return {
        status: response.ok ? 'ok' : 'unavailable',
        latencyMs: Math.round(performance.now() - started),
      };
    } catch (error) {
      return {
        status: 'unavailable',
        latencyMs: Math.round(performance.now() - started),
        error: error instanceof Error ? error.message : 'AI service unavailable',
      };
    }
  }

  private async errorMessage(response: Response) {
    try {
      const payload = (await response.json()) as {
        error?: { message?: string };
        detail?: string;
      };

      return payload.error?.message ?? payload.detail ?? response.statusText;
    } catch {
      return response.statusText;
    }
  }
}
