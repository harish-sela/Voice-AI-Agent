import { Controller, Get } from '@nestjs/common';
import { RedisMemoryService } from './redis-memory.service';

@Controller('health')
export class HealthController {
  constructor(private redisMemory: RedisMemoryService) {}

  @Get('redis')
  async checkRedis() {
    const status = await this.redisMemory.getConnectionStatus();
    return {
      service: 'redis',
      status,
      timestamp: new Date().toISOString(),
    };
  }

  @Get('redis/stats')
  async getRedisStats() {
    try {
      const info = await (this.redisMemory as any).redis.info('stats');
      return {
        service: 'redis',
        info: info.split('\r\n').reduce((acc, line) => {
          if (line && !line.startsWith('#')) {
            const [key, value] = line.split(':');
            if (key && value) acc[key] = value;
          }
          return acc;
        }, {} as Record<string, string>),
        timestamp: new Date().toISOString(),
      };
    } catch (e) {
      return { service: 'redis', error: e.message };
    }
  }
}
