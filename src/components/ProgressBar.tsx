interface ProgressBarProps {
  value: number
  label: string
}

export function ProgressBar({ value, label }: ProgressBarProps) {
  const pct = Math.max(0, Math.min(100, Math.round(value)))
  return (
    <div className="w-full">
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <span className="font-display text-xl font-bold text-navy-900">{label}</span>
        <span className="font-display text-2xl font-extrabold text-navy-900">{pct}%</span>
      </div>
      <div
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
        className="h-8 w-full overflow-hidden rounded-full border-4 border-navy-900 bg-white"
      >
        <div
          className="h-full rounded-r-full bg-gold transition-[width] duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}
