import time
from contextlib import contextmanager
from dataclasses import dataclass, field
from typing import Any

from logging_config import get_logger

logger = get_logger(__name__)


def monotonic_ms() -> float:
    return time.perf_counter() * 1000


@dataclass
class LatencyTracker:
    operation: str
    metadata: dict[str, Any] = field(default_factory=dict)
    start_ms: float = field(default_factory=monotonic_ms)
    metrics: dict[str, float] = field(default_factory=dict)

    @contextmanager
    def span(self, name: str):
        span_start = monotonic_ms()
        try:
            yield
        finally:
            self.metrics[f"{name}_latency_ms"] = round(monotonic_ms() - span_start, 2)

    def total_latency_ms(self) -> float:
        return round(monotonic_ms() - self.start_ms, 2)

    def snapshot(self) -> dict[str, Any]:
        return {
            "operation": self.operation,
            "total_latency_ms": self.total_latency_ms(),
            **self.metrics,
            **self.metadata,
        }

    def log(self, message: str = "latency_metrics") -> None:
        logger.info(message, extra=self.snapshot())
