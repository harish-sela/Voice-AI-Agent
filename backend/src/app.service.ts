import { Injectable } from '@nestjs/common';
import { AiServiceClient } from './ai-orchestrator/ai-service.client';
import { AppointmentsService } from './appointments/appointments.service';
import { RedisMemoryService } from './redis/redis-memory.service';

@Injectable()
export class AppService {
  constructor(
    private readonly appointments: AppointmentsService,
    private readonly redis: RedisMemoryService,
    private readonly aiService: AiServiceClient,
  ) {}

  getHello(): string {
    return 'Voice AI backend is running.';
  }

  async getHealth() {
    const [postgres, redis, aiService] = await Promise.all([
      this.getPostgresHealth(),
      this.getRedisHealth(),
      this.getAiServiceHealth(),
    ]);

    const dependencies = { postgres, redis, aiService };
    const ready = Object.values(dependencies).every(
      (dependency) => dependency.status === 'ok',
    );

    return {
      status: ready ? 'ok' : 'degraded',
      service: 'voice-ai-backend',
      port: Number(process.env.PORT ?? 4000),
      dependencies,
    };
  }

  getRedisHealth() {
    return this.redis.health();
  }

  getPostgresHealth() {
    return this.appointments.health();
  }

  getAiServiceHealth() {
    return this.aiService.health();
  }
}
