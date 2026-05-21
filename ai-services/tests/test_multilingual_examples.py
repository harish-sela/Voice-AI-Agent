import pytest

from services.lang_service import detect_language


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("I need to book an appointment tomorrow morning", "en"),
        ("मुझे डॉक्टर से अपॉइंटमेंट बुक करनी है", "hi"),
        ("நாளைக்கு மருத்துவரை பார்க்க நேரம் வேண்டும்", "ta"),
    ],
)
async def test_healthcare_language_examples(text, expected):
    result = await detect_language(text, min_confidence=0.1)

    assert result["language"] == expected
    assert result["is_reliable"] is True
