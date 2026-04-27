import React, { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import { ArrowLeft, Download, Share2, CheckCircle, Loader2, FileText } from 'lucide-react'
import FairnessGauge from '../components/FairnessGauge'
import BiasMetricCard from '../components/BiasMetricCard'
import GeminiExplainer from '../components/GeminiExplainer'
import { ResultsSkeleton } from '../components/Skeleton'
import { api } from '../hooks/api'
import { downloadReportPDF } from '../hooks/usePDFDownload'

/* ── Demo data (shown when no real audit is available) ── */
const DEMO_REPORT = {
  report_id: 'demo-hiring-001',
  audit_type: 'dataset',
  file_name: 'hiring_bias_demo.csv',
  use_case: 'employee hiring decisions',
  total_rows: 500,
  fairness_score: 34.2,
  score_label: 'Critical',
  sensitive_attributes: ['gender'],
  target_column: 'hired',
  results: {
    per_attribute: {
      gender: {
        attribute: 'gender',
        groups: {
          male:   { count: 261, positive_rate: 0.782, proportion: 0.522 },
          female: { count: 239, positive_rate: 0.460, proportion: 0.478 },
        },
        disparate_impact_ratio: 0.589,
        statistical_parity_difference: 0.322,
        class_imbalance_score: 0.499,
        missing_data_patterns: { male: 0.0, female: 0.0 },
        is_biased: true,
        bias_severity: 'critical',
      },
    },
    overall: {
      attributes_with_bias: 1,
      total_attributes_checked: 1,
      avg_disparate_impact: 0.589,
      avg_stat_parity_diff: 0.322,
      overall_bias_detected: true,
    },
    data_quality: {
      total_rows: 500,
      total_columns: 6,
      missing_values_pct: 0.0,
      duplicate_rows: 0,
      target_positive_rate: 0.636,
      target_balance: 'imbalanced',
    },
  },
}

const DEMO_EXPLANATION = {
  summary: "This hiring AI shows severe gender discrimination: female applicants are only 46% as likely to be hired as equally-qualified males. The Disparate Impact Ratio of 0.589 falls well below the 0.8 legal threshold — this system could expose your organization to EEOC employment discrimination liability.",
  top_issues: [
    "Disparate Impact Ratio of 0.589 — females receive offers at less than 60% the rate of males, violating the 4/5ths rule used in US employment law.",
    "Statistical Parity Difference of 0.322 — a 32 percentage-point hiring gap between genders, unexplained by qualifications.",
    "Training data reflects historical bias which the model learned and amplified.",
  ],
  real_world_impact: "A female engineer with 8 years experience submits an identical application as her male counterpart. He gets an interview; she gets an automated rejection — never knowing the AI decided partly based on her gender.",
  fix_recommendations: [
    "Apply reweighing to the training data to equalize group representation before retraining. (Easy — 1 day)",
    "Remove gender from inputs and audit proxy variables (first name, college) that correlate with gender. (Medium)",
    "Retrain using Fairlearn's ExponentiatedGradient with demographic parity constraints. (Medium)",
    "Add human review for all candidates in the bottom 20% score bracket. (Easy — process change only)",
    "Run a FairLens audit quarterly as part of your HR compliance workflow. (Easy)",
  ],
  urgency_level: 'Critical',
  urgency_justification: "A Disparate Impact Ratio below 0.8 constitutes a prima facie case of employment discrimination under EEOC Uniform Guidelines.",
  source: 'FairLens AI (Demo Mode)',
}

/* ── Helpers ── */
function scoreColor(s) {
  if (s >= 81) return '#10B981'
  if (s >= 61) return '#3B82F6'
  if (s >= 41) return '#F59E0B'
  return '#EF4444'
}

function StatCard({ label, value, color }) {
  return (
    <div className="bg-navy-800/50 rounded-xl p-4 text-center border border-navy-700/40">
      <div className="font-mono text-xl font-bold" style={{ color }}>{value}</div>
      <div className="text-xs text-slate-600 mt-1">{label}</div>
    </div>
  )
}

function GroupChart({ data, auditType }) {
  const isDataset = auditType === 'dataset'
  const groups = Object.entries(data.groups || {}).map(([name, stats]) => ({
    name: name.charAt(0).toUpperCase() + name.slice(1),
    rate: parseFloat(((isDataset ? stats.positive_rate : stats.selection_rate) * 100).toFixed(1)),
  }))
  const maxRate = Math.max(...groups.map(g => g.rate))

  return (
    <div className="card border-navy-700/40">
      <p className="text-xs text-slate-600 font-mono mb-3">
        {isDataset ? 'Positive outcome rate by group (%)' : 'Selection rate by group (%)'}
      </p>
      <ResponsiveContainer width="100%" height={Math.max(80, groups.length * 46)}>
        <BarChart data={groups} layout="vertical" margin={{ top: 0, right: 20, left: 10, bottom: 0 }}>
          <XAxis type="number" domain={[0, 100]} tick={{ fill: '#475569', fontSize: 10 }} tickLine={false} />
          <YAxis type="category" dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} width={60} axisLine={false} tickLine={false} />
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(38,54,98,0.3)" horizontal={false} />
          <Tooltip
            contentStyle={{ background: '#0F1729', border: '1px solid #263662', borderRadius: 8, fontSize: 12 }}
            formatter={v => [`${v}%`, 'Rate']}
          />
          <Bar dataKey="rate" radius={[0, 4, 4, 0]} maxBarSize={26}>
            {groups.map((g, i) => (
              <Cell key={i} fill={g.rate === maxRate ? '#10B981' : '#EF4444'} fillOpacity={0.85} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

/* ── Main component ── */
export default function Results() {
  const { id } = useParams()
  const [report, setReport]             = useState(null)
  const [explanation, setExplanation]   = useState(null)
  const [loadingReport, setLoadingReport]   = useState(true)
  const [loadingExplain, setLoadingExplain] = useState(false)
  const [downloadingPDF, setDownloadingPDF] = useState(false)
  const [pdfSuccess, setPdfSuccess]         = useState(false)
  const [copied, setCopied]                 = useState(false)

  /* Load report */
  useEffect(() => {
    const load = async () => {
      setLoadingReport(true)
      try {
        const stored = localStorage.getItem(`fl_report_${id}`)
        if (stored) {
          const data = JSON.parse(stored)
          setReport(data)
          if (id === 'demo-hiring-001') {
            setTimeout(() => setExplanation(DEMO_EXPLANATION), 700)
          } else {
            fetchExplanation(data)
          }
          return
        }
        const data = await api.getReport(id)
        setReport(data)
        fetchExplanation(data)
      } catch {
        setReport(DEMO_REPORT)
        setTimeout(() => setExplanation(DEMO_EXPLANATION), 700)
      } finally {
        setLoadingReport(false)
      }
    }
    load()
  }, [id])

  const fetchExplanation = async (reportData) => {
    setLoadingExplain(true)
    try {
      const res = await api.explain({
        audit_results: reportData,
        use_case: reportData.use_case || 'general decision-making',
        fairness_score: reportData.fairness_score,
        audit_type: reportData.audit_type,
      })
      setExplanation(res.explanation)
    } catch {
      setExplanation(DEMO_EXPLANATION)
    } finally {
      setLoadingExplain(false)
    }
  }

  /* Share */
  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  /* PDF download — runs entirely in browser via jsPDF, no backend needed */
  const handleDownloadPDF = async () => {
    if (!report) return
    setDownloadingPDF(true)
    setPdfSuccess(false)
    try {
      await downloadReportPDF(report, explanation)
      setPdfSuccess(true)
      setTimeout(() => setPdfSuccess(false), 3000)
    } catch (err) {
      console.error('PDF error:', err)
    } finally {
      setDownloadingPDF(false)
    }
  }

  if (loadingReport) return <ResultsSkeleton />

  if (!report) return (
    <div className="min-h-screen pt-32 flex flex-col items-center gap-4">
      <p className="text-slate-400">Report not found.</p>
      <Link to="/audit" className="btn-primary">Run a new audit</Link>
    </div>
  )

  const {
    fairness_score, score_label, audit_type,
    file_name, model_name, use_case, total_rows,
    sensitive_attributes, results,
  } = report

  const perAttr = results?.per_attribute || {}
  const overall = results?.overall || {}
  const dataQ   = results?.data_quality || {}
  const color   = scoreColor(fairness_score)

  const avgKey = audit_type === 'dataset' ? 'avg_disparate_impact' : 'avg_equalized_odds_diff'
  const avgVal = overall[avgKey]?.toFixed(2) ?? '—'

  return (
    <div className="min-h-screen pt-24 pb-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">

        {/* Top bar */}
        <div className="flex items-center justify-between mb-8">
          <Link to="/audit" className="flex items-center gap-2 text-slate-500 hover:text-slate-300 text-sm transition-colors">
            <ArrowLeft className="w-4 h-4" /> New Audit
          </Link>
          <div className="flex items-center gap-2">
            <button onClick={handleShare} className="btn-secondary flex items-center gap-2 text-sm py-2">
              {copied ? <CheckCircle className="w-4 h-4 text-fair" /> : <Share2 className="w-4 h-4" />}
              {copied ? 'Copied!' : 'Share'}
            </button>

            {/* PDF Download button */}
            <button
              onClick={handleDownloadPDF}
              disabled={downloadingPDF}
              className={`flex items-center gap-2 text-sm py-2 px-4 rounded-lg border font-medium transition-all ${
                pdfSuccess
                  ? 'bg-fair/10 border-fair/30 text-fair'
                  : 'btn-secondary'
              }`}
            >
              {downloadingPDF ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> Generating PDF…</>
              ) : pdfSuccess ? (
                <><CheckCircle className="w-4 h-4" /> Downloaded!</>
              ) : (
                <><FileText className="w-4 h-4" /> Download PDF</>
              )}
            </button>
          </div>
        </div>

        {/* Score hero */}
        <div className="card border-navy-700/60 mb-8">
          <div className="flex flex-col md:flex-row items-center gap-8">
            <FairnessGauge score={fairness_score} size={200} animate />
            <div className="flex-1 space-y-4 text-center md:text-left">
              <div>
                <h1 className="font-display text-3xl text-white mb-1">Fairness Report</h1>
                <p className="text-slate-500 text-sm font-mono">
                  {file_name || model_name || 'audit'} · {use_case || 'general'} · {total_rows?.toLocaleString()} rows
                </p>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <StatCard label="Attributes checked"  value={sensitive_attributes?.length ?? 0} color="#94a3b8" />
                <StatCard label="Biased attributes"   value={overall.attributes_with_bias ?? 0}
                  color={(overall.attributes_with_bias ?? 0) > 0 ? '#EF4444' : '#10B981'} />
                <StatCard
                  label={audit_type === 'dataset' ? 'Avg. Disp. Impact' : 'Avg. EO Diff'}
                  value={avgVal} color={color}
                />
              </div>
              {dataQ.total_rows && (
                <div className="flex flex-wrap gap-3 justify-center md:justify-start">
                  {[
                    { k: 'Missing values', v: `${dataQ.missing_values_pct?.toFixed(1)}%` },
                    { k: 'Duplicates',     v: dataQ.duplicate_rows },
                    { k: 'Class balance',  v: dataQ.target_balance },
                  ].map(({ k, v }) => (
                    <div key={k} className="text-xs font-mono text-slate-600 bg-navy-800/60 px-2.5 py-1 rounded-lg border border-navy-700/40">
                      {k}: <span className="text-slate-400">{v}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* AI explanation — full width */}
        <div className="mb-6">
          <GeminiExplainer explanation={explanation} loading={loadingExplain} />
        </div>

        {/* Per-attribute cards */}
        <div className="grid lg:grid-cols-2 gap-6 mb-6">
          {Object.entries(perAttr).map(([attr, data]) => (
            <div key={attr} className="space-y-4">
              <BiasMetricCard attribute={attr} data={data} auditType={audit_type} />
              <GroupChart data={data} auditType={audit_type} />
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="text-center space-y-3 pt-8 border-t border-navy-800/60">
          <p className="text-xs text-slate-700 font-mono">
            Report ID: {id} · FairLens · UN SDG Goal 10
          </p>
          <div className="flex justify-center gap-4 flex-wrap">
            <Link to="/audit"   className="btn-primary  text-sm py-2 px-5">Run Another Audit</Link>
            <Link to="/history" className="btn-secondary text-sm py-2 px-5">View History</Link>
            <button
              onClick={handleDownloadPDF}
              disabled={downloadingPDF}
              className="btn-secondary text-sm py-2 px-5 flex items-center gap-2"
            >
              {downloadingPDF
                ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Generating…</>
                : <><FileText className="w-3.5 h-3.5" /> Download PDF</>
              }
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
