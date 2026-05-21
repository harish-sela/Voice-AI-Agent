from fastapi import APIRouter

from schemas.lang import LangRequest, LangResponse
from services.lang_service import detect_language

router = APIRouter()


@router.post("/detect", response_model=LangResponse)
async def detect_lang(request: LangRequest):
    return await detect_language(
        request.text,
        request.fallback_language.value,
        request.min_confidence,
    )
