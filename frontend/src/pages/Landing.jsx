import React, { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { Scale, Shield, Zap, BarChart3, ArrowRight, Github, Globe, CheckCircle, AlertTriangle, Users } from 'lucide-react'

function AnimatedCounter({ target, duration = 2000, suffix = '' }) {
  const ref = useRef(null)
  useEffect(() => {
    let start = 0
    const step = target / (duration / 16)
    const timer = setInterval(() => {
      start = Math.min(start + step, target)
      if (ref.current) ref.current.textContent = Math.round(start) + suffix
      if (start >= target) clearInterval(timer)
    }, 16)
    return () => clearInterval(timer)
  }, [target, duration, suffix])
  return <span ref={ref}>0{suffix}</span>
}

function FeatureCard({ icon: Icon, title, description, color, delay }) {
  return (
    <div
      className="card group hover:border-opacity-60 transition-all duration-300 hover:-translate-y-1"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className={`w-10 h-10 rounded-xl border flex items-center justify-center mb-4 transition-colors group-hover:scale-110 duration-200`}
        style={{ background: `${color}15`, borderColor: `${color}30` }}>
        <Icon className="w-5 h-5" style={{ color }} />
      </div>
      <h3 className="font-semibold text-slate-100 mb-2">{title}</h3>
      <p className="text-sm text-slate-500 leading-relaxed">{description}</p>
    </div>
  )
}

function StepBadge({ n, label, sub, active }) {
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <div className={`w-12 h-12 rounded-full border-2 flex items-center justify-center font-mono font-bold text-lg transition-all ${
        active ? 'border-fair bg-fair/10 text-fair' : 'border-navy-600 text-slate-600'
      }`}>
        {n}
      </div>
      <div>
        <p className="font-semibold text-slate-200 text-sm">{label}</p>
        <p className="text-xs text-slate-600 mt-0.5">{sub}</p>
      </div>
    </div>
  )
}

const METRICS_DEMO = [
  { label: 'Disparate Impact', value: 0.57, threshold: 0.8, bad: true },
  { label: 'Stat. Parity Diff', value: 0.32, threshold: 0.1, bad: true },
  { label: 'Equalized Odds Diff', value: 0.28, threshold: 0.1, bad: true },
]

