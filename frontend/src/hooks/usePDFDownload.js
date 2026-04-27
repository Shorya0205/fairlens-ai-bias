/**
 * Client-side PDF generation using jsPDF.
 * Works entirely in the browser — no backend needed.
 */

const loadJsPDF = () =>
  new Promise((resolve, reject) => {
    if (window.jspdf) { resolve(window.jspdf.jsPDF); return }
    const script = document.createElement('script')
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'
    script.onload  = () => resolve(window.jspdf.jsPDF)
    script.onerror = () => reject(new Error('jsPDF failed to load'))
    document.head.appendChild(script)
  })

function scoreColor(score) {
  if (score >= 81) return [16, 185, 129]   // green
  if (score >= 61) return [59, 130, 246]   // blue
  if (score >= 41) return [245, 158, 11]   // amber
  return [239, 68, 68]                      // red
}

function scoreLabel(score) {
  if (score >= 81) return 'Fair'
  if (score >= 61) return 'Moderate'
  if (score >= 41) return 'Concerning'
  return 'Critical'
}

function wrapText(doc, text, x, y, maxWidth, lineHeight = 6) {
  const lines = doc.splitTextToSize(String(text || ''), maxWidth)
  lines.forEach((line, i) => doc.text(line, x, y + i * lineHeight))
  return y + lines.length * lineHeight
}

