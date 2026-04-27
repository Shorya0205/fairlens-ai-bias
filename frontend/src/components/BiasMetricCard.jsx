import React from 'react'
import { AlertTriangle, CheckCircle, AlertCircle, Info } from 'lucide-react'

const SEVERITY_CONFIG = {
  critical: {
    icon: AlertTriangle,
    label: 'Critical',
    classes: 'text-red-400 bg-red-500/10 border-red-500/30',
    barColor: '#EF4444',
  },
  moderate: {
    icon: AlertCircle,
    label: 'Moderate',
    classes: 'text-amber-400 bg-amber-500/10 border-amber-500/30',
    barColor: '#F59E0B',
  },
  low: {
    icon: CheckCircle,
    label: 'Low',
    classes: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30',
    barColor: '#10B981',
  },
}

function MetricRow({ label, value, threshold, higherIsBetter = false, format = 'decimal' }) {
  const numVal = parseFloat(value)
  const isViolation = higherIsBetter
    ? numVal < (threshold || 0.8)
    : numVal > (threshold || 0.1)

  const displayVal =
    format === 'percent'
      ? `${(numVal * 100).toFixed(1)}%`
      : numVal.toFixed(4)

  const barWidth = format === 'percent'
    ? Math.min(numVal * 100, 100)
    : Math.min(numVal * 100, 100)

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-xs text-slate-500 font-mono">{label}</span>
        <div className="flex items-center gap-2">
          <span className={`font-mono text-sm font-medium ${isViolation ? 'text-red-400' : 'text-emerald-400'}`}>
            {displayVal}
          </span>
          {threshold != null && (
            <span className="text-xs text-slate-600 font-mono">
              {higherIsBetter ? `≥${threshold}` : `≤${threshold}`}
            </span>
          )}
        </div>
      </div>
      <div className="metric-bar">
        <div
          className="metric-bar-fill"
          style={{
            width: `${barWidth}%`,
            background: isViolation
              ? 'linear-gradient(90deg, #EF4444, #F87171)'
              : 'linear-gradient(90deg, #10B981, #34D399)',
          }}
        />
      </div>
    </div>
  )
}

function GroupRow({ groupName, stats, auditType }) {
  const isDataset = auditType === 'dataset'
  return (
    <div className="flex items-center justify-between py-2 border-b border-navy-700/40 last:border-0">
      <div className="flex items-center gap-2">
        <div className="w-2 h-2 rounded-full bg-blue-400/60" />
        <span className="text-sm text-slate-300 font-mono capitalize">{groupName}</span>
      </div>
      <div className="flex items-center gap-4">
        {isDataset ? (
          <>
            <div className="text-right">
              <div className="text-xs text-slate-600">hire rate</div>
              <div className="font-mono text-sm text-slate-200">
                {(stats.positive_rate * 100).toFixed(1)}%
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-600">count</div>
              <div className="font-mono text-sm text-slate-200">{stats.count}</div>
            </div>
          </>
        ) : (
          <>
            <div className="text-right">
              <div className="text-xs text-slate-600">sel. rate</div>
              <div className="font-mono text-sm text-slate-200">
                {(stats.selection_rate * 100).toFixed(1)}%
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-600">FPR</div>
              <div className="font-mono text-sm text-slate-200">
                {(stats.false_positive_rate * 100).toFixed(1)}%
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-600">FNR</div>
              <div className="font-mono text-sm text-slate-200">
                {(stats.false_negative_rate * 100).toFixed(1)}%
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export default function BiasMetricCard({ attribute, data, auditType = 'dataset' }) {
  const severity = data.bias_severity || 'low'
  const config = SEVERITY_CONFIG[severity] || SEVERITY_CONFIG.low
  const Icon = config.icon
  const isDataset = auditType === 'dataset'
  const groups = data.groups || {}

  return (
    <div className={`card border ${config.classes.split(' ').slice(2).join(' ')} space-y-5`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className={`w-9 h-9 rounded-lg border flex items-center justify-center ${config.classes}`}>
            <Icon className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-semibold text-slate-100 capitalize">{attribute}</h3>
            <p className="text-xs text-slate-500 font-mono">sensitive attribute</p>
          </div>
        </div>
        <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${config.classes}`}>
          {config.label}
        </span>
      </div>

      {/* Group breakdown */}
      {Object.keys(groups).length > 0 && (
        <div className="bg-navy-800/50 rounded-lg p-3">
          <p className="text-xs text-slate-500 font-mono mb-2">Group Breakdown</p>
          {Object.entries(groups).map(([name, stats]) => (
            <GroupRow key={name} groupName={name} stats={stats} auditType={auditType} />
          ))}
        </div>
      )}

      {/* Metrics */}
      <div className="space-y-3">
        {isDataset ? (
          <>
            <MetricRow
              label="Disparate Impact Ratio"
              value={data.disparate_impact_ratio ?? 1}
              threshold={0.8}
              higherIsBetter
            />
            <MetricRow
              label="Statistical Parity Difference"
              value={Math.abs(data.statistical_parity_difference ?? 0)}
              threshold={0.1}
            />
          </>
        ) : (
          <>
            <MetricRow
              label="Equalized Odds Difference"
              value={data.equalized_odds_difference ?? 0}
              threshold={0.1}
            />
            <MetricRow
              label="Demographic Parity Difference"
              value={data.demographic_parity_difference ?? 0}
              threshold={0.1}
            />
            <MetricRow
              label="False Positive Rate Gap"
              value={data.false_positive_rate_gap ?? 0}
              threshold={0.1}
            />
            <MetricRow
              label="False Negative Rate Gap"
              value={data.false_negative_rate_gap ?? 0}
              threshold={0.1}
            />
            <MetricRow
              label="Disparate Impact Ratio"
              value={data.disparate_impact_ratio ?? 1}
              threshold={0.8}
              higherIsBetter
            />
          </>
        )}
      </div>

      {/* Bias verdict */}
      {data.is_biased && (
        <div className="flex items-start gap-2 bg-red-500/5 border border-red-500/20 rounded-lg p-3">
          <Info className="w-4 h-4 text-red-400 mt-0.5 shrink-0" />
          <p className="text-xs text-red-300">
            {isDataset
              ? `This dataset shows statistically significant bias for <strong>${attribute}</strong>. The ${
                  parseFloat(data.disparate_impact_ratio) < 0.8
                    ? `Disparate Impact Ratio of ${data.disparate_impact_ratio} falls below the 0.8 legal threshold.`
                    : `Statistical Parity Difference of ${data.statistical_parity_difference} exceeds acceptable limits.`
                }`
              : `The model makes unfair predictions across <strong>${attribute}</strong> groups. This may violate equal treatment principles.`}
          </p>
        </div>
      )}
    </div>
  )
}
