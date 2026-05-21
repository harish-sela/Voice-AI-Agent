import Redis from 'ioredis';
import { ConfigService } from '@nestjs/config';

export const createRedis = (config: ConfigService) => {
  const password = config.get<string>('REDIS_PASSWORD');

  return new Redis({
    host: config.get('REDIS_HOST', 'localhost'),
    port: parseInt(config.get('REDIS_PORT', '6379')),
    password: password || undefined,
  });
};
