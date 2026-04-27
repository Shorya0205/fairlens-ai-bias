import React, { useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { Upload, File, X, CheckCircle } from 'lucide-react'

export default function FileUploader({
  onFileSelect,
  file,
  accept = { 'text/csv': ['.csv'], 'application/json': ['.json'] },
  label = 'Drop your dataset here',
  sublabel = 'Supports CSV and JSON files up to 50MB',
  className = '',
}) {
  const onDrop = useCallback(
    (accepted) => {
      if (accepted.length > 0) onFileSelect(accepted[0])
    },
    [onFileSelect]
  )

  const { getRootProps, getInputProps, isDragActive, isDragReject } = useDropzone({
    onDrop,
    accept,
    maxFiles: 1,
    maxSize: 50 * 1024 * 1024,
  })

  const formatSize = (bytes) => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  return (
    <div className={className}>
      {file ? (
        <div className="flex items-center gap-3 bg-navy-800/60 border border-emerald-500/30 rounded-xl p-4">
          <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-slate-200 truncate">{file.name}</p>
            <p className="text-xs text-slate-500 font-mono">{formatSize(file.size)}</p>
          </div>
          <button
            onClick={() => onFileSelect(null)}
            className="text-slate-500 hover:text-red-400 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div
          {...getRootProps()}
          className={`
            relative border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-200
            ${isDragActive && !isDragReject
              ? 'border-fair/60 bg-fair/5 scale-[1.01]'
              : isDragReject
              ? 'border-red-500/60 bg-red-500/5'
              : 'border-navy-600 hover:border-navy-500 hover:bg-navy-800/30 bg-navy-900/30'
            }
          `}
        >
          <input {...getInputProps()} />
          <div className="flex flex-col items-center gap-3">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center transition-colors ${
              isDragActive ? 'bg-fair/15 border border-fair/30' : 'bg-navy-800 border border-navy-700'
            }`}>
              <Upload className={`w-5 h-5 ${isDragActive ? 'text-fair' : 'text-slate-500'}`} />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-300">
                {isDragReject
                  ? 'File type not supported'
                  : isDragActive
                  ? 'Release to upload'
                  : label}
              </p>
              <p className="text-xs text-slate-600 mt-1">{sublabel}</p>
            </div>
            <span className="text-xs text-slate-600 bg-navy-800 px-3 py-1 rounded-full border border-navy-700">
              Browse files
            </span>
          </div>
        </div>
      )}
    </div>
  )
}
