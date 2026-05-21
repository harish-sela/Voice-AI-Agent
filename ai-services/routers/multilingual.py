from fastapi import APIRouter

from schemas.multilingual import MultilingualRequest, MultilingualResponse
from services.multilingual_service import process_multilingual

router = APIRouter()


@router.post("/process", response_model=MultilingualResponse)
async def multilingual(request: MultilingualRequest):
    return await process_multilingual(
        request.text,
        request.target_language,
        request.source_language,
    )
