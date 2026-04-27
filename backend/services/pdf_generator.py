"""
PDF Report Generator for FairLens.
Produces a professional multi-page audit report using reportlab.
"""
import io
import math
from datetime import datetime
from typing import Any, Dict, Optional

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    BaseDocTemplate,
    Frame,
    HRFlowable,
    PageTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
)
from reportlab.platypus.flowables import Flowable

# ── Colour palette ────────────────────────────────────────────────
C_NAVY      = colors.HexColor("#0A0F1E")
C_NAVY2     = colors.HexColor("#0F1729")
C_FAIR      = colors.HexColor("#10B981")
C_CRITICAL  = colors.HexColor("#EF4444")
C_MODERATE  = colors.HexColor("#F59E0B")
C_INFO      = colors.HexColor("#3B82F6")
C_PURPLE    = colors.HexColor("#8B5CF6")
C_TEXT      = colors.HexColor("#1e293b")
C_MUTED     = colors.HexColor("#64748b")
C_LIGHT     = colors.HexColor("#f1f5f9")
C_BORDER    = colors.HexColor("#e2e8f0")
C_WHITE     = colors.white


def score_color(score: float):
    if score >= 81: return C_FAIR
    if score >= 61: return C_INFO
    if score >= 41: return C_MODERATE
    return C_CRITICAL


def score_label(score: float) -> str:
    if score >= 81: return "Fair"
    if score >= 61: return "Moderate"
    if score >= 41: return "Concerning"
    return "Critical"


# ── Custom Flowables ─────────────────────────────────────────────

class GaugeFlowable(Flowable):
    """SVG-style circular gauge drawn with ReportLab canvas primitives."""

    def __init__(self, score: float, size: float = 110):
        super().__init__()
        self.score = score
        self.size  = size
        self.width  = size
        self.height = size

    def draw(self):
        c    = self.canv
        cx   = self.size / 2
        cy   = self.size / 2
        r    = self.size / 2 - 10
        col  = score_color(self.score)
        lbl  = score_label(self.score)

        # Background arc (grey track) — 270° sweep from 225° to -45°
        c.setStrokeColor(C_BORDER)
        c.setLineWidth(10)
        c.arc(cx - r, cy - r, cx + r, cy + r, startAng=225, extent=-270)

        # Filled arc
        filled_extent = -270 * (self.score / 100)
        c.setStrokeColor(col)
        c.setLineWidth(10)
        c.arc(cx - r, cy - r, cx + r, cy + r, startAng=225, extent=filled_extent)

        # Score number
        c.setFont("Helvetica-Bold", 22)
        c.setFillColor(col)
        c.drawCentredString(cx, cy + 4, str(int(self.score)))

        # "/100" sub-label
        c.setFont("Helvetica", 8)
        c.setFillColor(C_MUTED)
        c.drawCentredString(cx, cy - 8, "/ 100")

        # Label pill
        pill_w, pill_h = 52, 14
        pill_x = cx - pill_w / 2
        pill_y = cy - 26
        c.setFillColor(col)
        c.roundRect(pill_x, pill_y, pill_w, pill_h, 5, fill=1, stroke=0)
        c.setFont("Helvetica-Bold", 7)
        c.setFillColor(C_WHITE)
        c.drawCentredString(cx, pill_y + 4, lbl.upper())


class HorizontalBar(Flowable):
    """A labeled horizontal bar for group comparisons."""

    def __init__(self, label: str, value: float, max_value: float = 1.0,
                 color=None, width: float = 380, height: float = 20):
        super().__init__()
        self.label     = label
        self.value     = value
        self.max_value = max_value
        self.bar_color = color or C_FAIR
        self.width     = width
        self.height    = height

    def draw(self):
        c       = self.canv
        bar_w   = self.width - 120  # leave room for label + value
        fill_w  = bar_w * min(self.value / self.max_value, 1.0)

        # Label
        c.setFont("Helvetica", 8)
        c.setFillColor(C_TEXT)
        c.drawString(0, 5, self.label[:18])

        # Track
        c.setFillColor(C_LIGHT)
        c.roundRect(90, 3, bar_w, 12, 4, fill=1, stroke=0)

        # Fill
        if fill_w > 0:
            c.setFillColor(self.bar_color)
            c.roundRect(90, 3, fill_w, 12, 4, fill=1, stroke=0)

        # Value label
        c.setFont("Helvetica-Bold", 8)
        c.setFillColor(self.bar_color)
        c.drawRightString(self.width, 5, f"{self.value:.1%}")


