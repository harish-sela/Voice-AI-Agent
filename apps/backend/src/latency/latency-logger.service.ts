import { Injectable, Logger } from '@nestjs/common';
import { LatencyMetric } from './latency.types';

@Injectable()
export class LatencyLoggerService {
  private readonly logger = new Logger(LatencyLoggerService.name);
  private readonly metrics: LatencyMetric[] = [];
  private readonly maxMetrics = 500;

  log(metric: LatencyMetric): void {
    const payload = {
      event: 'latency_metric',
      ...metric,
    };
    this.metrics.push(metric);
    if (this.metrics.length > this.maxMetrics) {
      this.metrics.shift();
    }

    this.logger.log(JSON.stringify(payload));
    console.log('[latency]', JSON.stringify(payload));
  }

  logMany(metrics: LatencyMetric[]): void {
    metrics.forEach((metric) => this.log(metric));
  }

  snapshot() {
    const byStage = new Map<string, { count: number; totalLatencyMs: number; maxLatencyMs: number }>();

    for (const metric of this.metrics) {
      const current = byStage.get(metric.stage) ?? {
        count: 0,
        totalLatencyMs: 0,
        maxLatencyMs: 0,
      };
      current.count += 1;
      current.totalLatencyMs += metric.latencyMs;
      current.maxLatencyMs = Math.max(current.maxLatencyMs, metric.latencyMs);
      byStage.set(metric.stage, current);
    }

    return {
      windowSize: this.metrics.length,
      stages: Array.from(byStage.entries()).map(([stage, value]) => ({
        stage,
        count: value.count,
        avgLatencyMs: Math.round((value.totalLatencyMs / value.count) * 100) / 100,
        maxLatencyMs: value.maxLatencyMs,
      })),
    };
  }
}
