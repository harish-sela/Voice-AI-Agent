import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import OpenAI from 'openai';
import { appConfig, SUPPORTED_LANGUAGES } from '../config/app-config';
import { SessionMemory } from './interfaces/session-memory.interfaces';
import { BackendToolCall, BackendToolResult } from './tool-executor.service';

const TOOL_DEFINITIONS = [
  {
    type: 'function',
    name: 'check_availability',
    description: 'Check whether a doctor has an appointment slot available.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        doctorId: { type: 'string' },
        startTime: { type: 'string', description: 'ISO-8601 appointment start time.' },
      },
      required: ['doctorId', 'startTime'],
    },
  },
  {
    type: 'function',
    name: 'book_appointment',
    description: 'Book an appointment after the patient provides the required details.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        patientId: { type: 'string' },
        doctorId: { type: 'string' },
        startTime: { type: 'string', description: 'ISO-8601 appointment start time.' },
        reason: { type: 'string' },
        language: { type: 'string', enum: Object.keys(SUPPORTED_LANGUAGES) },
      },
      required: ['patientId', 'doctorId', 'startTime'],
    },
  },
  {
    type: 'function',
    name: 'cancel_appointment',
    description: 'Cancel an existing appointment.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        appointmentId: { type: 'string' },
        patientId: { type: 'string' },
        reason: { type: 'string' },
      },
      required: ['appointmentId'],
    },
  },
  {
    type: 'function',
    name: 'reschedule_appointment',
    description: 'Move an existing appointment to a new future slot.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        appointmentId: { type: 'string' },
        patientId: { type: 'string' },
        newStartTime: { type: 'string', description: 'ISO-8601 appointment start time.' },
      },
      required: ['appointmentId', 'newStartTime'],
    },
  },
];

@Injectable()
export class OpenAiToolCallingService {
  private readonly logger = new Logger(OpenAiToolCallingService.name);

  private readonly client: OpenAI | null;

  constructor() {
    this.client = process.env.OPENAI_API_KEY ? new OpenAI() : null;
  }

  async selectTools(transcript: string, memory: SessionMemory): Promise<{ toolCalls: BackendToolCall[]; rawText: string }> {
    let response: unknown;

    try {
      response = await this.responsesCreate({
        model: appConfig.openAiModel,
        tools: TOOL_DEFINITIONS,
        tool_choice: 'auto',
        input: [
          {
            role: 'system',
            content: this.systemPrompt(),
          },
          {
            role: 'user',
            content: JSON.stringify({
              transcript,
              now: new Date().toISOString(),
              session: memory,
            }),
          },
        ],
      });
    } catch (error) {
      if (!this.isRecoverableOpenAiError(error)) throw error;

      this.logger.warn(
        `OpenAI unavailable during tool selection, using local fallback: ${this.errorMessage(error)}`,
      );

      return {
        toolCalls: [],
        rawText: 'local_fallback',
      };
    }

    return {
      toolCalls: this.extractToolCalls(response),
      rawText: this.extractText(response),
    };
  }

  async finalResponse(
    transcript: string,
    memory: SessionMemory,
    toolResults: BackendToolResult[],
  ): Promise<string> {
    let response: unknown;

    try {
      response = await this.responsesCreate({
        model: appConfig.openAiModel,
        input: [
          {
            role: 'system',
            content:
              'You are a multilingual healthcare voice assistant. Reply in the patient language, be concise, include appointment IDs and alternatives when relevant, and never invent tool results.',
          },
          {
            role: 'user',
            content: JSON.stringify({
              transcript,
              languagePreference: memory.languagePreference,
              patientContext: memory.patientContext,
              toolResults,
            }),
          },
        ],
      });
    } catch (error) {
      if (!this.isRecoverableOpenAiError(error)) throw error;

      this.logger.warn(
        `OpenAI unavailable during final response, using local fallback: ${this.errorMessage(error)}`,
      );

      return this.localFallbackResponse(transcript, memory, toolResults);
    }

    return this.extractText(response);
  }

  private async responsesCreate(payload: Record<string, unknown>) {
    if (!this.client) {
      throw new ServiceUnavailableException(
        'OPENAI_API_KEY is required for dynamic AI orchestration.',
      );
    }
    return this.client.responses.create(payload as never);
  }

  private extractToolCalls(response: unknown): BackendToolCall[] {
    const output = (response as { output?: unknown[] }).output ?? [];
    return output
      .filter((item): item is { type: string; call_id?: string; id?: string; name: BackendToolCall['name']; arguments: string } => {
        return typeof item === 'object' && item !== null && (item as { type?: string }).type === 'function_call';
      })
      .map((item) => ({
        callId: item.call_id ?? item.id ?? randomUUID(),
        name: item.name,
        arguments: JSON.parse(item.arguments || '{}') as Record<string, unknown>,
      }));
  }

  private extractText(response: unknown): string {
    const direct = (response as { output_text?: string }).output_text;
    if (direct) return direct;

    const output = (response as { output?: Array<{ content?: Array<{ text?: string }> }> }).output ?? [];
    return output.flatMap((item) => item.content ?? []).map((content) => content.text ?? '').join('').trim();
  }

  private isRecoverableOpenAiError(error: unknown) {
    const status = (error as { status?: number })?.status;
    const message = this.errorMessage(error).toLowerCase();

    return (
      status === 401 ||
      status === 429 ||
      status === 500 ||
      status === 503 ||
      message.includes('quota') ||
      message.includes('rate limit') ||
      message.includes('incorrect api key')
    );
  }

  private errorMessage(error: unknown) {
    return error instanceof Error ? error.message : String(error);
  }

  private localFallbackResponse(
    transcript: string,
    memory: SessionMemory,
    toolResults: BackendToolResult[],
  ) {
    const language = memory.languagePreference;
    const name = memory.patientContext.patientName ?? 'there';
    const lowerTranscript = transcript.toLowerCase();
    const wantsAppointment =
      lowerTranscript.includes('appointment') ||
      lowerTranscript.includes('book') ||
      lowerTranscript.includes('schedule') ||
      lowerTranscript.includes('reschedule') ||
      lowerTranscript.includes('cancel');

    if (toolResults.length > 0) {
      return `Hi ${name}, I processed the appointment request in local fallback mode. Result: ${JSON.stringify(
        toolResults.map((result) => result.output),
      )}`;
    }

    if (language === 'hi') {
      return 'OpenAI quota khatam ho gaya hai, isliye main local fallback mode mein hoon. Appointment book karne ke liye kripya doctor ID aur exact date/time bhejein.';
    }

    if (language === 'ta') {
      return 'OpenAI quota mudinthullathu, athanal local fallback mode-il irukkiren. Appointment book seiya doctor ID matrum exact date/time anuppavum.';
    }

    if (wantsAppointment) {
      return `Hi ${name}, OpenAI quota is unavailable right now, so I am running in local fallback mode. To book an appointment, please send the doctor ID and an exact date/time.`;
    }

    return `Hi ${name}, OpenAI quota is unavailable right now, so I am running in local fallback mode. I can still help verify the app wiring and service health.`;
  }

  private systemPrompt() {
    return [
      'You are the tool-selecting planner for a healthcare appointment assistant.',
      'Supported languages: English(en), Hindi(hi), Tamil(ta).',
      'Use tools when the user asks to book, cancel, reschedule, or check availability.',
      'Do not answer appointment availability or booking questions from memory.',
      'Ask no tool if required identifiers or times are missing; the final assistant will ask a clarification.',
      'Use ISO-8601 date-times. Reject past times by relying on backend tool results.',
    ].join(' ');
  }
}
