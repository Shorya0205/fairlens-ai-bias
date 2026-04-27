import React from 'react'

export function Skeleton({ className = '' }) {
  return (
    <div className={`animate-pulse bg-navy-700/60 rounded-lg ${className}`} />
  )
}

export function ResultsSkeleton() {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Score skeleton */}
      <div className="card flex flex-col md:flex-row items-center gap-8">
        <div className="w-48 h-48 rounded-full bg-navy-700/60 animate-pulse" />
        <div className="flex-1 space-y-3 w-full">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-48" />
          <div className="grid grid-cols-3 gap-4 mt-4">
            {[...Array(3)].map((_, i) => (
              <Skeleton key={i} className="h-16" />
            ))}
          </div>
        </div>
      </div>
      {/* Cards skeleton */}
      {[...Array(2)].map((_, i) => (
        <Skeleton key={i} className="h-64 w-full" />
      ))}
    </div>
  )
}
