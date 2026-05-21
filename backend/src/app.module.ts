import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { AiOrchestratorModule } from './ai-orchestrator/ai-orchestrator.module';
import { AppointmentsModule } from './appointments/appointments.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { HttpErrorFilter } from './common/http-error.filter';
import { RequestLoggerMiddleware } from './common/request-logger.middleware';
import { RedisModule } from './redis/redis.module';
import { VoiceGateway } from './websocket/voice.gateway';

@Module({
  imports: [AiOrchestratorModule, AppointmentsModule, RedisModule],
  controllers: [AppController],
  providers: [
    AppService,
    RequestLoggerMiddleware,
    VoiceGateway,
    {
      provide: APP_FILTER,
      useClass: HttpErrorFilter,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestLoggerMiddleware).forRoutes(AppController);
  }
}
