from fastapi import APIRouter
from fastapi.responses import StreamingResponse

from schemas.tts import TTSRequest, TTSResponse
from services.tts_service import synthesize_speech, synthesize_speech_stream

router = APIRouter()


@router.post("/synthesize", response_model=TTSResponse)
async def tts(request: TTSRequest):
    return await synthesize_speech(
        request.text,
        request.language.value,
        request.slow,
    )


@router.post("/stream", response_class=StreamingResponse)
async def stream_tts(request: TTSRequest):
    stream = await synthesize_speech_stream(
        request.text,
        request.language.value,
        request.slow,
    )

    headers = {
        "Content-Disposition": f'inline; filename="{stream["file_name"]}"',
        "X-TTS-Language": stream["language"],
        "X-TTS-Language-Name": stream["language_name"],
        "X-TTS-Character-Count": str(stream["character_count"]),
        "X-TTS-Latency-Ms": str(stream["latency_ms"]),
    }

    return StreamingResponse(
        stream["audio"],
        media_type=stream["content_type"],
        headers=headers,
    )
