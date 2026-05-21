import anyio
from deep_translator import GoogleTranslator

from exceptions import AIServiceError
from services.lang_service import detect_language


def _translate(text: str, source_language: str, target_language: str) -> str:
    return GoogleTranslator(source=source_language, target=target_language).translate(text)


async def process_multilingual(
    text: str,
    target_language: str,
    source_language: str | None = None,
) -> dict:
    normalized = text.strip()
    if not normalized:
        raise AIServiceError("Text is required", "missing_text")

    detected_source = source_language
    if detected_source is None:
        detection = await detect_language(normalized)
        detected_source = detection["language"]

    target_language = target_language.strip().lower()
    detected_source = detected_source.strip().lower()

    if detected_source == target_language:
        processed_text = normalized
    else:
        try:
            processed_text = await anyio.to_thread.run_sync(
                _translate,
                normalized,
                detected_source,
                target_language,
            )
        except Exception as exc:
            raise AIServiceError(
                "Unable to process multilingual text",
                "multilingual_processing_failed",
                status_code=500,
            ) from exc

    return {
        "original_text": normalized,
        "processed_text": processed_text,
        "source_language": detected_source,
        "target_language": target_language,
        "provider": "google_translator",
    }
