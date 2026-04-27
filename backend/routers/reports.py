from fastapi import APIRouter, HTTPException

router = APIRouter()

# In-memory store for demo; replace with Firestore in production
_report_store: dict = {}


@router.get("/{report_id}")
def get_report(report_id: str):
    """Retrieve a saved audit report."""
    report = _report_store.get(report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    return report


def save_report(report_id: str, data: dict):
    _report_store[report_id] = data