# ── Style helpers ────────────────────────────────────────────────

def _styles():
    base = getSampleStyleSheet()

    def s(name, **kw):
        return ParagraphStyle(name, **kw)

    return {
        "h1": s("H1", fontName="Helvetica-Bold", fontSize=22,
                 textColor=C_NAVY, spaceAfter=6, alignment=TA_LEFT),
        "h2": s("H2", fontName="Helvetica-Bold", fontSize=14,
                 textColor=C_NAVY, spaceAfter=4, spaceBefore=14),
        "h3": s("H3", fontName="Helvetica-Bold", fontSize=11,
                 textColor=C_TEXT, spaceAfter=3, spaceBefore=8),
        "body": s("Body", fontName="Helvetica", fontSize=9,
                  textColor=C_TEXT, spaceAfter=4, leading=14),
        "muted": s("Muted", fontName="Helvetica", fontSize=8,
                   textColor=C_MUTED, spaceAfter=2),
        "mono": s("Mono", fontName="Courier", fontSize=8,
                  textColor=C_TEXT, spaceAfter=2),
        "tag": s("Tag", fontName="Helvetica-Bold", fontSize=8,
                 textColor=C_PURPLE, spaceAfter=2),
        "center": s("Ctr", fontName="Helvetica", fontSize=9,
                    textColor=C_TEXT, alignment=TA_CENTER),
        "bullet": s("Bul", fontName="Helvetica", fontSize=9,
                    textColor=C_TEXT, leftIndent=12, spaceAfter=3,
                    leading=14, bulletIndent=0),
    }


def _header_footer(canvas, doc):
    """Draw page header and footer on every page."""
    W, H = A4
    canvas.saveState()

    # Header bar
    canvas.setFillColor(C_NAVY)
    canvas.rect(0, H - 28*mm, W, 28*mm, fill=1, stroke=0)

    canvas.setFont("Helvetica-Bold", 14)
    canvas.setFillColor(C_WHITE)
    canvas.drawString(20*mm, H - 16*mm, "FairLens")

    canvas.setFont("Helvetica", 9)
    canvas.setFillColor(C_FAIR)
    canvas.drawString(20*mm, H - 23*mm, "AI Bias Detection & Auditing Platform")

    canvas.setFont("Helvetica", 8)
    canvas.setFillColor(colors.HexColor("#94a3b8"))
    canvas.drawRightString(W - 20*mm, H - 16*mm, "UN SDG Goal 10 — Reduced Inequalities")
    canvas.drawRightString(W - 20*mm, H - 23*mm,
                           datetime.now().strftime("%B %d, %Y"))

    # Footer
    canvas.setFillColor(C_LIGHT)
    canvas.rect(0, 0, W, 14*mm, fill=1, stroke=0)
    canvas.setFont("Helvetica", 7)
    canvas.setFillColor(C_MUTED)
    canvas.drawString(20*mm, 5*mm, f"FairLens Audit Report  ·  Page {doc.page}  ·  Confidential")
    canvas.drawRightString(W - 20*mm, 5*mm,
                           f"Report generated {datetime.now().strftime('%Y-%m-%d %H:%M UTC')}")

    canvas.restoreState()


# ── Main generator ───────────────────────────────────────────────

