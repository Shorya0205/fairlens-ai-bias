import React, { useState } from 'react'
import { Sparkles, AlertTriangle, Lightbulb, Users, Zap, ChevronDown, ChevronUp } from 'lucide-react'

const URGENCY_CONFIG = {
  Critical: { color: 'text-red-400', bg: 'bg-red-500/10 border-red-500/30', dot: 'bg-red-500' },
  High: { color: 'text-orange-400', bg: 'bg-orange-500/10 border-orange-500/30', dot: 'bg-orange-500' },
  Medium: { color: 'text-amber-400', bg: 'bg-amber-500/10 border-amber-500/30', dot: 'bg-amber-400' },
  Low: { color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/30', dot: 'bg-emerald-400' },
}

const DIFFICULTY_CONFIG = {
  Easy: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30',
  Medium: 'text-amber-400 bg-amber-500/10 border-amber-500/30',
  Hard: 'text-red-400 bg-red-500/10 border-red-500/30',
}

function getDifficulty(rec) {
  const lower = rec.toLowerCase()
  if (lower.includes('hard') || lower.includes('retrain') || lower.includes('rebuild')) return 'Hard'
  if (lower.includes('medium') || lower.includes('algorithm') || lower.includes('reweigh')) return 'Medium'
  return 'Easy'
}

export default function GeminiExplainer({ explanation, loading = false }) {
  const [expanded, setExpanded] = useState(false)

  if (loading) {
    return (
      <div className="card border border-purple-500/20 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-purple-500/10 border border-purple-500/30 flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-purple-400 animate-pulse" />
          </div>
          <div>
            <div className="h-4 w-48 bg-navy-700 rounded animate-pulse" />
            <div className="h-3 w-32 bg-navy-800 rounded animate-pulse mt-1" />
          </div>
        </div>
        <div className="space-y-2">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-3 bg-navy-700 rounded animate-pulse" style={{ width: `${85 - i * 10}%` }} />
          ))}
        </div>
      </div>
    )
  }

  if (!explanation) return null

  const urgency = explanation.urgency_level || 'Medium'
  const urgencyConfig = URGENCY_CONFIG[urgency] || URGENCY_CONFIG.Medium
  const issues = explanation.top_issues || []
  const recs = explanation.fix_recommendations || []

  return (
    <div className="card border border-purple-500/20 bg-gradient-to-br from-navy-900 to-purple-950/20 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-purple-500/10 border border-purple-500/30 flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-purple-400" />
          </div>
          <div>
            <h3 className="font-semibold text-slate-100">FairLens AI Analysis</h3>
            <p className="text-xs text-slate-500">{explanation.source || 'AI-powered explanation'}</p>
          </div>
        </div>
        <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-semibold ${urgencyConfig.bg} ${urgencyConfig.color}`}>
          <span className={`w-1.5 h-1.5 rounded-full ${urgencyConfig.dot} animate-pulse`} />
          {urgency} Urgency
        </div>
      </div>

      {/* Summary */}
      {explanation.summary && (
        <div className="bg-navy-800/60 rounded-xl p-4 border-l-2 border-purple-400/50">
          <p className="text-slate-200 leading-relaxed text-sm">{explanation.summary}</p>
        </div>
      )}

      {/* Top Issues */}
      {issues.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            <h4 className="text-sm font-semibold text-slate-300">Top Issues</h4>
          </div>
          <ul className="space-y-2">
            {issues.map((issue, i) => (
              <li key={i} className="flex items-start gap-2.5 text-sm text-slate-400">
                <span className="w-5 h-5 rounded-full bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 text-xs font-mono shrink-0 mt-0.5">
                  {i + 1}
                </span>
                <span dangerouslySetInnerHTML={{ __html: issue.replace(/\*\*(.*?)\*\*/g, '<strong class="text-slate-200">$1</strong>') }} />
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Real-world impact */}
      {explanation.real_world_impact && (
        <div className="flex items-start gap-3 bg-red-500/5 border border-red-500/15 rounded-xl p-4">
          <Users className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs text-red-400 font-semibold mb-1">Real-World Impact</p>
            <p className="text-sm text-slate-400 leading-relaxed">{explanation.real_world_impact}</p>
          </div>
        </div>
      )}

      {/* Fix Recommendations */}
      {recs.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Lightbulb className="w-4 h-4 text-emerald-400" />
              <h4 className="text-sm font-semibold text-slate-300">Fix Recommendations</h4>
            </div>
            {recs.length > 3 && (
              <button
                onClick={() => setExpanded(!expanded)}
                className="text-xs text-slate-500 hover:text-slate-300 flex items-center gap-1 transition-colors"
              >
                {expanded ? 'Show less' : `+${recs.length - 3} more`}
                {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>
            )}
          </div>
          <div className="space-y-2">
            {(expanded ? recs : recs.slice(0, 3)).map((rec, i) => {
              const difficulty = getDifficulty(rec)
              return (
                <div key={i} className="flex items-start gap-3 bg-navy-800/40 rounded-lg p-3">
                  <span className="font-mono text-xs text-slate-600 mt-0.5 w-4 shrink-0">{i + 1}.</span>
                  <p className="text-sm text-slate-400 flex-1 leading-relaxed"
                    dangerouslySetInnerHTML={{ __html: rec.replace(/\*\*(.*?)\*\*/g, '<strong class="text-slate-200">$1</strong>') }}
                  />
                  <span className={`text-xs px-2 py-0.5 rounded border shrink-0 ${DIFFICULTY_CONFIG[difficulty]}`}>
                    {difficulty}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Urgency justification */}
      {explanation.urgency_justification && (
        <div className="flex items-start gap-2 pt-2 border-t border-navy-700/40">
          <Zap className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${urgencyConfig.color}`} />
          <p className="text-xs text-slate-500 italic">{explanation.urgency_justification}</p>
        </div>
      )}
    </div>
  )
}
