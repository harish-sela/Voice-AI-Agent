export type LatencySummary = {
  sttLatencyMs: number;
  llmLatencyMs: number;
  dbLatencyMs: number;
  ttsLatencyMs: number;
  totalLatencyMs: number;
};

export class LatencyTracker {
  private readonly startedAt = performance.now();
  private readonly values: LatencySummary = {
    sttLatencyMs: 0,
    llmLatencyMs: 0,
    dbLatencyMs: 0,
    ttsLatencyMs: 0,
    totalLatencyMs: 0,
  };

  async track<T>(key: keyof Omit<LatencySummary, 'totalLatencyMs'>, work: () => Promise<T>) {
    const started = performance.now();
    try {
      return await work();
    } finally {
      this.values[key] += Math.round(performance.now() - started);
    }
  }

  add(key: keyof Omit<LatencySummary, 'totalLatencyMs'>, value: number | undefined) {
    if (typeof value === 'number' && Number.isFinite(value)) {
      this.values[key] += Math.round(value);
    }
  }

  summary(): LatencySummary {
    return {
      ...this.values,
      totalLatencyMs: Math.round(performance.now() - this.startedAt),
    };
  }
}
