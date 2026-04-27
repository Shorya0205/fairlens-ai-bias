from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Any, Dict

from services.gemini_service import GeminiService

router = APIRouter()


class ExplainRequest(BaseModel):
    audit_results: Dict[str, Any]
    use_case: str = "general decision-making"
    fairness_score: float
    audit_type: str = "dataset"


@router.post("/explain")
async def explain_results(request: ExplainRequest):
    """Generate plain-language explanation using Gemini 1.5 Pro."""
    gemini = GeminiService()
    try:
        explanation = gemini.explain(
            audit_results=request.audit_results,
            use_case=request.use_case,
            fairness_score=request.fairness_score,
            audit_type=request.audit_type,
        )
        return {"explanation": explanation}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Gemini API error: {str(e)}")
