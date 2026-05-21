import { Controller, Post, Body } from '@nestjs/common';
import { AiOrchestratorService } from './ai-orchestrator.service';

@Controller('ai')
export class AiOrchestratorController {
  constructor(private svc: AiOrchestratorService) {}

  @Post('route')
  async route(@Body() body: any) {
    return this.svc.routeToService(body);
  }
}
