from enum import Enum

from pydantic import BaseModel, Field


class SupportedLanguage(str, Enum):
    english = "en"
    hindi = "hi"
    tamil = "ta"


class TranscriptionSegment(BaseModel):
    id: int
    start_seconds: float
    end_seconds: float
    text: str


class STTResponse(BaseModel):
    text: str
    language: SupportedLanguage
    language_name: str
    duration_seconds: float | None = None
    model: str = Field(..., description="Whisper model used for transcription")
    segments: list[TranscriptionSegment] = Field(default_factory=list)
    latency_ms: float
