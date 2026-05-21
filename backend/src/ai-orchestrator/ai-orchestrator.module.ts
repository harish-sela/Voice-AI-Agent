import { Module } from '@nestjs/common';
import { AppointmentsModule } from '../appointments/appointments.module';
import { RedisModule } from '../redis/redis.module';
import { AiOrchestratorController } from './ai-orchestrator.controller';
import { AiServiceClient } from './ai-service.client';
import { AiOrchestratorService } from './ai-orchestrator.service';
import { OpenAiToolCallingService } from './openai-tool-calling.service';
import { ToolExecutorService } from './tool-executor.service';

@Module({
  imports: [AppointmentsModule, RedisModule],
  controllers: [AiOrchestratorController],
  providers: [
    AiOrchestratorService,
    AiServiceClient,
    OpenAiToolCallingService,
    ToolExecutorService,
  ],
  exports: [AiOrchestratorService, AiServiceClient],
})
export class AiOrchestratorModule {}
