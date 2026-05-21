from io import BytesIO

import pytest

from exceptions import AIServiceError
from services import stt_service


class Upload:
    def __init__(self, filename="sample.wav", content=b"audio", content_type="audio/wav"):
        self.filename = filename
        self.content_type = content_type
        self._stream = BytesIO(content)

    async def read(self, size=-1):
        return self._stream.read(size)


@pytest.mark.asyncio
async def test_transcribes_audio_with_segments(monkeypatch):
    monkeypatch.setattr(
        stt_service,
        "_transcribe_file",
        lambda _path, _language: {
            "text": " hello ",
            "language": "en",
            "segments": [
                {"id": 0, "start": 0, "end": 1.25, "text": " hello "},
            ],
        },
    )

    result = await stt_service.transcribe_audio(Upload(), language="en")

    assert result["text"] == "hello"
    assert result["language"] == "en"
    assert result["language_name"] == "English"
    assert result["duration_seconds"] == 1.25
    assert result["segments"][0]["text"] == "hello"
    assert result["latency_ms"] >= 0


@pytest.mark.asyncio
async def test_rejects_unsupported_audio_format():
    with pytest.raises(AIServiceError) as exc:
        await stt_service.transcribe_audio(Upload(filename="sample.txt", content_type="text/plain"))

    assert exc.value.error_code == "unsupported_audio_format"


@pytest.mark.asyncio
async def test_rejects_detected_language_outside_supported_set(monkeypatch):
    monkeypatch.setattr(
        stt_service,
        "_transcribe_file",
        lambda _path, _language: {"text": "bonjour", "language": "fr", "segments": []},
    )

    with pytest.raises(AIServiceError) as exc:
        await stt_service.transcribe_audio(Upload(), language=None)

    assert exc.value.error_code == "unsupported_detected_language"
