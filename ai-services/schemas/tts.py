from enum import Enum

from pydantic import BaseModel, Field


class SupportedTTSLanguage(str, Enum):
    english = "en"
    hindi = "hi"
    tamil = "ta"


class TTSRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=5000)
    language: SupportedTTSLanguage = SupportedTTSLanguage.english
    slow: bool = False


class TTSResponse(BaseModel):
    audio_url: str
    format: str = "mp3"
    content_type: str = "audio/mpeg"
    language: SupportedTTSLanguage
    language_name: str
    character_count: int
    file_name: str
    latency_ms: float
