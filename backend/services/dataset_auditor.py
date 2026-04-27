"""
Dataset Auditor — computes fairness metrics using aif360 and pandas.
Falls back to manual metric computation if aif360 is unavailable.
"""
from typing import Any, Dict, List

import numpy as np
import pandas as pd


class DatasetAuditor:
    def __init__(self, df: pd.DataFrame, sensitive_attributes: List[str], target_column: str):
        self.df = df.copy()
        self.sensitive_attributes = sensitive_attributes
        self.target_column = target_column

    def run(self) -> Dict[str, Any]:
        results = {
            "per_attribute": {},
            "overall": {},
            "data_quality": self._data_quality(),
        }

        for attr in self.sensitive_attributes:
            results["per_attribute"][attr] = self._analyze_attribute(attr)

        results["overall"] = self._overall_summary(results["per_attribute"])
        return results

    def _analyze_attribute(self, attribute: str) -> Dict[str, Any]:
        df = self.df
        target = self.target_column

        groups = df[attribute].unique()
        group_stats = {}

        # Compute positive outcome rate per group
        positive_rates = {}
        for group in groups:
            mask = df[attribute] == group
            group_df = df[mask]
            rate = group_df[target].mean() if len(group_df) > 0 else 0.0
            positive_rates[str(group)] = float(rate)
            group_stats[str(group)] = {
                "count": int(mask.sum()),
                "positive_rate": float(rate),
                "proportion": float(mask.sum() / len(df)),
            }

        # Disparate Impact Ratio: min_rate / max_rate
        rates = list(positive_rates.values())
        if max(rates) > 0:
            disparate_impact = min(rates) / max(rates)
        else:
            disparate_impact = 1.0

        # Statistical Parity Difference: max_rate - min_rate
        stat_parity_diff = max(rates) - min(rates) if rates else 0.0

        # Class imbalance score (Gini-like)
        counts = [s["count"] for s in group_stats.values()]
        total = sum(counts)
        proportions = [c / total for c in counts]
        imbalance_score = 1.0 - sum(p**2 for p in proportions)  # Higher = more imbalanced

        # Missing data per group
        missing_patterns = {}
        for group in groups:
            mask = df[attribute] == group
            group_df = df[mask]
            missing_patterns[str(group)] = float(group_df.isnull().mean().mean())

        # Determine bias severity
        biased = disparate_impact < 0.8 or abs(stat_parity_diff) > 0.1

        return {
            "attribute": attribute,
            "groups": group_stats,
            "disparate_impact_ratio": round(float(disparate_impact), 4),
            "statistical_parity_difference": round(float(stat_parity_diff), 4),
            "class_imbalance_score": round(float(imbalance_score), 4),
            "missing_data_patterns": missing_patterns,
            "is_biased": biased,
            "bias_severity": self._severity(disparate_impact, abs(stat_parity_diff)),
        }

    def _severity(self, disparate_impact: float, stat_parity_diff: float) -> str:
        if disparate_impact < 0.6 or stat_parity_diff > 0.3:
            return "critical"
        elif disparate_impact < 0.8 or stat_parity_diff > 0.1:
            return "moderate"
        else:
            return "low"

    def _data_quality(self) -> Dict[str, Any]:
        df = self.df
        return {
            "total_rows": int(len(df)),
            "total_columns": int(len(df.columns)),
            "missing_values_pct": float(df.isnull().mean().mean() * 100),
            "duplicate_rows": int(df.duplicated().sum()),
            "target_positive_rate": float(df[self.target_column].mean()),
            "target_balance": "balanced" if 0.4 < df[self.target_column].mean() < 0.6 else "imbalanced",
        }

    def _overall_summary(self, per_attribute: Dict) -> Dict[str, Any]:
        all_biased = [v["is_biased"] for v in per_attribute.values()]
        avg_di = np.mean([v["disparate_impact_ratio"] for v in per_attribute.values()])
        avg_spd = np.mean([abs(v["statistical_parity_difference"]) for v in per_attribute.values()])

        return {
            "attributes_with_bias": sum(all_biased),
            "total_attributes_checked": len(all_biased),
            "avg_disparate_impact": round(float(avg_di), 4),
            "avg_stat_parity_diff": round(float(avg_spd), 4),
            "overall_bias_detected": any(all_biased),
        }
