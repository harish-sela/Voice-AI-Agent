import { Global, Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { LatencyInterceptor } from './latency.interceptor';
import { LatencyLoggerService } from './latency-logger.service';
import { LatencyController } from './latency.controller';

@Global()
@Module({
  controllers: [LatencyController],
  providers: [
    LatencyLoggerService,
    {
      provide: APP_INTERCEPTOR,
      useClass: LatencyInterceptor,
    },
  ],
  exports: [LatencyLoggerService],
})
export class LatencyModule {}
