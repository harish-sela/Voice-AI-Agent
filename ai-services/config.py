import os
from pathlib import Path


class Settings:
    app_name: str = os.getenv("APP_NAME", "Voice AI Services")
    app_version: str = os.getenv("APP_VERSION", "1.0.0")
    whisper_model: str = os.getenv("WHISPER_MODEL", "base")
    whisper_max_audio_mb: int = int(os.getenv("WHISPER_MAX_AUDIO_MB", "25"))
    cors_origins: list[str] = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS",
            "http://localhost:3000,http://127.0.0.1:3000,http://localhost:4000,http://127.0.0.1:4000",
        ).split(",")
        if origin.strip()
    ]
    host: str = os.getenv("HOST", "127.0.0.1")
    port: int = int(os.getenv("PORT", "8000"))
    postgres_host: str = os.getenv("POSTGRES_HOST", "127.0.0.1")
    postgres_port: int = int(os.getenv("POSTGRES_PORT", "5432"))
    redis_host: str = os.getenv("REDIS_HOST", "127.0.0.1")
    redis_port: int = int(os.getenv("REDIS_PORT", "6379"))

    base_dir: Path = Path(__file__).resolve().parent
    static_dir: Path = Path(os.getenv("STATIC_DIR", base_dir / "static"))
    audio_output_dir: Path = Path(
        os.getenv("AUDIO_OUTPUT_DIR", static_dir / "audio")
    )
    supported_stt_languages: dict[str, str] = {
        "en": "English",
        "hi": "Hindi",
        "ta": "Tamil",
    }
    supported_detection_languages: dict[str, str] = {
        "en": "English",
        "hi": "Hindi",
        "ta": "Tamil",
    }
    supported_tts_languages: dict[str, str] = {
        "en": "English",
        "hi": "Hindi",
        "ta": "Tamil",
    }
    tts_max_text_chars: int = int(os.getenv("TTS_MAX_TEXT_CHARS", "5000"))
    audio_stream_chunk_size: int = int(os.getenv("AUDIO_STREAM_CHUNK_SIZE", "65536"))
    language_detection_min_confidence: float = float(
        os.getenv("LANGUAGE_DETECTION_MIN_CONFIDENCE", "0.55")
    )
    supported_audio_extensions: set[str] = {
        ".aac",
        ".flac",
        ".m4a",
        ".mp3",
        ".mp4",
        ".mpeg",
        ".ogg",
        ".wav",
        ".webm",
    }
    supported_audio_content_types: set[str] = {
        "application/octet-stream",
        "audio/aac",
        "audio/flac",
        "audio/m4a",
        "audio/mp4",
        "audio/mpeg",
        "audio/ogg",
        "audio/wav",
        "audio/webm",
        "video/mp4",
    }


settings = Settings()
