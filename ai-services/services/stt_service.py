import tempfile
from functools import lru_cache
from pathlib import Path
from shutil import which

import anyio
from fastapi import UploadFile

from config import settings
from exceptions import AIServiceError
from latency import LatencyTracker
from logging_config import get_logger

logger = get_logger(__name__)

CHUNK_SIZE_BYTES = 1024 * 1024


@lru_cache(maxsize=1)
def _load_whisper_model():
    if which("ffmpeg") is None:
        raise AIServiceError(
            "FFmpeg is required for browser audio transcription. Install FFmpeg and add it to PATH, or use browser speech recognition.",
            "ffmpeg_not_installed",
            status_code=503,
        )

    try:
        import whisper
    except ImportError as exc:
        raise AIServiceError(
            "Whisper is not installed. Install optional speech dependencies with Python 3.11 or use the Docker AI service.",
            "whisper_not_installed",
            status_code=503,
        ) from exc

    logger.info("loading_whisper_model", extra={"detail": settings.whisper_model})
    return whisper.load_model(settings.whisper_model)


def _transcribe_file(path: str, language: str | None) -> dict:
    model = _load_whisper_model()
    options = {
        "task": "transcribe",
        "verbose": False,
        "fp16": False,
        "beam_size": 1,
        "best_of": 1,
        "temperature": 0,
        "condition_on_previous_text": False,
        "word_timestamps": False,
    }

    if language:
        options["language"] = language

    return model.transcribe(path, **options)


def _validate_upload_metadata(file: UploadFile, language: str | None) -> str:
    if not file.filename:
        raise AIServiceError("Audio file is required", "missing_audio_file")

    suffix = Path(file.filename).suffix.lower()
    if suffix not in settings.supported_audio_extensions:
        raise AIServiceError(
            "Unsupported audio format. Use wav, mp3, m4a, mp4, webm, ogg, flac, or aac.",
            "unsupported_audio_format",
        )

    content_type = file.content_type.split(";", 1)[0].strip().lower() if file.content_type else ""
    if content_type and content_type not in settings.supported_audio_content_types:
        raise AIServiceError(
            f"Unsupported audio content type: {file.content_type}",
            "unsupported_audio_content_type",
        )

    if language and language not in settings.supported_stt_languages:
        raise AIServiceError(
            "Unsupported transcription language. Supported values are en, hi, ta.",
            "unsupported_transcription_language",
        )

    return suffix


async def _save_upload_to_temp_file(file: UploadFile, suffix: str) -> tuple[str, tempfile.TemporaryDirectory]:
    temp_dir = tempfile.TemporaryDirectory()
    temp_path = Path(temp_dir.name) / f"input{suffix}"
    max_bytes = settings.whisper_max_audio_mb * CHUNK_SIZE_BYTES
    total_bytes = 0

    try:
        with temp_path.open("wb") as output:
            while chunk := await file.read(CHUNK_SIZE_BYTES):
                total_bytes += len(chunk)
                if total_bytes > max_bytes:
                    raise AIServiceError(
                        f"Audio file exceeds {settings.whisper_max_audio_mb} MB limit",
                        "audio_file_too_large",
                        status_code=413,
                    )
                output.write(chunk)
    except Exception:
        temp_dir.cleanup()
        raise

    if total_bytes == 0:
        temp_dir.cleanup()
        raise AIServiceError("Audio file is empty", "empty_audio_file")

    return str(temp_path), temp_dir


def _format_segments(raw_segments: list[dict]) -> list[dict]:
    return [
        {
            "id": int(segment.get("id", index)),
            "start_seconds": round(float(segment.get("start", 0)), 3),
            "end_seconds": round(float(segment.get("end", 0)), 3),
            "text": segment.get("text", "").strip(),
        }
        for index, segment in enumerate(raw_segments)
    ]


async def transcribe_audio(file: UploadFile, language: str | None = None) -> dict:
    tracker = LatencyTracker("speech_to_text")
    language = language.lower() if language else None
    suffix = _validate_upload_metadata(file, language)
    with tracker.span("audio_file_processing"):
        temp_path, temp_dir = await _save_upload_to_temp_file(file, suffix)

    try:
        with tracker.span("speech_to_text"):
            result = await anyio.to_thread.run_sync(_transcribe_file, temp_path, language)
        detected_language = result.get("language")

        if detected_language not in settings.supported_stt_languages:
            raise AIServiceError(
                "Detected language is not supported. Supported languages are English, Hindi, and Tamil.",
                "unsupported_detected_language",
            )

        segments = _format_segments(result.get("segments", []))
        duration_seconds = segments[-1]["end_seconds"] if segments else None

        response = {
            "text": result.get("text", "").strip(),
            "language": detected_language,
            "language_name": settings.supported_stt_languages[detected_language],
            "duration_seconds": duration_seconds,
            "model": settings.whisper_model,
            "segments": segments,
            "latency_ms": tracker.total_latency_ms(),
        }
        tracker.log()
        return response
    except AIServiceError:
        raise
    except Exception as exc:
        logger.exception("speech_to_text_failed", extra={"detail": str(exc)})
        raise AIServiceError(
            "Unable to transcribe audio",
            "speech_to_text_failed",
            status_code=500,
        ) from exc
    finally:
        temp_dir.cleanup()
