import pytest

from exceptions import AIServiceError
from services import tts_service


@pytest.mark.asyncio
async def test_synthesize_speech_returns_audio_metadata(monkeypatch, tmp_path):
    monkeypatch.setattr(tts_service.settings, "audio_output_dir", tmp_path)
    monkeypatch.setattr(tts_service, "tts_langs", lambda: {"en": "English"})

    def fake_save(_text, _language, _slow, output_path):
        output_path.write_bytes(b"mp3")

    monkeypatch.setattr(tts_service, "_save_speech", fake_save)

    result = await tts_service.synthesize_speech("hello", "en")

    assert result["language"] == "en"
    assert result["language_name"] == "English"
    assert result["format"] == "mp3"
    assert result["audio_url"].startswith("/static/audio/")
    assert result["latency_ms"] >= 0


@pytest.mark.asyncio
async def test_synthesize_stream_returns_audio_chunks(monkeypatch):
    monkeypatch.setattr(tts_service, "tts_langs", lambda: {"hi": "Hindi"})
    monkeypatch.setattr(tts_service, "_speech_to_bytes", lambda *_args: b"audio-bytes")

    result = await tts_service.synthesize_speech_stream("नमस्ते", "hi")

    assert result["language"] == "hi"
    assert b"".join(result["audio"]) == b"audio-bytes"
    assert result["content_type"] == "audio/mpeg"


@pytest.mark.asyncio
async def test_rejects_unsupported_tts_language(monkeypatch):
    monkeypatch.setattr(tts_service, "tts_langs", lambda: {"en": "English"})

    with pytest.raises(AIServiceError) as exc:
        await tts_service.synthesize_speech("hello", "fr")

    assert exc.value.error_code == "unsupported_tts_language"
