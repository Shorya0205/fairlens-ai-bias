#!/usr/bin/env python3
"""
FairLens Demo Script
====================
Demonstrates the full audit pipeline in under 2 minutes.
Run: python demo.py

Requires the FairLens API to be running at http://localhost:8080
Start it with: cd backend && uvicorn main:app --port 8080
"""
import json
import time

import httpx

BASE_URL = "http://localhost:8080"


def separator(title=""):
    print("\n" + "=" * 60)
    if title:
        print(f"  {title}")
        print("=" * 60)


def demo():
    print("\n🔍 FAIRLENS — AI Bias Detection Demo")
    print("   Analyzing hiring dataset for gender bias...")

    # ── Step 1: Dataset Audit ──────────────────────────────────────
    separator("STEP 1: Dataset Bias Audit")
    print("Uploading hiring_bias_demo.csv...")

    with open("hiring_bias_demo.csv", "rb") as f:
        response = httpx.post(
            f"{BASE_URL}/api/audit/dataset",
            files={"file": ("hiring_bias_demo.csv", f, "text/csv")},
            data={
                "sensitive_attributes": json.dumps(["gender"]),
                "target_column": "hired",
                "use_case": "employee hiring decisions",
            },
            timeout=60,
        )

    if response.status_code != 200:
        print(f"Error: {response.text}")
        return

    dataset_result = response.json()
    score = dataset_result["fairness_score"]
    label = dataset_result["score_label"]

    print(f"\n📊 Dataset Audit Complete")
    print(f"   Fairness Score: {score}/100 ({label})")

    gender_data = dataset_result["results"]["per_attribute"].get("gender", {})
    di = gender_data.get("disparate_impact_ratio", "N/A")
    spd = gender_data.get("statistical_parity_difference", "N/A")

    print(f"\n   Gender Bias Metrics:")
    print(f"   ├─ Disparate Impact Ratio: {di}")
    print(f"   │   (< 0.8 = biased | 0.8 threshold | found: {di})")
    print(f"   ├─ Statistical Parity Diff: {spd}")
    print(f"   └─ Bias Severity: {gender_data.get('bias_severity', 'N/A').upper()}")

    groups = gender_data.get("groups", {})
    print("\n   Hire Rates by Group:")
    for group, stats in groups.items():
        rate = stats.get("positive_rate", 0)
        bar = "█" * int(rate * 30)
        print(f"   {group:8s}: {bar} {rate:.1%}")

    # ── Step 2: Model Audit ────────────────────────────────────────
    separator("STEP 2: ML Model Bias Audit")
    print("Uploading hiring_model.pkl...")

    with open("hiring_model.pkl", "rb") as mf, open("hiring_bias_demo.csv", "rb") as df:
        response = httpx.post(
            f"{BASE_URL}/api/audit/model",
            files={
                "model_file": ("hiring_model.pkl", mf, "application/octet-stream"),
                "dataset_file": ("hiring_bias_demo.csv", df, "text/csv"),
            },
            data={
                "sensitive_attributes": json.dumps(["gender"]),
                "target_column": "hired",
                "use_case": "employee hiring decisions",
            },
            timeout=60,
        )

    if response.status_code != 200:
        print(f"Error: {response.text}")
        return

    model_result = response.json()
    m_score = model_result["fairness_score"]
    m_label = model_result["score_label"]

    print(f"\n🤖 Model Audit Complete")
    print(f"   Fairness Score: {m_score}/100 ({m_label})")

    m_gender = model_result["results"]["per_attribute"].get("gender", {})
    print(f"\n   Predictive Fairness Metrics:")
    print(f"   ├─ Equalized Odds Difference: {m_gender.get('equalized_odds_difference', 'N/A')}")
    print(f"   ├─ Demographic Parity Diff:   {m_gender.get('demographic_parity_difference', 'N/A')}")
    print(f"   ├─ False Positive Rate Gap:   {m_gender.get('false_positive_rate_gap', 'N/A')}")
    print(f"   └─ False Negative Rate Gap:   {m_gender.get('false_negative_rate_gap', 'N/A')}")

    # ── Step 3: Gemini Explanation ─────────────────────────────────
    separator("STEP 3: AI-Powered Explanation (Gemini)")
    print("Generating plain-language explanation...")

    explain_payload = {
        "audit_results": dataset_result,
        "use_case": "employee hiring decisions",
        "fairness_score": score,
        "audit_type": "dataset",
    }

    response = httpx.post(
        f"{BASE_URL}/api/explain",
        json=explain_payload,
        timeout=60,
    )

    if response.status_code != 200:
        print(f"Error: {response.text}")
        return

    explanation = response.json()["explanation"]

    print(f"\n💬 FairLens AI Explanation:")
    print(f"\n   Source: {explanation.get('source', 'AI')}")
    print(f"\n   SUMMARY:\n   {explanation.get('summary', '')}")

    print(f"\n   TOP ISSUES:")
    for issue in explanation.get("top_issues", []):
        print(f"   • {issue}")

    print(f"\n   REAL-WORLD IMPACT:\n   {explanation.get('real_world_impact', '')}")

    print(f"\n   FIX RECOMMENDATIONS:")
    for i, rec in enumerate(explanation.get("fix_recommendations", []), 1):
        print(f"   {i}. {rec}")

    print(f"\n   ⚠️  URGENCY: {explanation.get('urgency_level', 'High')}")

    # ── Summary ────────────────────────────────────────────────────
    separator("DEMO COMPLETE")
    print(f"   Dataset Fairness Score:  {score}/100 ({label})")
    print(f"   Model Fairness Score:    {m_score}/100 ({m_label})")
    print(f"   Disparate Impact Found:  {di} (threshold: 0.8)")
    print(f"\n   The hiring AI discriminates against female candidates.")
    print(f"   Female applicants are only {float(di):.0%} as likely to be hired.")
    print(f"\n   FairLens detected this in seconds. 🔍\n")


if __name__ == "__main__":
    try:
        demo()
    except httpx.ConnectError:
        print("\n❌ Could not connect to FairLens API.")
        print("   Start it with: cd backend && uvicorn main:app --port 8080\n")
