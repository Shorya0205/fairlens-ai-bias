"""
Gemini Service — calls Gemini 2.5 Flash to generate plain-language bias explanations.
"""
import json
import os
from typing import Any, Dict

try:
    import google.generativeai as genai
    GEMINI_AVAILABLE = True
except ImportError:
    GEMINI_AVAILABLE = False


SYSTEM_PROMPT = """You are FairLens AI, an expert in algorithmic fairness and AI ethics. 
Your job is to explain bias audit results in plain language that any professional — not just 
data scientists — can understand. Be empathetic, clear, and actionable. Never use jargon 
without explaining it. Always give concrete real-world examples of what the bias means for 
actual people."""


def build_user_prompt(audit_results: Dict, use_case: str, fairness_score: float, audit_type: str) -> str:
    per_attr = audit_results.get("results", {}).get("per_attribute", {})

    # Extract key metrics
    metrics_lines = []
    for attr, data in per_attr.items():
        if audit_type == "dataset":
            metrics_lines.append(
                f"- {attr}: Disparate Impact={data.get('disparate_impact_ratio', 'N/A')}, "
                f"Statistical Parity Diff={data.get('statistical_parity_difference', 'N/A')}, "
                f"Severity={data.get('bias_severity', 'N/A')}"
            )
        else:
            metrics_lines.append(
                f"- {attr}: Equalized Odds Diff={data.get('equalized_odds_difference', 'N/A')}, "
                f"FPR Gap={data.get('false_positive_rate_gap', 'N/A')}, "
                f"FNR Gap={data.get('false_negative_rate_gap', 'N/A')}, "
                f"Severity={data.get('bias_severity', 'N/A')}"
            )

    metrics_text = "\n".join(metrics_lines) if metrics_lines else "No detailed metrics available."

    data_quality = audit_results.get("results", {}).get("data_quality", {})
    imbalance_note = ""
    if data_quality:
        imbalance_note = f"Target variable positive rate: {data_quality.get('target_positive_rate', 'N/A'):.1%}"

    return f"""Here are the bias audit results for an AI system used for {use_case}:

Fairness Score: {fairness_score:.0f}/100
Audit type: {audit_type}
Sensitive attributes checked: {list(per_attr.keys())}

Metrics detected:
{metrics_text}
{imbalance_note}

Please respond with:
1. SUMMARY (2-3 sentences): What does this mean in plain English for real people affected by this system?
2. TOP ISSUES (bullet list): The 3 most serious bias problems found, explained simply
3. REAL-WORLD IMPACT: One concrete example of how this bias could harm a real person
4. FIX RECOMMENDATIONS (ranked list): Specific, actionable steps to reduce bias, starting with the easiest
5. URGENCY LEVEL: Low / Medium / High / Critical — with one sentence of justification

Keep the entire response under 400 words. Use simple language."""


# Fallback explanation when Gemini is not available
def fallback_explanation(fairness_score: float, audit_results: Dict, use_case: str) -> Dict:
    per_attr = audit_results.get("results", {}).get("per_attribute", {})
    biased_attrs = [attr for attr, data in per_attr.items() if data.get("is_biased")]

    if fairness_score >= 81:
        urgency = "Low"
        summary = f"The {use_case} system shows generally fair behavior across the tested groups, with only minor disparities detected."
    elif fairness_score >= 61:
        urgency = "Medium"
        summary = f"The {use_case} system shows moderate bias issues that should be addressed before deployment."
    elif fairness_score >= 41:
        urgency = "High"
        summary = f"The {use_case} system has significant bias that could meaningfully harm people in affected groups."
    else:
        urgency = "Critical"
        summary = f"The {use_case} system has critical fairness problems that are likely causing real harm right now."

    top_issues = []
    for attr in biased_attrs[:3]:
        data = per_attr[attr]
        if "disparate_impact_ratio" in data:
            di = data["disparate_impact_ratio"]
            top_issues.append(
                f"**{attr}**: Disparate Impact of {di:.2f} means one group is {di:.0%} as likely "
                f"to get a positive outcome — below the 80% fairness threshold."
            )

    recommendations = [
        "**Collect more representative data** for underrepresented groups (Easiest)",
        "**Apply reweighing** to balance the training data before retraining the model (Medium)",
        "**Use fairness-aware algorithms** like Fairlearn's ExponentiatedGradient for retraining (Medium)",
        "**Conduct regular audits** every 6 months as your user base evolves (Easy)",
        "**Involve affected communities** in defining what fairness means for this use case (Medium)",
    ]

    return {
        "summary": summary,
        "top_issues": top_issues if top_issues else ["Bias detected across multiple sensitive attributes."],
        "real_world_impact": (
            f"A qualified candidate could be rejected by this {use_case} system solely because of "
            f"their {biased_attrs[0] if biased_attrs else 'demographic group'}, "
            "even when their actual qualifications are equivalent to an accepted candidate."
        ),
        "fix_recommendations": recommendations,
        "urgency_level": urgency,
        "source": "FairLens built-in analysis (Gemini API key not configured)",
    }


