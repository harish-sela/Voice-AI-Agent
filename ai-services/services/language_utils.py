import re
from collections import Counter

from config import settings

UNKNOWN_LANGUAGE = "unknown"
UNKNOWN_LANGUAGE_NAME = "Unknown"

DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")
TAMIL_RE = re.compile(r"[\u0B80-\u0BFF]")
LATIN_RE = re.compile(r"[A-Za-z]")
TEXT_RE = re.compile(r"\S+")


def normalize_text(text: str) -> str:
    return " ".join(text.strip().split())


def get_language_name(language: str) -> str:
    if language == UNKNOWN_LANGUAGE:
        return UNKNOWN_LANGUAGE_NAME
    return settings.supported_detection_languages.get(language, UNKNOWN_LANGUAGE_NAME)


def is_supported_language(language: str) -> bool:
    return language in settings.supported_detection_languages


def script_language_candidates(text: str) -> list[dict]:
    counts = Counter()
    counts["hi"] = len(DEVANAGARI_RE.findall(text))
    counts["ta"] = len(TAMIL_RE.findall(text))
    counts["en"] = len(LATIN_RE.findall(text))

    total = sum(counts.values())
    if total == 0:
        return []

    return [
        {
            "language": language,
            "language_name": get_language_name(language),
            "confidence": round(count / total, 4),
            "source": "script",
        }
        for language, count in counts.most_common()
        if count > 0
    ]


def has_detectable_text(text: str) -> bool:
    return bool(TEXT_RE.search(text))


def fallback_response(language: str = UNKNOWN_LANGUAGE, latency_ms: float = 0.0) -> dict:
    fallback_language = language if is_supported_language(language) else UNKNOWN_LANGUAGE
    fallback_used = fallback_language != UNKNOWN_LANGUAGE

    return {
        "language": fallback_language,
        "language_name": get_language_name(fallback_language),
        "confidence": 0.0,
        "is_reliable": False,
        "fallback_used": fallback_used,
        "candidates": [],
        "latency_ms": latency_ms,
    }
