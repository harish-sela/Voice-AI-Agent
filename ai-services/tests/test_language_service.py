from types import SimpleNamespace

import pytest

from services import lang_service


@pytest.mark.asyncio
async def test_detects_supported_language_with_confidence(monkeypatch):
    monkeypatch.setattr(
        lang_service,
        "_detect_with_langdetect",
        lambda _text: [SimpleNamespace(lang="en", prob=0.98)],
    )

    result = await lang_service.detect_language("hello doctor")

    assert result["language"] == "en"
    assert result["language_name"] == "English"
    assert result["confidence"] >= 0.98
    assert result["is_reliable"] is True
    assert result["fallback_used"] is False
    assert result["latency_ms"] >= 0


@pytest.mark.asyncio
async def test_falls_back_for_low_confidence(monkeypatch):
    monkeypatch.setattr(
        lang_service,
        "_detect_with_langdetect",
        lambda _text: [SimpleNamespace(lang="en", prob=0.2)],
    )

    result = await lang_service.detect_language(
        "12345",
        fallback_language="hi",
        min_confidence=0.9,
    )

    assert result["language"] == "hi"
    assert result["fallback_used"] is True
    assert result["is_reliable"] is False
    assert result["candidates"]


@pytest.mark.asyncio
async def test_uses_script_candidate_for_tamil_when_langdetect_is_unhelpful(monkeypatch):
    monkeypatch.setattr(lang_service, "_detect_with_langdetect", lambda _text: [])

    result = await lang_service.detect_language("வணக்கம் மருத்துவர்")

    assert result["language"] == "ta"
    assert result["language_name"] == "Tamil"
    assert result["is_reliable"] is True
