import asyncio
from io import BytesIO
from pathlib import Path
from uuid import uuid4

from gtts import gTTS
from gtts.lang import tts_langs

from config import settings
from exceptions import AIServiceError
from latency import LatencyTracker
from logging_config import get_logger

logger = get_logger(__name__)

MP3_CONTENT_TYPE = "audio/mpeg"


def _normalize_text(text: str) -> str:
    return " ".join(text.strip().split())


def _validate_tts_request(text: str, language: str) -> tuple[str, str]:
    normalized = _normalize_text(text)
    language = language.strip().lower()

    if not normalized:
        raise AIServiceError("Text is required", "missing_text")

    if len(normalized) > settings.tts_max_text_chars:
        raise AIServiceError(
            f"Text exceeds {settings.tts_max_text_chars} character limit",
            "tts_text_too_large",
            status_code=413,
        )

    if language not in settings.supported_tts_languages:
        raise AIServiceError(
            "Unsupported TTS language. Supported values are en, hi, ta.",
            "unsupported_tts_language",
        )

    if language not in tts_langs():
        raise AIServiceError(
            f"TTS provider does not support language: {language}",
            "provider_language_not_supported",
        )

    return normalized, language


def _build_tts(text: str, language: str, slow: bool) -> gTTS:
    return gTTS(text=text, lang=language, slow=slow)


def _save_speech(text: str, language: str, slow: bool, output_path: Path) -> None:
    tts = _build_tts(text, language, slow)
    tts.save(str(output_path))


def _speech_to_bytes(text: str, language: str, slow: bool) -> bytes:
    buffer = BytesIO()
    tts = _build_tts(text, language, slow)
    tts.write_to_fp(buffer)
    return buffer.getvalue()


def _chunk_bytes(data: bytes):
    chunk_size = settings.audio_stream_chunk_size
    for index in range(0, len(data), chunk_size):
        yield data[index : index + chunk_size]


async def synthesize_speech(text: str, language: str, slow: bool = False) -> dict:
    tracker = LatencyTracker("text_to_speech")
    normalized, language = _validate_tts_request(text, language)
    settings.audio_output_dir.mkdir(parents=True, exist_ok=True)

    file_name = f"{uuid4().hex}.mp3"
    output_path = settings.audio_output_dir / file_name

    try:
        with tracker.span("text_to_speech"):
            await asyncio.to_thread(_save_speech, normalized, language, slow, output_path)
    except Exception as exc:
        logger.exception("text_to_speech_failed", extra={"detail": str(exc)})
        raise AIServiceError(
            "Unable to synthesize speech",
            "text_to_speech_failed",
            status_code=500,
        ) from exc

    response = {
        "audio_url": f"/static/audio/{file_name}",
        "format": "mp3",
        "content_type": MP3_CONTENT_TYPE,
        "language": language,
        "language_name": settings.supported_tts_languages[language],
        "character_count": len(normalized),
        "file_name": file_name,
        "latency_ms": tracker.total_latency_ms(),
    }
    tracker.log()
    return response


async def synthesize_speech_stream(text: str, language: str, slow: bool = False):
    tracker = LatencyTracker("text_to_speech_stream")
    normalized, language = _validate_tts_request(text, language)

    try:
        with tracker.span("text_to_speech"):
            audio_bytes = await asyncio.to_thread(
                _speech_to_bytes,
                normalized,
                language,
                slow,
            )
    except Exception as exc:
        logger.exception("text_to_speech_stream_failed", extra={"detail": str(exc)})
        raise AIServiceError(
            "Unable to synthesize streaming speech",
            "text_to_speech_stream_failed",
            status_code=500,
        ) from exc

    response = {
        "audio": _chunk_bytes(audio_bytes),
        "content_type": MP3_CONTENT_TYPE,
        "file_name": f"tts-{uuid4().hex}.mp3",
        "language": language,
        "language_name": settings.supported_tts_languages[language],
        "character_count": len(normalized),
        "latency_ms": tracker.total_latency_ms(),
    }
    tracker.log()
    return response