class GeminiService:
    def __init__(self):
        self.api_key = os.environ.get("GEMINI_API_KEY", "")
        if self.api_key and GEMINI_AVAILABLE:
            genai.configure(api_key=self.api_key)
            self.model = genai.GenerativeModel(
                model_name="gemini-2.5-flash",
                system_instruction=SYSTEM_PROMPT,
            )
        else:
            self.model = None

    def explain(self, audit_results: Dict, use_case: str, fairness_score: float, audit_type: str) -> Dict:
        if not self.model:
            return fallback_explanation(fairness_score, audit_results, use_case)

        prompt = build_user_prompt(audit_results, use_case, fairness_score, audit_type)

        try:
            response = self.model.generate_content(prompt)
            raw_text = response.text

            # Parse sections from response
            sections = self._parse_sections(raw_text)
            sections["source"] = "Gemini 2.5 Flash"
            return sections
        except Exception as e:
            fallback = fallback_explanation(fairness_score, audit_results, use_case)
            fallback["error"] = str(e)
            return fallback

    def _parse_sections(self, text: str) -> Dict:
        """Parse structured sections from Gemini's response."""
        lines = text.strip().split("\n")
        result = {
            "raw": text,
            "summary": "",
            "top_issues": [],
            "real_world_impact": "",
            "fix_recommendations": [],
            "urgency_level": "Medium",
        }

        current_section = None
        for line in lines:
            line = line.strip()
            if not line:
                continue
            if "SUMMARY" in line.upper():
                current_section = "summary"
            elif "TOP ISSUES" in line.upper():
                current_section = "top_issues"
            elif "REAL-WORLD" in line.upper() or "REAL WORLD" in line.upper():
                current_section = "real_world_impact"
            elif "FIX RECOMMENDATIONS" in line.upper() or "RECOMMENDATIONS" in line.upper():
                current_section = "fix_recommendations"
            elif "URGENCY" in line.upper():
                current_section = "urgency"
                # Extract urgency level from same line
                for level in ["Critical", "High", "Medium", "Low"]:
                    if level.lower() in line.lower():
                        result["urgency_level"] = level
                        break
            elif current_section == "summary" and line and not line.startswith("#"):
                result["summary"] += line + " "
            elif current_section == "top_issues" and (line.startswith("-") or line.startswith("•") or line.startswith("*")):
                result["top_issues"].append(line.lstrip("-•* "))
            elif current_section == "real_world_impact" and line and not line.startswith("#"):
                result["real_world_impact"] += line + " "
            elif current_section == "fix_recommendations" and (line[0].isdigit() or line.startswith("-")):
                result["fix_recommendations"].append(line.lstrip("0123456789.-) "))
            elif current_section == "urgency" and line and not line.startswith("#"):
                result["urgency_justification"] = line

        result["summary"] = result["summary"].strip()
        result["real_world_impact"] = result["real_world_impact"].strip()
        return result
