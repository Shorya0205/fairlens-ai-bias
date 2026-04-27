import io
import json
import uuid
from typing import List

import numpy as np
import pandas as pd
from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from services.dataset_auditor import DatasetAuditor
from services.model_auditor import ModelAuditor
from services.scorer import FairnessScorer

router = APIRouter()


@router.post("/dataset")
async def audit_dataset(
    file: UploadFile = File(...),
    sensitive_attributes: str = Form(...),  # JSON array string
    target_column: str = Form(...),
    use_case: str = Form(default="general decision-making"),
):
    """Audit a dataset for bias across sensitive attributes."""
    try:
        sensitive_attrs = json.loads(sensitive_attributes)
    except json.JSONDecodeError:
        raise HTTPException(status_code=400, detail="sensitive_attributes must be a JSON array")

    # Read file
    contents = await file.read()
    try:
        if file.filename.endswith(".csv"):
            df = pd.read_csv(io.BytesIO(contents))
        elif file.filename.endswith(".json"):
            df = pd.read_json(io.BytesIO(contents))
        else:
            raise HTTPException(status_code=400, detail="Only CSV and JSON files are supported")
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to parse file: {str(e)}")

    # Validate columns
    missing = [col for col in sensitive_attrs + [target_column] if col not in df.columns]
    if missing:
        raise HTTPException(status_code=400, detail=f"Columns not found in dataset: {missing}")

    # Run audit
    auditor = DatasetAuditor(df, sensitive_attrs, target_column)
    results = auditor.run()

    # Compute fairness score
    scorer = FairnessScorer()
    fairness_score = scorer.compute_dataset_score(results)

    report_id = str(uuid.uuid4())

    return {
        "report_id": report_id,
        "audit_type": "dataset",
        "file_name": file.filename,
        "use_case": use_case,
        "total_rows": len(df),
        "fairness_score": fairness_score,
        "score_label": scorer.label(fairness_score),
        "sensitive_attributes": sensitive_attrs,
        "target_column": target_column,
        "results": results,
        "columns": list(df.columns),
    }


@router.post("/model")
async def audit_model(
    model_file: UploadFile = File(...),
    dataset_file: UploadFile = File(...),
    sensitive_attributes: str = Form(...),
    target_column: str = Form(...),
    use_case: str = Form(default="general decision-making"),
):
    """Audit an ML model for predictive bias."""
    try:
        sensitive_attrs = json.loads(sensitive_attributes)
    except json.JSONDecodeError:
        raise HTTPException(status_code=400, detail="sensitive_attributes must be a JSON array")

    # Read dataset
    contents = await dataset_file.read()
    try:
        df = pd.read_csv(io.BytesIO(contents))
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to parse dataset: {str(e)}")

    # Validate columns
    missing = [col for col in sensitive_attrs + [target_column] if col not in df.columns]
    if missing:
        raise HTTPException(status_code=400, detail=f"Columns not found: {missing}")

    # Read model
    model_contents = await model_file.read()
    model_filename = model_file.filename

    # Run model audit
    auditor = ModelAuditor(model_contents, model_filename, df, sensitive_attrs, target_column)
    results = auditor.run()

    # Compute fairness score
    scorer = FairnessScorer()
    fairness_score = scorer.compute_model_score(results)

    report_id = str(uuid.uuid4())

    return {
        "report_id": report_id,
        "audit_type": "model",
        "model_name": model_filename,
        "use_case": use_case,
        "total_rows": len(df),
        "fairness_score": fairness_score,
        "score_label": scorer.label(fairness_score),
        "sensitive_attributes": sensitive_attrs,
        "target_column": target_column,
        "results": results,
    }
