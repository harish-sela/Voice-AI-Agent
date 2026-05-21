import asyncio
from langdetect import DetectorFactory, LangDetectException, detect_langs

from config import settings
from exceptions import AIServiceError
from latency import LatencyTracker
from services.language_utils import (
    fallback_response,
    get_language_name,
    has_detectable_text,
    is_supported_language,
    normalize_text,
    script_language_candidates,
)

DetectorFactory.seed = 0


def _detect_with_langdetect(text: str) -> list:
    return detect_langs(text)


def _format_langdetect_candidates(candidates: list) -> list[dict]:
    formatted = []
    for candidate in candidates:
        if not is_supported_language(candidate.lang):
            continue

        formatted.append(
            {
                "language": candidate.lang,
                "language_name": get_language_name(candidate.lang),
                "confidence": round(float(candidate.prob), 4),
                "source": "langdetect",
            }
        )

    return formatted


def _merge_candidates(primary: list[dict], secondary: list[dict]) -> list[dict]:
    merged = {}

    for candidate in primary + secondary:
        language = candidate["language"]
        existing = merged.get(language)
        if existing is None or candidate["confidence"] > existing["confidence"]:
            merged[language] = candidate

    return sorted(
        merged.values(),
        key=lambda candidate: candidate["confidence"],
        reverse=True,
    )


async def detect_language(
    text: str,
    fallback_language: str = "unknown",
    min_confidence: float | None = None,
) -> dict:
    tracker = LatencyTracker("language_detection")
    normalized = normalize_text(text)
    confidence_threshold = (
        min_confidence
        if min_confidence is not None
        else settings.language_detection_min_confidence
    )

    if not normalized or not has_detectable_text(normalized):
        response = fallback_response(fallback_language, tracker.total_latency_ms())
        tracker.log()
        return response

    script_candidates = script_language_candidates(normalized)

    try:
        with tracker.span("language_detection"):
            detected = await asyncio.to_thread(_detect_with_langdetect, normalized)
        langdetect_candidates = _format_langdetect_candidates(detected)
    except LangDetectException:
        langdetect_candidates = []
    except Exception as exc:
        raise AIServiceError(
            "Unable to detect language from the supplied text",
            "language_detection_failed",
            status_code=500,
        ) from exc

    candidates = _merge_candidates(langdetect_candidates, script_candidates)
    if not candidates:
        response = fallback_response(fallback_language, tracker.total_latency_ms())
        tracker.log()
        return response

    best = candidates[0]
    is_reliable = best["confidence"] >= confidence_threshold

    if not is_reliable:
        fallback = fallback_response(fallback_language, tracker.total_latency_ms())
        fallback["candidates"] = candidates
        tracker.log()
        return fallback

    response = {
        "language": best["language"],
        "language_name": best["language_name"],
        "confidence": best["confidence"],
        "is_reliable": True,
        "fallback_used": False,
        "candidates": candidates,
        "latency_ms": tracker.total_latency_ms(),
    }
    tracker.log()
    return response
