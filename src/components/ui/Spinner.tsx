import { cn } from '@/lib/utils'

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      role="status"
      aria-live="polite"
      className={cn(
        'inline-block h-8 w-8 animate-spin rounded-full border-4 border-navy-200 border-t-gold',
        className,
      )}
    />
  )
}

export function FullPageLoader({ label }: { label: string }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-6">
      <Spinner className="h-14 w-14" />
      <p className="text-xl font-bold text-navy-900">{label}</p>
    </div>
  )
}
