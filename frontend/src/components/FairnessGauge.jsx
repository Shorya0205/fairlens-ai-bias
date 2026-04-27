import React, { useEffect, useState } from 'react'

function getScoreColor(score) {
  if (score >= 81) return { stroke: '#10B981', text: '#10B981', label: 'Fair', glow: 'rgba(16,185,129,0.3)' }
  if (score >= 61) return { stroke: '#3B82F6', text: '#3B82F6', label: 'Moderate', glow: 'rgba(59,130,246,0.3)' }
  if (score >= 41) return { stroke: '#F59E0B', text: '#F59E0B', label: 'Concerning', glow: 'rgba(245,158,11,0.3)' }
  return { stroke: '#EF4444', text: '#EF4444', label: 'Critical', glow: 'rgba(239,68,68,0.3)' }
}

export default function FairnessGauge({ score = 0, size = 240, animate = true }) {
  const [displayed, setDisplayed] = useState(animate ? 0 : score)
  const colors = getScoreColor(score)

  useEffect(() => {
    if (!animate) { setDisplayed(score); return }
    let start = 0
    const duration = 1500
    const startTime = performance.now()
    const step = (now) => {
      const elapsed = now - startTime
      const progress = Math.min(elapsed / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      setDisplayed(Math.round(eased * score))
      if (progress < 1) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }, [score, animate])

  const radius = size / 2 - 20
  const circumference = 2 * Math.PI * radius
  // Arc from 135° to 405° (270° sweep) for gauge shape
  const sweepAngle = 270
  const dashArray = circumference
  const fillRatio = (displayed / 100) * (sweepAngle / 360)
  const dashOffset = circumference * (1 - fillRatio)

  const cx = size / 2
  const cy = size / 2

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      {/* Glow effect */}
      <div
        className="absolute inset-0 rounded-full opacity-20 blur-2xl"
        style={{ background: colors.glow }}
      />

      <svg width={size} height={size} className="relative z-10" style={{ transform: 'rotate(135deg)' }}>
        <defs>
          <linearGradient id="gaugeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={colors.stroke} stopOpacity="0.6" />
            <stop offset="100%" stopColor={colors.stroke} stopOpacity="1" />
          </linearGradient>
          <filter id="gaugeGlow">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Track */}
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          stroke="rgba(38,54,98,0.5)"
          strokeWidth={14}
          strokeDasharray={`${circumference * (sweepAngle / 360)} ${circumference}`}
          strokeLinecap="round"
        />

        {/* Fill */}
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          stroke="url(#gaugeGrad)"
          strokeWidth={14}
          strokeDasharray={`${circumference * (sweepAngle / 360)} ${circumference}`}
          strokeDashoffset={circumference * (sweepAngle / 360) - circumference * fillRatio}
          strokeLinecap="round"
          filter="url(#gaugeGlow)"
          style={{ transition: 'stroke-dashoffset 1.5s cubic-bezier(0.34,1.56,0.64,1)' }}
        />
      </svg>

      {/* Center text */}
      <div className="absolute inset-0 flex flex-col items-center justify-center" style={{ transform: 'rotate(0deg)' }}>
        <span
          className="font-mono font-bold leading-none"
          style={{ fontSize: size * 0.22, color: colors.text }}
        >
          {displayed}
        </span>
        <span className="text-slate-500 font-mono text-xs mt-1">/ 100</span>
        <span
          className="font-semibold text-xs mt-2 px-2 py-0.5 rounded-full border"
          style={{
            color: colors.text,
            borderColor: `${colors.stroke}40`,
            background: `${colors.stroke}15`,
          }}
        >
          {colors.label}
        </span>
      </div>
    </div>
  )
}
