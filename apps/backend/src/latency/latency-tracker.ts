import { performance } from 'perf_hooks';
import { LatencyMetric, LatencyStage, LatencySummary } from './latency.types';

export function nowMs(): number {
  return performance.now();
}

export function elapsedMs(startMs: number): number {
  return Math.round((nowMs() - startMs) * 100) / 100;
}

export class LatencyTracker {
  private readonly startMs = nowMs();
  private readonly spans = new Map<string, number>();
  private readonly metrics: LatencyMetric[] = [];

  constructor(private readonly base: Omit<LatencyMetric, 'stage' | 'latencyMs'> = {}) {}

  start(stage: LatencyStage | string): void {
    this.spans.set(stage, nowMs());
  }

  end(stage: LatencyStage | string, metadata?: Record<string, unknown>): LatencyMetric {
    const startedAt = this.spans.get(stage) ?? this.startMs;
    this.spans.delete(stage);
    return this.record(stage, elapsedMs(startedAt), metadata);
  }

  record(stage: LatencyStage | string, latencyMs: number, metadata?: Record<string, unknown>): LatencyMetric {
    const metric: LatencyMetric = {
      ...this.base,
      stage,
      latencyMs,
      metadata,
    };
    this.metrics.push(metric);
    return metric;
  }

  total(metadata?: Record<string, unknown>): LatencyMetric {
    return this.record('total_response', elapsedMs(this.startMs), metadata);
  }

  getMetrics(): LatencyMetric[] {
    return [...this.metrics];
  }

  summary(): LatencySummary {
    const summary: LatencySummary = {};
    for (const metric of this.metrics) {
      if (metric.stage === 'speech_to_text') {
        summary.speechToTextLatencyMs = addLatency(summary.speechToTextLatencyMs, metric.latencyMs);
      }
      if (metric.stage === 'language_detection') {
        summary.languageDetectionLatencyMs = addLatency(summary.languageDetectionLatencyMs, metric.latencyMs);
      }
      if (metric.stage === 'llm_reasoning') {
        summary.llmReasoningLatencyMs = addLatency(summary.llmReasoningLatencyMs, metric.latencyMs);
      }
      if (metric.stage === 'database') {
        summary.databaseLatencyMs = addLatency(summary.databaseLatencyMs, metric.latencyMs);
      }
      if (metric.stage === 'text_to_speech') {
        summary.textToSpeechLatencyMs = addLatency(summary.textToSpeechLatencyMs, metric.latencyMs);
      }
      if (metric.stage === 'total_response') {
        summary.totalResponseLatencyMs = metric.latencyMs;
      }
    }
    return summary;
  }
}

function addLatency(current: number | undefined, next: number): number {
  return Math.round(((current ?? 0) + next) * 100) / 100;
}

export async function trackAsync<T>(
  stage: LatencyStage | string,
  operation: () => Promise<T>,
  onMetric?: (metric: LatencyMetric) => void,
  base?: Omit<LatencyMetric, 'stage' | 'latencyMs'>,
): Promise<T> {
  const startMs = nowMs();
  try {
    return await operation();
  } finally {
    onMetric?.({
      ...base,
      stage,
      latencyMs: elapsedMs(startMs),
    });
  }
}
