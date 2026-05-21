from typing import Annotated

from fastapi import APIRouter, File, Form, UploadFile

from schemas.stt import STTResponse, SupportedLanguage
from services.stt_service import transcribe_audio

router = APIRouter()


@router.post("/whisper", response_model=STTResponse)
async def whisper_stt(
    file: Annotated[UploadFile, File(description="Audio file to transcribe")],
    language: Annotated[
        SupportedLanguage | None,
        Form(description="Optional language hint: en, hi, or ta"),
    ] = None,
):
    return await transcribe_audio(file, language.value if language else None)