class PDFReportGenerator:

    def generate(self, report: Dict[str, Any], explanation: Optional[Dict] = None) -> bytes:
        buf = io.BytesIO()
        W, H = A4

        doc = BaseDocTemplate(
            buf, pagesize=A4,
            leftMargin=20*mm, rightMargin=20*mm,
            topMargin=34*mm, bottomMargin=20*mm,
        )

        frame = Frame(doc.leftMargin, doc.bottomMargin,
                      doc.width, doc.height, id="main")
        template = PageTemplate(id="main", frames=[frame],
                                onPage=_header_footer)
        doc.addPageTemplates([template])

        ST   = _styles()
        story = []

        # ── Page 1: Title + Score ─────────────────────────────────
        story += self._title_section(report, ST)
        story += self._score_section(report, ST)
        story += self._metadata_table(report, ST)

        # ── Page 2: AI Explanation ────────────────────────────────
        if explanation:
            story += self._explanation_section(explanation, ST)

        # ── Page 3+: Per-attribute metrics ────────────────────────
        per_attr = report.get("results", {}).get("per_attribute", {})
        for attr, data in per_attr.items():
            story += self._attribute_section(attr, data,
                                             report.get("audit_type", "dataset"), ST)

        # ── Last page: Methodology ────────────────────────────────
        story += self._methodology_section(ST)

        doc.build(story)
        return buf.getvalue()

    # ── Section builders ──────────────────────────────────────────

    def _title_section(self, report, ST):
        items = []
        audit_type = report.get("audit_type", "dataset").title()
        fname = report.get("file_name") or report.get("model_name", "Audit")

        items.append(Paragraph(f"Fairness Audit Report", ST["h1"]))
        items.append(Paragraph(
            f"{audit_type} Audit &nbsp;·&nbsp; {fname}",
            ST["muted"]))
        items.append(HRFlowable(width="100%", thickness=1,
                                color=C_BORDER, spaceAfter=10))
        return items

    def _score_section(self, report, ST):
        score = report.get("fairness_score", 0)
        label = report.get("score_label", score_label(score))
        col   = score_color(score)

        # Score summary table: gauge on left, summary on right
        gauge = GaugeFlowable(score, size=110)

        overall  = report.get("results", {}).get("overall", {})
        n_attrs  = overall.get("total_attributes_checked", 0)
        n_biased = overall.get("attributes_with_bias", 0)
        use_case = report.get("use_case", "general decision-making")
        rows_    = report.get("total_rows", 0)

        right_content = [
            Paragraph("<b>Fairness Score</b>", ST["h2"]),
            Paragraph(
                f"<font color='#{col.hexval()[2:]}' size=28><b>{int(score)}</b></font>"
                f"<font color='#64748b' size=10> / 100 &nbsp;·&nbsp; {label}</font>",
                ST["body"]),
            Spacer(1, 6),
            Paragraph(f"<b>Use case:</b> {use_case}", ST["body"]),
            Paragraph(f"<b>Dataset rows:</b> {rows_:,}", ST["body"]),
            Paragraph(f"<b>Attributes checked:</b> {n_attrs}", ST["body"]),
            Paragraph(
                f"<b>Biased attributes:</b> "
                f"<font color='#EF4444'><b>{n_biased}</b></font> / {n_attrs}",
                ST["body"]),
        ]

        tbl = Table([[gauge, right_content]],
                    colWidths=[120, doc_width() - 120])
        tbl.setStyle(TableStyle([
            ("VALIGN", (0,0), (-1,-1), "MIDDLE"),
            ("LEFTPADDING",  (0,0), (-1,-1), 0),
            ("RIGHTPADDING", (0,0), (-1,-1), 0),
        ]))

        return [tbl, Spacer(1, 10)]

    def _metadata_table(self, report, ST):
        data_q  = report.get("results", {}).get("data_quality", {})
        attrs   = report.get("sensitive_attributes", [])
        target  = report.get("target_column", "—")
        rid     = report.get("report_id", "—")

        rows = [
            ["Report ID",            rid],
            ["Audit type",           report.get("audit_type", "—").title()],
            ["File",                 report.get("file_name") or report.get("model_name", "—")],
            ["Target column",        target],
            ["Sensitive attributes", ", ".join(attrs) if attrs else "—"],
            ["Total rows",           f"{report.get('total_rows', 0):,}"],
        ]
        if data_q:
            rows += [
                ["Missing values",   f"{data_q.get('missing_values_pct', 0):.1f}%"],
                ["Duplicate rows",   str(data_q.get("duplicate_rows", 0))],
                ["Class balance",    data_q.get("target_balance", "—")],
            ]

        tbl_data = [[Paragraph(f"<b>{k}</b>", ST["muted"]),
                     Paragraph(v, ST["mono"])] for k, v in rows]

        tbl = Table(tbl_data, colWidths=[110, doc_width() - 110])
        tbl.setStyle(TableStyle([
            ("BACKGROUND", (0,0), (-1,-1), C_LIGHT),
            ("ROWBACKGROUNDS", (0,0), (-1,-1), [C_WHITE, C_LIGHT]),
            ("FONTSIZE",   (0,0), (-1,-1), 8),
            ("TOPPADDING", (0,0), (-1,-1), 4),
            ("BOTTOMPADDING", (0,0), (-1,-1), 4),
            ("LEFTPADDING", (0,0), (-1,-1), 8),
            ("GRID", (0,0), (-1,-1), 0.3, C_BORDER),
            ("ROUNDEDCORNERS", [4]),
        ]))
        return [tbl, Spacer(1, 14)]

    def _explanation_section(self, explanation, ST):
        items = []
        items.append(Paragraph("AI-Powered Explanation", ST["h2"]))
        items.append(Paragraph(
            f"<font color='#8B5CF6'><b>✦ FairLens AI</b></font>  "
            f"<font color='#64748b'>({explanation.get('source', 'AI')})</font>",
            ST["tag"]))
        items.append(Spacer(1, 4))

        urgency = explanation.get("urgency_level", "Medium")
        urg_col = {"Critical":"#EF4444","High":"#F59E0B",
                   "Medium":"#3B82F6","Low":"#10B981"}.get(urgency, "#3B82F6")
        items.append(Paragraph(
            f"<b>Urgency:</b> <font color='{urg_col}'><b>{urgency}</b></font>",
            ST["body"]))

        summary = explanation.get("summary", "")
        if summary:
            items.append(Spacer(1, 6))
            items.append(Paragraph("<b>Summary</b>", ST["h3"]))

            # Highlight box
            box_tbl = Table([[Paragraph(summary, ST["body"])]],
                            colWidths=[doc_width()])
            box_tbl.setStyle(TableStyle([
                ("BACKGROUND",    (0,0), (-1,-1), colors.HexColor("#f5f3ff")),
                ("LEFTPADDING",   (0,0), (-1,-1), 10),
                ("RIGHTPADDING",  (0,0), (-1,-1), 10),
                ("TOPPADDING",    (0,0), (-1,-1), 8),
                ("BOTTOMPADDING", (0,0), (-1,-1), 8),
                ("LINEBEFORE",    (0,0), (0,-1),  3, C_PURPLE),
                ("ROUNDEDCORNERS", [4]),
            ]))
            items.append(box_tbl)

        issues = explanation.get("top_issues", [])
        if issues:
            items.append(Spacer(1, 8))
            items.append(Paragraph("<b>Top Issues</b>", ST["h3"]))
            for i, issue in enumerate(issues, 1):
                clean = issue.replace("**", "")
                items.append(Paragraph(f"{i}.  {clean}", ST["bullet"]))

        impact = explanation.get("real_world_impact", "")
        if impact:
            items.append(Spacer(1, 6))
            items.append(Paragraph("<b>Real-World Impact</b>", ST["h3"]))
            box = Table([[Paragraph(impact, ST["body"])]],
                        colWidths=[doc_width()])
            box.setStyle(TableStyle([
                ("BACKGROUND",    (0,0), (-1,-1), colors.HexColor("#fef2f2")),
                ("LEFTPADDING",   (0,0), (-1,-1), 10),
                ("RIGHTPADDING",  (0,0), (-1,-1), 10),
                ("TOPPADDING",    (0,0), (-1,-1), 8),
                ("BOTTOMPADDING", (0,0), (-1,-1), 8),
                ("LINEBEFORE",    (0,0), (0,-1),  3, C_CRITICAL),
                ("ROUNDEDCORNERS", [4]),
            ]))
            items.append(box)

        recs = explanation.get("fix_recommendations", [])
        if recs:
            items.append(Spacer(1, 8))
            items.append(Paragraph("<b>Fix Recommendations</b>", ST["h3"]))
            for i, rec in enumerate(recs, 1):
                clean = rec.replace("**", "")
                diff  = ("Easy" if "easy" in rec.lower() or "easiest" in rec.lower()
                         else "Medium" if "medium" in rec.lower() else "Hard")
                diff_col = {"Easy": "#10B981", "Medium": "#F59E0B", "Hard": "#EF4444"}[diff]
                items.append(Paragraph(
                    f"{i}.  {clean}  "
                    f"<font color='{diff_col}'>[{diff}]</font>",
                    ST["bullet"]))

        items.append(Spacer(1, 14))
        return items

    def _attribute_section(self, attribute, data, audit_type, ST):
        items = []
        severity = data.get("bias_severity", "low")
        sev_col  = {"critical": C_CRITICAL, "moderate": C_MODERATE,
                    "low": C_FAIR}.get(severity, C_FAIR)
        sev_hex  = f"#{sev_col.hexval()[2:]}"

        items.append(HRFlowable(width="100%", thickness=0.5,
                                color=C_BORDER, spaceBefore=6, spaceAfter=6))
        items.append(Paragraph(
            f"Attribute: <b>{attribute.title()}</b>  "
            f"<font color='{sev_hex}'>[{severity.upper()}]</font>",
            ST["h2"]))

        # Group bars
        groups = data.get("groups", {})
        if groups:
            items.append(Paragraph("<b>Outcome Rates by Group</b>", ST["h3"]))
            rates = {g: (s.get("positive_rate") or s.get("selection_rate") or 0)
                     for g, s in groups.items()}
            max_rate = max(rates.values()) if rates else 1.0

            for group, rate in rates.items():
                bar_col = C_FAIR if rate == max_rate else C_CRITICAL
                items.append(HorizontalBar(
                    label=group.title(),
                    value=rate,
                    max_value=max(max_rate, 0.01),
                    color=bar_col,
                    width=doc_width(),
                    height=20,
                ))
                items.append(Spacer(1, 2))

        # Metrics table
        items.append(Spacer(1, 8))
        items.append(Paragraph("<b>Fairness Metrics</b>", ST["h3"]))

        is_dataset = (audit_type == "dataset")
        if is_dataset:
            metric_rows = [
                ["Disparate Impact Ratio",      f"{data.get('disparate_impact_ratio', 0):.4f}",
                 "≥ 0.8", "FAIL" if data.get('disparate_impact_ratio', 1) < 0.8 else "PASS"],
                ["Statistical Parity Diff",     f"{abs(data.get('statistical_parity_difference', 0)):.4f}",
                 "≤ 0.1", "FAIL" if abs(data.get('statistical_parity_difference', 0)) > 0.1 else "PASS"],
                ["Class Imbalance Score",        f"{data.get('class_imbalance_score', 0):.4f}",
                 "< 0.5", "WARN" if data.get('class_imbalance_score', 0) > 0.5 else "OK"],
            ]
        else:
            metric_rows = [
                ["Equalized Odds Difference",   f"{data.get('equalized_odds_difference', 0):.4f}",
                 "≤ 0.1", "FAIL" if data.get('equalized_odds_difference', 0) > 0.1 else "PASS"],
                ["Demographic Parity Diff",     f"{data.get('demographic_parity_difference', 0):.4f}",
                 "≤ 0.1", "FAIL" if data.get('demographic_parity_difference', 0) > 0.1 else "PASS"],
                ["FPR Gap",                     f"{data.get('false_positive_rate_gap', 0):.4f}",
                 "≤ 0.1", "FAIL" if data.get('false_positive_rate_gap', 0) > 0.1 else "PASS"],
                ["FNR Gap",                     f"{data.get('false_negative_rate_gap', 0):.4f}",
                 "≤ 0.1", "FAIL" if data.get('false_negative_rate_gap', 0) > 0.1 else "PASS"],
                ["Disparate Impact Ratio",      f"{data.get('disparate_impact_ratio', 0):.4f}",
                 "≥ 0.8", "FAIL" if data.get('disparate_impact_ratio', 1) < 0.8 else "PASS"],
            ]

        header = [Paragraph(h, ParagraphStyle("th", fontName="Helvetica-Bold",
                             fontSize=8, textColor=C_WHITE))
                  for h in ["Metric", "Value", "Threshold", "Status"]]

        tbl_data = [header]
        for row in metric_rows:
            status = row[3]
            s_col  = "#EF4444" if status == "FAIL" else "#F59E0B" if status == "WARN" else "#10B981"
            tbl_data.append([
                Paragraph(row[0], ST["body"]),
                Paragraph(f"<font name='Courier'>{row[1]}</font>", ST["body"]),
                Paragraph(row[2], ST["muted"]),
                Paragraph(f"<font color='{s_col}'><b>{status}</b></font>", ST["body"]),
            ])

        tbl = Table(tbl_data,
                    colWidths=[doc_width()*0.45, doc_width()*0.18,
                               doc_width()*0.18, doc_width()*0.19])
        tbl.setStyle(TableStyle([
            ("BACKGROUND",    (0,0), (-1,0),  C_NAVY),
            ("ROWBACKGROUNDS",(0,1), (-1,-1), [C_WHITE, C_LIGHT]),
            ("GRID",          (0,0), (-1,-1), 0.3, C_BORDER),
            ("TOPPADDING",    (0,0), (-1,-1), 5),
            ("BOTTOMPADDING", (0,0), (-1,-1), 5),
            ("LEFTPADDING",   (0,0), (-1,-1), 7),
        ]))
        items.append(tbl)
        items.append(Spacer(1, 10))
        return items

    def _methodology_section(self, ST):
        items = [
            HRFlowable(width="100%", thickness=1, color=C_BORDER,
                       spaceBefore=10, spaceAfter=10),
            Paragraph("Methodology & Thresholds", ST["h2"]),
            Paragraph(
                "FairLens uses industry-standard fairness metrics to detect bias across "
                "sensitive attributes. The following thresholds are applied:",
                ST["body"]),
            Spacer(1, 6),
        ]

        method_rows = [
            ["Disparate Impact Ratio",     "≥ 0.80", "4/5ths rule (EEOC Uniform Guidelines)"],
            ["Statistical Parity Diff",    "≤ 0.10", "Max acceptable outcome gap between groups"],
            ["Equalized Odds Diff",        "≤ 0.10", "Equal TPR & FPR across groups"],
            ["Demographic Parity Diff",    "≤ 0.10", "Equal positive prediction rates"],
            ["FPR / FNR Gap",              "≤ 0.10", "Equal error rates across groups"],
        ]

        header = [Paragraph(h, ParagraphStyle("th2", fontName="Helvetica-Bold",
                             fontSize=8, textColor=C_WHITE))
                  for h in ["Metric", "Threshold", "Meaning"]]
        tbl_data = [header] + [
            [Paragraph(r[0], ST["body"]),
             Paragraph(r[1], ST["mono"]),
             Paragraph(r[2], ST["muted"])] for r in method_rows
        ]

        tbl = Table(tbl_data, colWidths=[doc_width()*0.35,
                                         doc_width()*0.15,
                                         doc_width()*0.50])
        tbl.setStyle(TableStyle([
            ("BACKGROUND",    (0,0), (-1,0),  C_NAVY),
            ("ROWBACKGROUNDS",(0,1), (-1,-1), [C_WHITE, C_LIGHT]),
            ("GRID",          (0,0), (-1,-1), 0.3, C_BORDER),
            ("TOPPADDING",    (0,0), (-1,-1), 4),
            ("BOTTOMPADDING", (0,0), (-1,-1), 4),
            ("LEFTPADDING",   (0,0), (-1,-1), 7),
        ]))
        items.append(tbl)
        items.append(Spacer(1, 10))
        items.append(Paragraph(
            "Fairness Score Formula: score = 100 − weighted_average(violations)  "
            "· Weights: Disparate Impact 30%, Equalized Odds 30%, "
            "Statistical Parity 20%, Data Balance 20%",
            ST["muted"]))
        items.append(Spacer(1, 6))
        items.append(Paragraph(
            "This report was generated automatically by FairLens. "
            "It is intended as a diagnostic tool and should be reviewed alongside "
            "domain expertise. FairLens does not constitute legal advice.",
            ST["muted"]))
        return items


def doc_width():
    """Usable content width on A4 with 20mm margins each side."""
    return A4[0] - 40*mm
