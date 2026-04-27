import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { History as HistoryIcon, Database, Brain, Trash2, ArrowRight, Plus } from 'lucide-react'

function ScoreBadge({ score, label }) {
  const color =
    score >= 81 ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30'
    : score >= 61 ? 'text-blue-400 bg-blue-500/10 border-blue-500/30'
    : score >= 41 ? 'text-amber-400 bg-amber-500/10 border-amber-500/30'
    : 'text-red-400 bg-red-500/10 border-red-500/30'

  return (
    <span className={`font-mono text-xs font-bold px-2.5 py-1 rounded-full border ${color}`}>
      {score.toFixed(0)} · {label}
    </span>
  )
}

function MiniGauge({ score }) {
  const color =
    score >= 81 ? '#10B981' : score >= 61 ? '#3B82F6' : score >= 41 ? '#F59E0B' : '#EF4444'
  const pct = score / 100
  const r = 18
  const circ = 2 * Math.PI * r
  const dash = circ * 0.75

  return (
    <svg width="48" height="48" viewBox="0 0 48 48" style={{ transform: 'rotate(135deg)' }}>
      <circle cx="24" cy="24" r={r} fill="none" stroke="rgba(38,54,98,0.5)" strokeWidth={5}
        strokeDasharray={`${dash} ${circ}`} />
      <circle cx="24" cy="24" r={r} fill="none" stroke={color} strokeWidth={5}
        strokeDasharray={`${dash * pct} ${circ}`} strokeLinecap="round" />
      <text x="24" y="27" textAnchor="middle" fill={color} fontSize="11" fontWeight="bold"
        style={{ transform: 'rotate(-135deg)', transformOrigin: '24px 24px' }}>
        {Math.round(score)}
      </text>
    </svg>
  )
}

export default function History() {
  const [reports, setReports] = useState([])

  useEffect(() => {
    // Load all fl_report_* entries from localStorage
    const items = []
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key && key.startsWith('fl_report_')) {
        try {
          const data = JSON.parse(localStorage.getItem(key))
          items.push(data)
        } catch {
          // skip corrupt entries
        }
      }
    }
    // Sort by report_id (most recent last, but demo first)
    items.sort((a, b) => (a.report_id < b.report_id ? 1 : -1))
    setReports(items)
  }, [])

  const deleteReport = (id) => {
    localStorage.removeItem(`fl_report_${id}`)
    setReports((prev) => prev.filter((r) => r.report_id !== id))
  }

  return (
    <div className="min-h-screen pt-24 pb-16">
      <div className="max-w-4xl mx-auto px-4 sm:px-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-10">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-9 h-9 rounded-xl bg-navy-800 border border-navy-700 flex items-center justify-center">
                <HistoryIcon className="w-4 h-4 text-slate-500" />
              </div>
              <h1 className="font-display text-3xl text-white">Audit History</h1>
            </div>
            <p className="text-slate-600 text-sm ml-12">
              {reports.length} report{reports.length !== 1 ? 's' : ''} stored locally
            </p>
          </div>
          <Link to="/audit" className="btn-primary flex items-center gap-2 text-sm">
            <Plus className="w-4 h-4" />
            New Audit
          </Link>
        </div>

        {reports.length === 0 ? (
          <div className="card text-center py-20 space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-navy-800 border border-navy-700 flex items-center justify-center mx-auto">
              <HistoryIcon className="w-6 h-6 text-slate-600" />
            </div>
            <div>
              <p className="text-slate-400 font-medium">No audits yet</p>
              <p className="text-slate-600 text-sm mt-1">Run your first audit or try the demo</p>
            </div>
            <div className="flex justify-center gap-3">
              <Link to="/audit" className="btn-primary text-sm py-2 px-5">Run Audit</Link>
              <Link to="/audit" className="btn-secondary text-sm py-2 px-5">Try Demo</Link>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {reports.map((report) => {
              const isDataset = report.audit_type === 'dataset'
              const Icon = isDataset ? Database : Brain
              const biasedCount = report.results?.overall?.attributes_with_bias || 0
              const total = report.results?.overall?.total_attributes_checked || 0

              return (
                <div
                  key={report.report_id}
                  className="card border-navy-700/40 hover:border-navy-600/60 transition-all group"
                >
                  <div className="flex items-center gap-4">
                    {/* Mini gauge */}
                    <MiniGauge score={report.fairness_score} />

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <Icon className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                        <span className="text-slate-200 font-medium text-sm truncate">
                          {report.file_name || report.model_name || 'Unknown file'}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                        <span className="font-mono capitalize">{report.audit_type} audit</span>
                        <span>·</span>
                        <span>{report.total_rows?.toLocaleString()} rows</span>
                        <span>·</span>
                        <span>
                          {biasedCount}/{total} attributes biased
                        </span>
                        {report.use_case && (
                          <>
                            <span>·</span>
                            <span className="truncate max-w-[200px]">{report.use_case}</span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Score badge */}
                    <ScoreBadge score={report.fairness_score} label={report.score_label} />

                    {/* Actions */}
                    <div className="flex items-center gap-1 ml-2">
                      <button
                        onClick={() => deleteReport(report.report_id)}
                        className="p-2 text-slate-700 hover:text-red-400 transition-colors rounded-lg hover:bg-red-500/10"
                        title="Delete report"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <Link
                        to={`/results/${report.report_id}`}
                        className="p-2 text-slate-600 hover:text-fair transition-colors rounded-lg hover:bg-fair/10"
                        title="View report"
                      >
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    </div>
                  </div>

                  {/* Attribute chips */}
                  {report.sensitive_attributes?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-3 pt-3 border-t border-navy-700/40">
                      {report.sensitive_attributes.map((attr) => (
                        <span
                          key={attr}
                          className="text-xs font-mono px-2 py-0.5 rounded border border-navy-700 text-slate-600"
                        >
                          {attr}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {reports.length > 0 && (
          <p className="text-center text-xs text-slate-800 mt-8 font-mono">
            Reports stored in browser storage · Connect Firebase to persist across devices
          </p>
        )}
      </div>
    </div>
  )
}
