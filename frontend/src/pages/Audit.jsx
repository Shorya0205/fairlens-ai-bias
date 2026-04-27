import React, { useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Database, Brain, Plus, X, ChevronDown, Loader2, AlertCircle } from 'lucide-react'
import FileUploader from '../components/FileUploader'
import { api } from '../hooks/api'

const COMMON_ATTRIBUTES = ['gender', 'race', 'age', 'religion', 'nationality', 'disability', 'income', 'education']

const DEMO_RESULTS = {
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
          male: { count: 275, positive_rate: 0.782, proportion: 0.55 },
          female: { count: 225, positive_rate: 0.460, proportion: 0.45 },
        },
        disparate_impact_ratio: 0.589,
        statistical_parity_difference: 0.322,
        class_imbalance_score: 0.495,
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

export default function Audit() {
  const navigate = useNavigate()
  const [tab, setTab] = useState('dataset')
  const [datasetFile, setDatasetFile] = useState(null)
  const [modelFile, setModelFile] = useState(null)
  const [testDataFile, setTestDataFile] = useState(null)
  const [selectedAttrs, setSelectedAttrs] = useState([])
  const [customAttr, setCustomAttr] = useState('')
  const [targetColumn, setTargetColumn] = useState('')
  const [useCase, setUseCase] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const toggleAttr = (attr) => {
    setSelectedAttrs((prev) =>
      prev.includes(attr) ? prev.filter((a) => a !== attr) : [...prev, attr]
    )
  }

  const addCustomAttr = () => {
    const trimmed = customAttr.trim().toLowerCase()
    if (trimmed && !selectedAttrs.includes(trimmed)) {
      setSelectedAttrs((prev) => [...prev, trimmed])
      setCustomAttr('')
    }
  }

  const removeAttr = (attr) => setSelectedAttrs((prev) => prev.filter((a) => a !== attr))

  const canSubmit = () => {
    if (selectedAttrs.length === 0 || !targetColumn.trim()) return false
    if (tab === 'dataset') return !!datasetFile
    return !!modelFile && !!testDataFile
  }

  const runDemo = () => {
    const key = `fl_report_${DEMO_RESULTS.report_id}`
    localStorage.setItem(key, JSON.stringify(DEMO_RESULTS))
    navigate(`/results/${DEMO_RESULTS.report_id}`)
  }

  const handleSubmit = async () => {
    setError(null)
    setLoading(true)
    try {
      const fd = new FormData()
      fd.append('sensitive_attributes', JSON.stringify(selectedAttrs))
      fd.append('target_column', targetColumn)
      fd.append('use_case', useCase || 'general decision-making')

      let result
      if (tab === 'dataset') {
        fd.append('file', datasetFile)
        result = await api.auditDataset(fd)
      } else {
        fd.append('model_file', modelFile)
        fd.append('dataset_file', testDataFile)
        result = await api.auditModel(fd)
      }

      // Store in localStorage for retrieval on results page
      localStorage.setItem(`fl_report_${result.report_id}`, JSON.stringify(result))
      navigate(`/results/${result.report_id}`)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen pt-24 pb-16">
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        {/* Header */}
        <div className="mb-10">
          <h1 className="font-display text-4xl text-white mb-2">Run an Audit</h1>
          <p className="text-slate-500">
            Upload your data and configure the audit. Results in seconds.
          </p>
        </div>

        {/* Tab switcher */}
        <div className="flex gap-1 bg-navy-900 border border-navy-700 rounded-xl p-1 mb-8">
          {[
            { key: 'dataset', label: 'Dataset Audit', icon: Database },
            { key: 'model', label: 'Model Audit', icon: Brain },
          ].map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-medium transition-all ${
                tab === key
                  ? 'bg-fair/10 text-fair border border-fair/20'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
        </div>

        <div className="space-y-6">
          {/* File upload(s) */}
          {tab === 'dataset' ? (
            <div className="card space-y-3">
              <div>
                <label className="text-sm font-medium text-slate-300 mb-1 block">
                  Dataset File <span className="text-red-400">*</span>
                </label>
                <p className="text-xs text-slate-600 mb-3">CSV or JSON with your data rows</p>
              </div>
              <FileUploader
                onFileSelect={setDatasetFile}
                file={datasetFile}
                label="Drop your dataset here"
                sublabel="Supports CSV and JSON files up to 50MB"
              />
            </div>
          ) : (
            <div className="card space-y-5">
              <div>
                <label className="text-sm font-medium text-slate-300 mb-1 block">
                  Model File <span className="text-red-400">*</span>
                </label>
                <p className="text-xs text-slate-600 mb-3">Trained scikit-learn (.pkl) or ONNX (.onnx) model</p>
                <FileUploader
                  onFileSelect={setModelFile}
                  file={modelFile}
                  accept={{ 'application/octet-stream': ['.pkl', '.onnx'] }}
                  label="Drop your model file here"
                  sublabel="Supports .pkl and .onnx files"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-slate-300 mb-1 block">
                  Test Dataset <span className="text-red-400">*</span>
                </label>
                <p className="text-xs text-slate-600 mb-3">CSV with features and ground-truth labels</p>
                <FileUploader
                  onFileSelect={setTestDataFile}
                  file={testDataFile}
                  label="Drop your test dataset here"
                  sublabel="Must include sensitive attributes and target column"
                />
              </div>
            </div>
          )}

          {/* Sensitive attributes */}
          <div className="card space-y-4">
            <div>
              <label className="text-sm font-medium text-slate-300 mb-1 block">
                Sensitive Attributes <span className="text-red-400">*</span>
              </label>
              <p className="text-xs text-slate-600">
                Select the columns to check for bias. These are protected characteristics.
              </p>
            </div>

            {/* Common attribute chips */}
            <div className="flex flex-wrap gap-2">
              {COMMON_ATTRIBUTES.map((attr) => (
                <button
                  key={attr}
                  onClick={() => toggleAttr(attr)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                    selectedAttrs.includes(attr)
                      ? 'bg-fair/10 text-fair border-fair/30'
                      : 'border-navy-600 text-slate-500 hover:text-slate-300 hover:border-navy-500'
                  }`}
                >
                  {attr}
                </button>
              ))}
            </div>

            {/* Custom attribute input */}
            <div className="flex gap-2">
              <input
                value={customAttr}
                onChange={(e) => setCustomAttr(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addCustomAttr()}
                placeholder="Custom attribute name..."
                className="input-field flex-1"
              />
              <button
                onClick={addCustomAttr}
                className="btn-secondary px-4 py-2.5 flex items-center gap-1 text-sm"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {/* Selected chips */}
            {selectedAttrs.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {selectedAttrs.map((attr) => (
                  <span
                    key={attr}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-fair/10 text-fair border border-fair/20 text-xs font-medium"
                  >
                    {attr}
                    <button onClick={() => removeAttr(attr)}>
                      <X className="w-3 h-3 hover:text-white transition-colors" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Target column */}
          <div className="card space-y-3">
            <div>
              <label className="text-sm font-medium text-slate-300 mb-1 block">
                Target Column <span className="text-red-400">*</span>
              </label>
              <p className="text-xs text-slate-600 mb-3">
                The outcome column the model is trying to predict (e.g., "hired", "approved", "loan_granted")
              </p>
            </div>
            <input
              value={targetColumn}
              onChange={(e) => setTargetColumn(e.target.value)}
              placeholder="e.g. hired"
              className="input-field"
            />
          </div>

          {/* Use case */}
          <div className="card space-y-3">
            <div>
              <label className="text-sm font-medium text-slate-300 mb-1 block">
                Use Case <span className="text-slate-600 text-xs">(optional)</span>
              </label>
              <p className="text-xs text-slate-600 mb-3">
                Helps the AI generate more relevant explanations
              </p>
            </div>
            <input
              value={useCase}
              onChange={(e) => setUseCase(e.target.value)}
              placeholder="e.g. employee hiring decisions, loan approvals, medical diagnosis"
              className="input-field"
            />
          </div>

          {/* Error */}
          {error && (
            <div className="flex items-start gap-3 bg-red-500/10 border border-red-500/30 rounded-xl p-4">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-red-400">Audit failed</p>
                <p className="text-xs text-red-400/70 mt-0.5">{error}</p>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3">
            <button
              onClick={handleSubmit}
              disabled={!canSubmit() || loading}
              className={`flex-1 btn-primary flex items-center justify-center gap-2 py-3.5 text-base ${
                !canSubmit() && !loading ? 'opacity-40 cursor-not-allowed' : ''
              }`}
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Analyzing…
                </>
              ) : (
                'Run Audit'
              )}
            </button>
            <button
              onClick={runDemo}
              className="btn-secondary px-5 py-3.5 text-sm whitespace-nowrap"
            >
              Try Demo
            </button>
          </div>

          <p className="text-center text-xs text-slate-700">
            Files are processed securely and not stored permanently. Demo uses the hiring bias dataset.
          </p>
        </div>
      </div>
    </div>
  )
}
