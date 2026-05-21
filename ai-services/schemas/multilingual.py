from pydantic import BaseModel, Field


class MultilingualRequest(BaseModel):
    text: str = Field(..., min_length=1)
    target_language: str = Field(..., min_length=2, max_length=10)
    source_language: str | None = Field(default=None, min_length=2, max_length=10)


class MultilingualResponse(BaseModel):
    original_text: str
    processed_text: str
    source_language: str
    target_language: str
    provider: str
