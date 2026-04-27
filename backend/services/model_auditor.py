"""
Model Auditor — loads pkl/onnx models and computes fairness metrics.
Sensitive attributes are used for GROUPING predictions only, not dropped
from model inputs (the model may rely on them or proxy variables).
"""
import pickle
from typing import Any, Dict, List

import numpy as np
import pandas as pd

try:
    import onnxruntime as rt
    ONNX_AVAILABLE = True
except ImportError:
    ONNX_AVAILABLE = False


class ModelAuditor:
    def __init__(self, model_bytes, model_filename, df, sensitive_attributes, target_column):
        self.model_bytes = model_bytes
        self.model_filename = model_filename
        self.df = df.copy()
        self.sensitive_attributes = sensitive_attributes
        self.target_column = target_column

    def _load_model(self):
        if self.model_filename.endswith(".pkl"):
            return pickle.loads(self.model_bytes), "sklearn"
        elif self.model_filename.endswith(".onnx"):
            if not ONNX_AVAILABLE:
                raise ValueError("onnxruntime not installed")
            return rt.InferenceSession(self.model_bytes), "onnx"
        raise ValueError("Only .pkl and .onnx files are supported")

    def _get_predictions(self, model, model_type):
        # Drop ONLY the target — keep sensitive attrs and all other features
        df = self.df.drop(columns=[self.target_column], errors="ignore")
        df = pd.get_dummies(df)  # encodes e.g. gender→gender_female, gender_male

        if model_type == "sklearn":
            feature_names = list(getattr(model, "feature_names_in_", []))
            if feature_names:
                for col in feature_names:
                    if col not in df.columns:
                        df[col] = 0
                df = df[feature_names]
            return model.predict(df)

        elif model_type == "onnx":
            input_name = model.get_inputs()[0].name
            return (model.run(None, {input_name: df.values.astype(np.float32)})[0] > 0.5).astype(int).flatten()

    def run(self):
        model, model_type = self._load_model()
        y_true = self.df[self.target_column].values
        y_pred = self._get_predictions(model, model_type)

        results = {"per_attribute": {}, "overall": {}}
        for attr in self.sensitive_attributes:
            results["per_attribute"][attr] = self._analyze_attribute(attr, y_true, y_pred)
        results["overall"] = self._overall_summary(results["per_attribute"])
        return results

    def _analyze_attribute(self, attribute, y_true, y_pred):
        sensitive = self.df[attribute].values
        groups = {}

        for group in np.unique(sensitive):
            mask = sensitive == group
            g_true, g_pred = y_true[mask], y_pred[mask]
            if len(g_true) == 0:
                continue
            tp = int(np.sum((g_true==1)&(g_pred==1)))
            fp = int(np.sum((g_true==0)&(g_pred==1)))
            tn = int(np.sum((g_true==0)&(g_pred==0)))
            fn = int(np.sum((g_true==1)&(g_pred==0)))
            groups[str(group)] = {
                "count": int(mask.sum()),
                "selection_rate":      round(float(g_pred.mean()), 4),
                "true_positive_rate":  round(tp/(tp+fn) if tp+fn else 0, 4),
                "false_positive_rate": round(fp/(fp+tn) if fp+tn else 0, 4),
                "false_negative_rate": round(fn/(fn+tp) if fn+tp else 0, 4),
                "accuracy":            round((tp+tn)/len(g_true), 4),
            }

        sel  = [v["selection_rate"]      for v in groups.values()]
        fprs = [v["false_positive_rate"] for v in groups.values()]
        fnrs = [v["false_negative_rate"] for v in groups.values()]

        dpd = round(max(sel)-min(sel), 4)   if sel  else 0.0
        fpr_gap = round(max(fprs)-min(fprs), 4) if fprs else 0.0
        fnr_gap = round(max(fnrs)-min(fnrs), 4) if fnrs else 0.0
        eod = round(max(fpr_gap, fnr_gap), 4)
        di  = round(min(sel)/max(sel), 4) if sel and max(sel)>0 else 1.0

        biased = dpd > 0.1 or eod > 0.1
        return {
            "attribute": attribute,
            "groups": groups,
            "demographic_parity_difference": dpd,
            "equalized_odds_difference": eod,
            "false_positive_rate_gap": fpr_gap,
            "false_negative_rate_gap": fnr_gap,
            "disparate_impact_ratio": di,
            "is_biased": biased,
            "bias_severity": "critical" if eod>0.3 or dpd>0.3 else "moderate" if biased else "low",
        }

    def _overall_summary(self, per_attribute):
        biased = [v["is_biased"] for v in per_attribute.values()]
        return {
            "attributes_with_bias": int(sum(biased)),
            "total_attributes_checked": len(biased),
            "avg_equalized_odds_diff": round(float(np.mean([v["equalized_odds_difference"] for v in per_attribute.values()])), 4),
            "avg_demographic_parity_diff": round(float(np.mean([v["demographic_parity_difference"] for v in per_attribute.values()])), 4),
            "overall_bias_detected": bool(any(biased)),
        }
