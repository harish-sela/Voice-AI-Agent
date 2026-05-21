import { Module, Global } from '@nestjs/common';
import { ConfigService, ConfigModule } from '@nestjs/config';
import { createRedis } from './redis.provider';
import { RedisMemoryService } from './redis-memory.service';
import { CachingService } from './caching.service';
import { HealthController } from './health.controller';

@Global()
@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: 'REDIS_CLIENT',
      useFactory: (config: ConfigService) => createRedis(config),
      inject: [ConfigService],
    },
    RedisMemoryService,
    CachingService,
  ],
  controllers: [HealthController],
  exports: ['REDIS_CLIENT', RedisMemoryService, CachingService],
})
export class RedisMemoryModule {}
