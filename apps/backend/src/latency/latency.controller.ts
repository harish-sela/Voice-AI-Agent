import { Controller, Get } from '@nestjs/common';
import { LatencyLoggerService } from './latency-logger.service';

@Controller('latency')
export class LatencyController {
  constructor(private readonly latencyLogger: LatencyLoggerService) {}

  @Get('metrics')
  getMetrics() {
    return this.latencyLogger.snapshot();
  }
}
