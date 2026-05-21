import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';

import Redis from 'ioredis';

import { getEnv, SupportedLanguage } from '../config/app-config';

import { PatientContextDto } from '../ai-orchestrator/dto/voice-request.dto';

import {
  ConversationMessage,
  PendingIntent,
  SessionMemory,
} from '../ai-orchestrator/interfaces/session-memory.interfaces';

const SESSION_TTL_SECONDS = 60 * 60 * 6;

@Injectable()
export class RedisMemoryService
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(RedisMemoryService.name);

  private redis: Redis;

  private readonly fallbackSessions = new Map<
    string,
    { expiresAt: number; memory: SessionMemory }
  >();

  private redisUnavailableUntil = 0;

  constructor() {
    this.redis = this.createRedisClient();

    this.registerRedisEvents();
  }

  private createRedisClient() {
    return new Redis({
      host: getEnv('REDIS_HOST', '127.0.0.1'),

      port: Number(getEnv('REDIS_PORT', '6379')),

      password: getEnv('REDIS_PASSWORD', 'change_me_redis') || undefined,

      lazyConnect: true,

      enableOfflineQueue: false,

      maxRetriesPerRequest: 1,

      connectTimeout: 10000,

      retryStrategy: () => null,

      reconnectOnError: (err) => {
        this.logger.error(
          `Redis reconnectOnError: ${err.message}`,
        );

        return false;
      },
    });
  }

  async onModuleInit() {
    try {
      await this.ensureConnected();
    } catch (error) {
      this.logger.warn(
        `Redis unavailable, using in-memory session fallback: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
    }
  }

  async onModuleDestroy() {
    this.logger.log('Disconnecting Redis...');

    if (this.redis.status === 'ready') {
      try {
        await this.redis.quit();
        return;
      } catch (error) {
        this.logger.warn(
          `Redis quit failed, forcing disconnect: ${
            error instanceof Error ? error.message : 'Unknown error'
          }`,
        );
      }
    }

    this.redis.disconnect();
  }

  private registerRedisEvents() {
    this.redis.removeAllListeners();

    this.redis.on('connect', () => {
      this.logger.log('Redis connected');
    });

    this.redis.on('ready', () => {
      this.logger.log('Redis ready');
    });

    this.redis.on('reconnecting', () => {
      this.logger.warn('Redis reconnecting...');
    });

    this.redis.on('close', () => {
      this.logger.warn('Redis connection closed');
    });

    this.redis.on('end', () => {
      this.logger.warn('Redis connection ended');
    });

    this.redis.on('error', (error) => {
      this.logger.error(
        `Redis error: ${error.message}`,
      );
    });
  }

  async getOrCreateSession(
    sessionId: string,
    patientContext: PatientContextDto,
    language: SupportedLanguage,
  ): Promise<SessionMemory> {
    const existing = await this.getSession(sessionId);

    if (existing) {
      return {
        ...existing,
        patientContext: {
          ...existing.patientContext,
          ...patientContext,
        },
        languagePreference:
          language ?? existing.languagePreference,
      };
    }

    const created: SessionMemory = {
      sessionId,

      languagePreference: language,

      pendingIntent: null,

      patientContext,

      conversationContext: [],

      updatedAt: new Date().toISOString(),
    };

    await this.saveSession(created);

    return created;
  }

  async getSession(
    sessionId: string,
  ): Promise<SessionMemory | null> {
    try {
      await this.ensureConnected();

      const value = await this.redis.get(
        this.key(sessionId),
      );

      return value
        ? (JSON.parse(value) as SessionMemory)
        : null;
    } catch (error) {
      this.logger.error(
        `Failed to get session: ${
          error instanceof Error
            ? error.message
            : 'Unknown error'
        }`,
      );

      return this.getFallbackSession(sessionId);
    }
  }

  async saveSession(memory: SessionMemory) {
    try {
      await this.ensureConnected();

      await this.redis.setex(
        this.key(memory.sessionId),

        SESSION_TTL_SECONDS,

        JSON.stringify({
          ...memory,
          updatedAt: new Date().toISOString(),
        }),
      );
    } catch (error) {
      this.logger.error(
        `Failed to save session: ${
          error instanceof Error
            ? error.message
            : 'Unknown error'
        }`,
      );

      this.saveFallbackSession(memory);
    }
  }

  async appendMessage(
    sessionId: string,
    message: ConversationMessage,
  ) {
    const memory = await this.getSession(sessionId);

    if (!memory) return;

    memory.conversationContext = [
      ...memory.conversationContext,
      message,
    ].slice(-12);

    await this.saveSession(memory);
  }

  async updateState(
    sessionId: string,
    updates: {
      pendingIntent?: PendingIntent;

      languagePreference?: SupportedLanguage;

      patientContext?: PatientContextDto;
    },
  ) {
    const memory = await this.getSession(sessionId);

    if (!memory) return;

    await this.saveSession({
      ...memory,

      ...updates,

      patientContext: {
        ...memory.patientContext,
        ...updates.patientContext,
      },
    });
  }

  async health() {
    const started = performance.now();

    try {
      await this.ensureConnected();

      const pong = await this.redis.ping();

      return {
        status: pong === 'PONG' ? 'ok' : 'unavailable',

        latencyMs: Math.round(
          performance.now() - started,
        ),
      };
    } catch (error) {
      return {
        status: 'unavailable',

        latencyMs: Math.round(
          performance.now() - started,
        ),

        error:
          error instanceof Error
            ? error.message
            : 'Redis unavailable',
      };
    }
  }

  private key(sessionId: string) {
    return `voice-ai:session:${sessionId}`;
  }

  private getFallbackSession(
    sessionId: string,
  ): SessionMemory | null {
    const entry = this.fallbackSessions.get(sessionId);

    if (!entry) return null;

    if (entry.expiresAt <= Date.now()) {
      this.fallbackSessions.delete(sessionId);
      return null;
    }

    return entry.memory;
  }

  private saveFallbackSession(memory: SessionMemory) {
    this.fallbackSessions.set(memory.sessionId, {
      expiresAt: Date.now() + SESSION_TTL_SECONDS * 1000,
      memory: {
        ...memory,
        updatedAt: new Date().toISOString(),
      },
    });
  }

  private async ensureConnected() {
    try {
      if (Date.now() < this.redisUnavailableUntil) {
        throw new Error('Redis temporarily unavailable');
      }

      if (
        this.redis.status === 'wait' ||
        this.redis.status === 'end'
      ) {
        await this.redis.connect();
      }

      if (this.redis.status !== 'ready') {
        this.redis.disconnect();
        this.redis = this.createRedisClient();
        this.registerRedisEvents();
        await this.redis.connect();
      }

      await this.redis.ping();
    } catch (error) {
      this.redisUnavailableUntil = Date.now() + 5000;
      this.redis.disconnect();

      this.logger.error(
        `Redis ensureConnected failed: ${
          error instanceof Error
            ? error.message
            : 'Unknown error'
        }`,
      );

      throw error;
    }
  }
}
