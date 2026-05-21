import { Module } from '@nestjs/common';
import { AiOrchestratorService } from './ai-orchestrator.service';
import { AiOrchestratorController } from './ai-orchestrator.controller';
import { ToolExecutorService } from './tool-executor.service';

@Module({
  providers: [AiOrchestratorService, ToolExecutorService],
  controllers: [AiOrchestratorController],
  exports: [AiOrchestratorService],
})
export class AiOrchestratorModule {}
