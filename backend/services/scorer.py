"""
Fairness Scorer — converts raw bias metrics into a 0–100 fairness score.
"""
from typing import Any, Dict


WEIGHTS = {
    "disparate_impact": 0.30,
    "equalized_odds": 0.30,
    "stat_parity": 0.20,
    "data_balance": 0.20,
}

SCORE_LABELS = [
    (81, 100, "Fair"),
    (61, 80, "Moderate"),
    (41, 60, "Concerning"),
    (0, 40, "Critical"),
]


class FairnessScorer:
    def label(self, score: float) -> str:
        for low, high, name in SCORE_LABELS:
            if low <= score <= high:
                return name
        return "Critical"

    def compute_dataset_score(self, results: Dict[str, Any]) -> float:
        per_attr = results.get("per_attribute", {})
        if not per_attr:
            return 100.0

        violations = []
        for attr_data in per_attr.values():
            di = attr_data.get("disparate_impact_ratio", 1.0)
            spd = abs(attr_data.get("statistical_parity_difference", 0.0))
            imbalance = attr_data.get("class_imbalance_score", 0.0)

            # Normalize each metric to [0, 1] violation scale
            di_violation = max(0.0, (0.8 - di) / 0.8)  # 0 if di >= 0.8, 1 if di = 0
            spd_violation = min(1.0, spd / 0.5)  # 0 if spd=0, 1 if spd >= 0.5
            balance_violation = imbalance  # Already 0–1

            weighted = (
                WEIGHTS["disparate_impact"] * di_violation
                + WEIGHTS["stat_parity"] * spd_violation
                + WEIGHTS["data_balance"] * balance_violation
            )
            violations.append(weighted)

        avg_violation = sum(violations) / len(violations)
        score = 100.0 * (1.0 - avg_violation)
        return round(max(0.0, min(100.0, score)), 1)

    def compute_model_score(self, results: Dict[str, Any]) -> float:
        per_attr = results.get("per_attribute", {})
        if not per_attr:
            return 100.0

        violations = []
        for attr_data in per_attr.values():
            eod = attr_data.get("equalized_odds_difference", 0.0)
            dpd = attr_data.get("demographic_parity_difference", 0.0)
            fpr_gap = attr_data.get("false_positive_rate_gap", 0.0)
            fnr_gap = attr_data.get("false_negative_rate_gap", 0.0)
            di = attr_data.get("disparate_impact_ratio", 1.0)

            eod_violation = min(1.0, eod / 0.5)
            dpd_violation = min(1.0, dpd / 0.5)
            di_violation = max(0.0, (0.8 - di) / 0.8)
            fpr_violation = min(1.0, fpr_gap / 0.3)
            fnr_violation = min(1.0, fnr_gap / 0.3)

            # Balance the violations
            balance_violation = (fpr_violation + fnr_violation) / 2.0

            weighted = (
                WEIGHTS["equalized_odds"] * eod_violation
                + WEIGHTS["disparate_impact"] * di_violation
                + WEIGHTS["stat_parity"] * dpd_violation
                + WEIGHTS["data_balance"] * balance_violation
            )
            violations.append(weighted)

        avg_violation = sum(violations) / len(violations)
        score = 100.0 * (1.0 - avg_violation)
        return round(max(0.0, min(100.0, score)), 1)
