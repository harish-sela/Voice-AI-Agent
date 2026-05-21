import { Module } from '@nestjs/common';
import { RedisMemoryService } from './redis-memory.service';

@Module({
  providers: [RedisMemoryService],
  exports: [RedisMemoryService],
})
export class RedisModule {}
