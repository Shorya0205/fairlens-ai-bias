from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from typing import Any, Dict, Optional
import io

from services.pdf_generator import PDFReportGenerator

router = APIRouter()


class PDFRequest(BaseModel):
    report: Dict[str, Any]
    explanation: Optional[Dict[str, Any]] = None


@router.post("/pdf")
async def generate_pdf(request: PDFRequest):
    """Generate and return a PDF audit report."""
    try:
        gen = PDFReportGenerator()
        pdf_bytes = gen.generate(
            report=request.report,
            explanation=request.explanation,
        )

        filename = f"fairlens-report-{request.report.get('report_id', 'audit')}.pdf"

        return StreamingResponse(
            io.BytesIO(pdf_bytes),
            media_type="application/pdf",
            headers={
                "Content-Disposition": f"attachment; filename={filename}",
                "Content-Length": str(len(pdf_bytes)),
            },
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"PDF generation failed: {str(e)}")
