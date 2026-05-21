from enum import Enum

from pydantic import BaseModel, Field


class SupportedDetectionLanguage(str, Enum):
    english = "en"
    hindi = "hi"
    tamil = "ta"
    unknown = "unknown"


class LangRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=10000)
    fallback_language: SupportedDetectionLanguage = SupportedDetectionLanguage.unknown
    min_confidence: float | None = Field(default=None, ge=0, le=1)


class LanguageCandidate(BaseModel):
    language: SupportedDetectionLanguage
    language_name: str
    confidence: float
    source: str


class LangResponse(BaseModel):
    language: SupportedDetectionLanguage
    language_name: str
    confidence: float
    is_reliable: bool
    fallback_used: bool
    candidates: list[LanguageCandidate] = Field(default_factory=list)
    latency_ms: float