export async function downloadReportPDF(report, explanation) {
  const JsPDF = await loadJsPDF()
  const doc   = new JsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })

  const W  = 210
  const mL = 20   // left margin
  const mR = 20   // right margin
  const cW = W - mL - mR  // content width
  const score   = report?.fairness_score ?? 0
  const sCol    = scoreColor(score)
  const sLabel  = scoreLabel(score)
  const sColHex = `#${sCol.map(c => c.toString(16).padStart(2,'0')).join('')}`

  /* ── Helpers ──────────────────────────────────────────────────── */
  const navy   = [10, 15, 30]
  const fair   = [16, 185, 129]
  const muted  = [100, 116, 139]
  const border = [226, 232, 240]
  const light  = [241, 245, 249]
  const white  = [255, 255, 255]
  const text   = [30, 41, 59]

  let y = 0  // current Y cursor

  const header = (pageNum) => {
    // Navy header bar
    doc.setFillColor(...navy)
    doc.rect(0, 0, W, 22, 'F')
    // Logo
    doc.setFontSize(14).setFont('helvetica', 'bold').setTextColor(...white)
    doc.text('FairLens', mL, 10)
    doc.setFontSize(8).setFont('helvetica', 'normal').setTextColor(...fair)
    doc.text('AI Bias Detection & Auditing Platform', mL, 16)
    // Right side
    doc.setFontSize(7).setTextColor(180, 190, 210)
    doc.text('UN SDG Goal 10 — Reduced Inequalities', W - mR, 10, { align: 'right' })
    doc.text(new Date().toLocaleDateString('en-IN', { year:'numeric', month:'long', day:'numeric' }), W - mR, 16, { align: 'right' })
    // Footer
    doc.setFillColor(...light)
    doc.rect(0, 282, W, 15, 'F')
    doc.setFontSize(7).setTextColor(...muted)
    doc.text(`FairLens Audit Report  ·  Page ${pageNum}  ·  Confidential`, mL, 289)
    doc.text(`Generated ${new Date().toISOString().slice(0,19).replace('T',' ')} UTC`, W - mR, 289, { align: 'right' })
    y = 30
  }

  const section = (title) => {
    if (y > 240) { doc.addPage(); header(doc.internal.getNumberOfPages()) }
    doc.setFontSize(12).setFont('helvetica', 'bold').setTextColor(...navy)
    doc.text(title, mL, y)
    y += 2
    doc.setDrawColor(...border).setLineWidth(0.3)
    doc.line(mL, y, W - mR, y)
    y += 6
  }

  const row = (label, value, labelW = 55) => {
    if (y > 265) { doc.addPage(); header(doc.internal.getNumberOfPages()) }
    doc.setFontSize(8).setFont('helvetica', 'normal').setTextColor(...muted)
    doc.text(label, mL, y)
    doc.setFont('courier', 'normal').setTextColor(...text)
    doc.text(String(value ?? '—'), mL + labelW, y)
    y += 6
  }

  const highlightBox = (txt, bgColor, lineColor, pad = 4) => {
    doc.setFillColor(...bgColor)
    doc.setDrawColor(...lineColor)
    doc.setLineWidth(0)
    const lines  = doc.splitTextToSize(txt, cW - pad * 2 - 4)
    const boxH   = lines.length * 5.5 + pad * 2
    if (y + boxH > 268) { doc.addPage(); header(doc.internal.getNumberOfPages()) }
    doc.roundedRect(mL, y, cW, boxH, 2, 2, 'F')
    // Left accent line
    doc.setFillColor(...lineColor)
    doc.rect(mL, y, 2.5, boxH, 'F')
    doc.setFontSize(8).setFont('helvetica', 'normal').setTextColor(...text)
    lines.forEach((l, i) => doc.text(l, mL + pad + 3, y + pad + i * 5.5 + 3))
    y += boxH + 4
  }

  /* ══════════════════════════════════════════════════════════════
     PAGE 1 — Score + Metadata
  ══════════════════════════════════════════════════════════════ */
  header(1)

  // Title
  doc.setFontSize(20).setFont('helvetica', 'bold').setTextColor(...navy)
  doc.text('Fairness Audit Report', mL, y); y += 7
  doc.setFontSize(9).setFont('helvetica', 'normal').setTextColor(...muted)
  doc.text(
    `${(report?.audit_type || 'dataset').charAt(0).toUpperCase() + (report?.audit_type||'dataset').slice(1)} Audit  ·  ${report?.file_name || report?.model_name || 'audit'}`,
    mL, y
  ); y += 10

  // Score gauge (drawn with arcs)
  const gx = mL + 25, gy = y + 25, gr = 22
  // Track arc
  doc.setDrawColor(...border).setLineWidth(5)
  doc.setFillColor(0,0,0,0)

  // Fill arc
  doc.setDrawColor(...sCol).setLineWidth(5)
  const startAngle = 135 * Math.PI / 180
  const sweep      = (270 * score / 100) * Math.PI / 180
  // Draw arc manually via lines
  const steps = 60
  for (let i = 0; i < steps; i++) {
    const a1 = startAngle + (sweep * i / steps)
    const a2 = startAngle + (sweep * (i+1) / steps)
    doc.setDrawColor(...border)
    doc.line(
      gx + gr * Math.cos(startAngle + (270 * Math.PI/180) * i/steps),
      gy + gr * Math.sin(startAngle + (270 * Math.PI/180) * i/steps),
      gx + gr * Math.cos(startAngle + (270 * Math.PI/180) * (i+1)/steps),
      gy + gr * Math.sin(startAngle + (270 * Math.PI/180) * (i+1)/steps),
    )
  }
  for (let i = 0; i < steps; i++) {
    const t = i / steps
    if (t > score / 100) break
    doc.setDrawColor(...sCol)
    doc.line(
      gx + gr * Math.cos(startAngle + (270 * Math.PI/180) * i/steps),
      gy + gr * Math.sin(startAngle + (270 * Math.PI/180) * i/steps),
      gx + gr * Math.cos(startAngle + (270 * Math.PI/180) * (i+1)/steps),
      gy + gr * Math.sin(startAngle + (270 * Math.PI/180) * (i+1)/steps),
    )
  }
  // Score text
  doc.setFontSize(20).setFont('helvetica', 'bold').setTextColor(...sCol)
  doc.text(String(Math.round(score)), gx, gy + 4, { align: 'center' })
  doc.setFontSize(7).setFont('helvetica', 'normal').setTextColor(...muted)
  doc.text('/ 100', gx, gy + 10, { align: 'center' })
  // Label pill
  doc.setFillColor(...sCol)
  doc.roundedRect(gx - 12, gy + 13, 24, 7, 2, 2, 'F')
  doc.setFontSize(7).setFont('helvetica', 'bold').setTextColor(...white)
  doc.text(sLabel.toUpperCase(), gx, gy + 18, { align: 'center' })

  // Metadata on the right of gauge
  const mx = mL + 60
  const my = y + 4
  doc.setFontSize(8).setFont('helvetica', 'bold').setTextColor(...navy)
  doc.text('Audit Summary', mx, my)

  const meta = [
    ['Use Case',            report?.use_case || 'general'],
    ['Dataset Rows',        (report?.total_rows || 0).toLocaleString()],
    ['Attributes Checked',  (report?.sensitive_attributes || []).join(', ')],
    ['Target Column',       report?.target_column || '—'],
    ['Biased Attributes',   `${report?.results?.overall?.attributes_with_bias ?? 0} / ${report?.results?.overall?.total_attributes_checked ?? 0}`],
    ['Report ID',           report?.report_id || '—'],
  ]
  meta.forEach(([k, v], i) => {
    doc.setFontSize(7.5).setFont('helvetica', 'normal').setTextColor(...muted)
    doc.text(k, mx, my + 8 + i * 7)
    doc.setFont('helvetica', 'bold').setTextColor(...text)
    doc.text(String(v), mx + 45, my + 8 + i * 7)
  })

  y += 58

  // Data quality row
  const dq = report?.results?.data_quality || {}
  if (dq.total_rows) {
    doc.setFillColor(...light)
    doc.roundedRect(mL, y, cW, 14, 2, 2, 'F')
    const dqItems = [
      ['Missing Values', `${(dq.missing_values_pct || 0).toFixed(1)}%`],
      ['Duplicates',     String(dq.duplicate_rows || 0)],
      ['Class Balance',  dq.target_balance || '—'],
      ['Columns',        String(dq.total_columns || '—')],
    ]
    dqItems.forEach(([k, v], i) => {
      const cx2 = mL + 4 + i * (cW / 4)
      doc.setFontSize(7).setFont('helvetica', 'normal').setTextColor(...muted)
      doc.text(k, cx2, y + 5)
      doc.setFont('helvetica', 'bold').setTextColor(...text)
      doc.text(v, cx2, y + 10)
    })
    y += 20
  }

  /* ══════════════════════════════════════════════════════════════
     PAGE 2 — AI Explanation
  ══════════════════════════════════════════════════════════════ */
  if (explanation) {
    doc.addPage(); header(doc.internal.getNumberOfPages())
    section('AI-Powered Explanation  (FairLens AI)')

    // Urgency badge
    const urgency  = explanation.urgency_level || 'Medium'
    const urgColor = {Critical:[239,68,68], High:[249,115,22], Medium:[59,130,246], Low:[16,185,129]}[urgency] || [59,130,246]
    doc.setFillColor(...urgColor)
    doc.roundedRect(mL, y - 2, 28, 7, 2, 2, 'F')
    doc.setFontSize(7).setFont('helvetica', 'bold').setTextColor(...white)
    doc.text(`${urgency.toUpperCase()} URGENCY`, mL + 14, y + 3, { align: 'center' })
    doc.setFontSize(7).setFont('helvetica', 'normal').setTextColor(...muted)
    doc.text(`Source: ${explanation.source || 'FairLens AI'}`, mL + 32, y + 3)
    y += 12

    // Summary
    if (explanation.summary) {
      doc.setFontSize(9).setFont('helvetica', 'bold').setTextColor(...navy)
      doc.text('Summary', mL, y); y += 5
      highlightBox(explanation.summary, [245, 243, 255], [139, 92, 246])
    }

    // Top Issues
    const issues = explanation.top_issues || []
    if (issues.length) {
      doc.setFontSize(9).setFont('helvetica', 'bold').setTextColor(...navy)
      doc.text('Top Issues', mL, y); y += 5
      issues.forEach((issue, i) => {
        if (y > 265) { doc.addPage(); header(doc.internal.getNumberOfPages()) }
        const clean = issue.replace(/\*\*/g, '')
        doc.setFontSize(7.5).setFont('helvetica', 'bold').setTextColor(245, 158, 11)
        doc.text(`${i + 1}.`, mL, y)
        doc.setFont('helvetica', 'normal').setTextColor(...text)
        const lines = doc.splitTextToSize(clean, cW - 10)
        lines.forEach((l, j) => doc.text(l, mL + 6, y + j * 5))
        y += lines.length * 5 + 3
      })
      y += 2
    }

    // Real-world impact
    if (explanation.real_world_impact) {
      doc.setFontSize(9).setFont('helvetica', 'bold').setTextColor(...navy)
      doc.text('Real-World Impact', mL, y); y += 5
      highlightBox(explanation.real_world_impact, [254, 242, 242], [239, 68, 68])
    }

    // Recommendations
    const recs = explanation.fix_recommendations || []
    if (recs.length) {
      doc.setFontSize(9).setFont('helvetica', 'bold').setTextColor(...navy)
      doc.text('Fix Recommendations', mL, y); y += 5
      recs.forEach((rec, i) => {
        if (y > 265) { doc.addPage(); header(doc.internal.getNumberOfPages()) }
        const clean = rec.replace(/\*\*/g, '')
        const diff  = clean.toLowerCase().includes('easy') ? 'Easy'
                    : clean.toLowerCase().includes('medium') ? 'Medium' : 'Hard'
        const dCol  = diff === 'Easy' ? fair : diff === 'Medium' ? [245,158,11] : [239,68,68]
        doc.setFontSize(7.5).setFont('helvetica', 'bold').setTextColor(...navy)
        doc.text(`${i + 1}.`, mL, y)
        const lines = doc.splitTextToSize(clean, cW - 22)
        doc.setFont('helvetica', 'normal').setTextColor(...text)
        lines.forEach((l, j) => doc.text(l, mL + 6, y + j * 5))
        // Difficulty tag
        doc.setFillColor(...dCol)
        doc.roundedRect(W - mR - 14, y - 4, 14, 6, 1, 1, 'F')
        doc.setFontSize(6).setFont('helvetica', 'bold').setTextColor(...white)
        doc.text(diff.toUpperCase(), W - mR - 7, y, { align: 'center' })
        y += lines.length * 5 + 3
      })
    }
  }

  /* ══════════════════════════════════════════════════════════════
     PAGE 3+ — Per-attribute metrics
  ══════════════════════════════════════════════════════════════ */
  const perAttr   = report?.results?.per_attribute || {}
  const auditType = report?.audit_type || 'dataset'

  Object.entries(perAttr).forEach(([attr, data]) => {
    doc.addPage(); header(doc.internal.getNumberOfPages())

    const sevCol = {
      critical: [239,68,68],
      moderate: [245,158,11],
      low:      [16,185,129],
    }[data.bias_severity || 'low'] || [16,185,129]

    section(`Attribute: ${attr.charAt(0).toUpperCase() + attr.slice(1)}`)

    // Severity pill
    doc.setFillColor(...sevCol)
    doc.roundedRect(mL, y - 5, 32, 7, 2, 2, 'F')
    doc.setFontSize(7).setFont('helvetica', 'bold').setTextColor(...white)
    doc.text((data.bias_severity || 'low').toUpperCase(), mL + 16, y, { align: 'center' })
    y += 8

    // Group bars
    const groups = data.groups || {}
    if (Object.keys(groups).length) {
      doc.setFontSize(8).setFont('helvetica', 'bold').setTextColor(...navy)
      doc.text('Outcome Rates by Group', mL, y); y += 5

      const rates  = Object.entries(groups).map(([g, s]) => ({
        name: g,
        rate: auditType === 'dataset' ? (s.positive_rate || 0) : (s.selection_rate || 0),
      }))
      const maxRate = Math.max(...rates.map(r => r.rate), 0.01)

      rates.forEach(({ name, rate }) => {
        if (y > 265) { doc.addPage(); header(doc.internal.getNumberOfPages()) }
        const barCol = rate === maxRate ? fair : [239, 68, 68]
        doc.setFontSize(7.5).setFont('helvetica', 'normal').setTextColor(...text)
        doc.text(name.charAt(0).toUpperCase() + name.slice(1), mL, y + 4)
        // Track
        doc.setFillColor(...light)
        doc.roundedRect(mL + 40, y, cW - 60, 8, 2, 2, 'F')
        // Fill
        const fw = (cW - 60) * (rate / maxRate)
        if (fw > 0) {
          doc.setFillColor(...barCol)
          doc.roundedRect(mL + 40, y, fw, 8, 2, 2, 'F')
        }
        // Value
        doc.setFontSize(7.5).setFont('helvetica', 'bold').setTextColor(...barCol)
        doc.text(`${(rate * 100).toFixed(1)}%`, W - mR, y + 5.5, { align: 'right' })
        y += 13
      })
      y += 3
    }

    // Metrics table
    doc.setFontSize(8).setFont('helvetica', 'bold').setTextColor(...navy)
    doc.text('Fairness Metrics', mL, y); y += 4

    // Table header
    const cols = [cW * 0.45, cW * 0.18, cW * 0.18, cW * 0.19]
    const hLabels = ['Metric', 'Value', 'Threshold', 'Status']
    doc.setFillColor(...navy)
    doc.rect(mL, y, cW, 8, 'F')
    doc.setFontSize(7.5).setFont('helvetica', 'bold').setTextColor(...white)
    let cx2 = mL + 3
    hLabels.forEach((h, i) => { doc.text(h, cx2, y + 5.5); cx2 += cols[i] })
    y += 8

    const isDataset = auditType === 'dataset'
    const metrics   = isDataset ? [
      ['Disparate Impact Ratio',  (data.disparate_impact_ratio ?? 0).toFixed(4),  '≥ 0.8', (data.disparate_impact_ratio ?? 1) < 0.8],
      ['Statistical Parity Diff', Math.abs(data.statistical_parity_difference ?? 0).toFixed(4), '≤ 0.1', Math.abs(data.statistical_parity_difference ?? 0) > 0.1],
      ['Class Imbalance',         (data.class_imbalance_score ?? 0).toFixed(4),   '< 0.5',  (data.class_imbalance_score ?? 0) > 0.5],
    ] : [
      ['Equalized Odds Diff',     (data.equalized_odds_difference ?? 0).toFixed(4),     '≤ 0.1', (data.equalized_odds_difference ?? 0) > 0.1],
      ['Demographic Parity Diff', (data.demographic_parity_difference ?? 0).toFixed(4), '≤ 0.1', (data.demographic_parity_difference ?? 0) > 0.1],
      ['FPR Gap',                 (data.false_positive_rate_gap ?? 0).toFixed(4),       '≤ 0.1', (data.false_positive_rate_gap ?? 0) > 0.1],
      ['FNR Gap',                 (data.false_negative_rate_gap ?? 0).toFixed(4),       '≤ 0.1', (data.false_negative_rate_gap ?? 0) > 0.1],
      ['Disparate Impact Ratio',  (data.disparate_impact_ratio ?? 0).toFixed(4),        '≥ 0.8', (data.disparate_impact_ratio ?? 1) < 0.8],
    ]

    metrics.forEach(([name, value, thresh, fail], i) => {
      if (y > 265) { doc.addPage(); header(doc.internal.getNumberOfPages()) }
      const rowBg = i % 2 === 0 ? white : light
      doc.setFillColor(...rowBg)
      doc.rect(mL, y, cW, 8, 'F')
      doc.setFontSize(7.5).setFont('helvetica', 'normal').setTextColor(...text)
      doc.text(name, mL + 3, y + 5.5)
      doc.setFont('courier', 'normal')
      doc.text(value, mL + cols[0] + 3, y + 5.5)
      doc.setFont('helvetica', 'normal').setTextColor(...muted)
      doc.text(thresh, mL + cols[0] + cols[1] + 3, y + 5.5)
      const stCol = fail ? [239,68,68] : [16,185,129]
      const stLbl = fail ? 'FAIL' : 'PASS'
      doc.setFont('helvetica', 'bold').setTextColor(...stCol)
      doc.text(stLbl, mL + cols[0] + cols[1] + cols[2] + 3, y + 5.5)
      doc.setDrawColor(...border).setLineWidth(0.2)
      doc.line(mL, y + 8, mL + cW, y + 8)
      y += 8
    })

    // Bias warning
    if (data.is_biased) {
      y += 5
      highlightBox(
        `Bias detected for "${attr}". ${
          isDataset
            ? `Disparate Impact Ratio ${(data.disparate_impact_ratio??0).toFixed(3)} is below the 0.8 legal threshold. This may constitute a prima facie case of discrimination under EEOC Uniform Guidelines.`
            : `Equalized Odds Difference of ${(data.equalized_odds_difference??0).toFixed(3)} indicates the model treats different groups unfairly in its predictions.`
        }`,
        [254, 242, 242], [239, 68, 68]
      )
    }
  })

  /* ══════════════════════════════════════════════════════════════
     Last page — Methodology
  ══════════════════════════════════════════════════════════════ */
  doc.addPage(); header(doc.internal.getNumberOfPages())
  section('Methodology & Thresholds')

  const methodRows = [
    ['Disparate Impact Ratio',  '≥ 0.80', '4/5ths rule (EEOC Uniform Guidelines)'],
    ['Statistical Parity Diff', '≤ 0.10', 'Max acceptable outcome gap between groups'],
    ['Equalized Odds Diff',     '≤ 0.10', 'Equal TPR & FPR across groups'],
    ['Demographic Parity Diff', '≤ 0.10', 'Equal positive prediction rates'],
    ['FPR / FNR Gap',           '≤ 0.10', 'Equal error rates across groups'],
  ]
  const mCols = [cW * 0.37, cW * 0.15, cW * 0.48]
  doc.setFillColor(...navy)
  doc.rect(mL, y, cW, 8, 'F')
  doc.setFontSize(7.5).setFont('helvetica', 'bold').setTextColor(...white)
  let mcx = mL + 3
  ;['Metric','Threshold','Meaning'].forEach((h, i) => { doc.text(h, mcx, y + 5.5); mcx += mCols[i] })
  y += 8

  methodRows.forEach(([m, t, meaning], i) => {
    doc.setFillColor(...(i%2===0 ? white : light))
    doc.rect(mL, y, cW, 8, 'F')
    doc.setFontSize(7.5).setFont('helvetica', 'normal').setTextColor(...text)
    doc.text(m,       mL + 3,                              y + 5.5)
    doc.setFont('courier').text(t, mL + mCols[0] + 3,     y + 5.5)
    doc.setFont('helvetica').setTextColor(...muted).text(meaning, mL + mCols[0] + mCols[1] + 3, y + 5.5)
    y += 8
  })

  y += 8
  doc.setFontSize(7.5).setFont('helvetica', 'bold').setTextColor(...navy)
  doc.text('Fairness Score Formula', mL, y); y += 5
  doc.setFont('helvetica', 'normal').setTextColor(...muted).setFontSize(7.5)
  doc.text('score = 100 − weighted_average(violations)', mL, y); y += 5
  doc.text('Weights: Disparate Impact 30%  ·  Equalized Odds 30%  ·  Statistical Parity 20%  ·  Data Balance 20%', mL, y); y += 10

  highlightBox(
    'This report was generated automatically by FairLens. It is intended as a diagnostic tool and should be reviewed alongside domain expertise. FairLens does not constitute legal advice.',
    light, [226, 232, 240]
  )

  /* ── Save ─────────────────────────────────────────────────── */
  const filename = `fairlens-report-${report?.report_id || 'audit'}.pdf`
  doc.save(filename)
}