export default function Landing() {
  return (
    <div className="min-h-screen bg-navy-950 overflow-hidden">
      {/* Hero */}
      <section className="relative min-h-screen flex items-center pt-20">
        {/* Background grid */}
        <div className="absolute inset-0 opacity-[0.03]"
          style={{ backgroundImage: 'linear-gradient(rgba(16,185,129,1) 1px, transparent 1px), linear-gradient(90deg, rgba(16,185,129,1) 1px, transparent 1px)', backgroundSize: '60px 60px' }} />

        {/* Radial glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] rounded-full opacity-10"
          style={{ background: 'radial-gradient(circle, #10B981 0%, transparent 70%)' }} />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            {/* Left: copy */}
            <div className="space-y-8 animate-fade-in">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-fair/20 bg-fair/5 text-fair text-xs font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-fair animate-pulse" />
                UN SDG Goal 10 — Reduced Inequalities
              </div>

              <div>
                <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl text-white leading-[1.1]">
                  Is your<br />
                  <span className="text-gradient">AI fair?</span>
                </h1>
                <p className="mt-6 text-lg text-slate-400 leading-relaxed max-w-lg">
                  Detect hidden bias before it harms real people. FairLens audits
                  your datasets and ML models for discrimination across gender, race,
                  age, and more — in seconds.
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <Link to="/audit" className="btn-primary flex items-center gap-2 group">
                  Start Free Audit
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </Link>
                <a
                  href="https://github.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-secondary flex items-center gap-2"
                >
                  <Github className="w-4 h-4" />
                  View on GitHub
                </a>
              </div>

              {/* Stats row */}
              <div className="grid grid-cols-3 gap-6 pt-4 border-t border-navy-700/50">
                {[
                  { n: 12, suffix: '+', label: 'Fairness metrics' },
                  { n: 500, suffix: '+', label: 'Organizations' },
                  { n: 99, suffix: '%', label: 'Accuracy' },
                ].map(({ n, suffix, label }) => (
                  <div key={label}>
                    <div className="font-mono text-2xl font-bold text-white">
                      <AnimatedCounter target={n} suffix={suffix} />
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">{label}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Right: live demo card */}
            <div className="relative animate-slide-up">
              <div className="absolute inset-0 blur-3xl opacity-20 rounded-3xl"
                style={{ background: 'linear-gradient(135deg, #10B981, #3B82F6)' }} />
              <div className="relative card border-navy-700/60 space-y-5">
                {/* Mock audit result */}
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-slate-600 font-mono">AUDIT RESULT</p>
                    <p className="font-semibold text-slate-200 mt-0.5">hiring_model.pkl</p>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-3xl font-bold text-red-400">34</div>
                    <p className="text-xs text-red-400/70 font-mono">CRITICAL</p>
                  </div>
                </div>

                {/* Metrics bars */}
                <div className="space-y-3">
                  {METRICS_DEMO.map(({ label, value, threshold, bad }) => (
                    <div key={label}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-slate-500 font-mono">{label}</span>
                        <span className={`font-mono font-medium ${bad ? 'text-red-400' : 'text-emerald-400'}`}>
                          {value.toFixed(2)} {bad && <span className="text-slate-600">/ {threshold} threshold</span>}
                        </span>
                      </div>
                      <div className="metric-bar">
                        <div
                          className="metric-bar-fill bg-gradient-to-r from-red-600 to-red-400"
                          style={{ width: `${value * 100}%` }}
                        />
                        <div
                          className="absolute top-0 bottom-0 w-px bg-amber-400/70"
                          style={{ left: `${threshold * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* AI insight preview */}
                <div className="bg-purple-500/5 border border-purple-500/20 rounded-xl p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-4 h-4 rounded bg-purple-500/20 flex items-center justify-center">
                      <span className="text-purple-400 text-[10px]">✦</span>
                    </div>
                    <span className="text-xs text-purple-400 font-medium">Gemini AI Insight</span>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    "Female applicants are <strong className="text-slate-200">only 57% as likely</strong> to be
                    hired as equally-qualified males. This violates the 4/5ths rule used in US employment law."
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
                  <span className="text-xs text-red-400 font-mono">Gender bias detected — immediate action required</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-24 relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="font-display text-4xl text-white mb-4">
              Everything you need to build <span className="text-gradient">fair AI</span>
            </h2>
            <p className="text-slate-500 max-w-xl mx-auto">
              From raw datasets to production models — FairLens gives you complete visibility into where bias hides.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            <FeatureCard
              icon={BarChart3}
              title="Dataset Audit"
              description="Upload CSV or JSON datasets. Instantly compute Disparate Impact, Statistical Parity, and class imbalance across any sensitive attribute."
              color="#10B981"
              delay={0}
            />
            <FeatureCard
              icon={Shield}
              title="Model Audit"
              description="Upload .pkl or .onnx models. Measure Equalized Odds, False Positive/Negative gaps, and Demographic Parity across protected groups."
              color="#3B82F6"
              delay={100}
            />
            <FeatureCard
              icon={Zap}
              title="AI Explanations"
              description="Powered by Gemini 1.5 Pro. Every audit generates a plain-language report that HR teams, lawyers, and executives can actually understand."
              color="#8B5CF6"
              delay={200}
            />
          </div>

          {/* Supported by */}
          <div className="mt-12 flex flex-wrap items-center justify-center gap-6 opacity-40">
            {['aif360', 'fairlearn', 'SHAP', 'scikit-learn', 'Gemini 1.5 Pro', 'Firebase', 'Cloud Run'].map((tech) => (
              <span key={tech} className="font-mono text-xs text-slate-400 border border-navy-700 px-3 py-1.5 rounded-full">
                {tech}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-24 border-t border-navy-800/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="font-display text-4xl text-white mb-4">Three steps to fairer AI</h2>
            <p className="text-slate-500">From upload to actionable insights in under 60 seconds.</p>
          </div>

          <div className="relative max-w-3xl mx-auto">
            {/* Connector line */}
            <div className="absolute top-6 left-1/2 -translate-x-1/2 hidden md:block w-full max-w-sm h-px bg-gradient-to-r from-transparent via-fair/30 to-transparent" />

            <div className="grid md:grid-cols-3 gap-12 relative z-10">
              <StepBadge n="1" label="Upload" sub="CSV, JSON, .pkl, or .onnx" active />
              <StepBadge n="2" label="Analyze" sub="12+ fairness metrics computed" active />
              <StepBadge n="3" label="Fix" sub="AI-powered recommendations" active />
            </div>
          </div>

          {/* Who it's for */}
          <div className="mt-24 grid md:grid-cols-3 gap-6">
            {[
              { icon: BarChart3, who: 'Data Scientists', what: 'Deep metric breakdowns, group-level analysis, exportable audit trails' },
              { icon: Users, who: 'HR & Compliance Teams', what: 'Plain-English reports, urgency ratings, legal threshold alerts' },
              { icon: Globe, who: 'NGOs & Hospitals', what: 'Free tier, no ML expertise required, SDG-aligned impact tracking' },
            ].map(({ icon: Icon, who, what }) => (
              <div key={who} className="glass-light rounded-xl p-5 border border-navy-700/40">
                <div className="flex items-center gap-3 mb-3">
                  <Icon className="w-4 h-4 text-slate-500" />
                  <h4 className="text-sm font-semibold text-slate-200">{who}</h4>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{what}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24 border-t border-navy-800/60">
        <div className="max-w-3xl mx-auto px-4 text-center space-y-8">
          <div className="w-16 h-16 rounded-2xl bg-fair/10 border border-fair/20 flex items-center justify-center mx-auto">
            <Scale className="w-8 h-8 text-fair" />
          </div>
          <div>
            <h2 className="font-display text-4xl text-white mb-4">
              Ready to audit your AI?
            </h2>
            <p className="text-slate-500 text-lg">
              Start for free. No model training required. Results in seconds.
            </p>
          </div>
          <Link to="/audit" className="btn-primary inline-flex items-center gap-2 group text-base px-8 py-4">
            Start Free Audit
            <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
          </Link>
          <p className="text-xs text-slate-700">
            Built for the Google for Developers Solution Challenge · UN SDG Goal 10
          </p>
        </div>
      </section>
    </div>
  )
}
