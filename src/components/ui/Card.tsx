import { cn } from '@/lib/utils'

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Shows the 80s colour stripe across the top edge. */
  stripe?: boolean
}

export function Card({ stripe = false, className, children, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-3xl border-4 border-navy-900 bg-white shadow-card',
        className,
      )}
      {...props}
    >
      {stripe && <div className="retro-stripe h-3 w-full" aria-hidden="true" />}
      <div className={cn(stripe ? 'p-6 sm:p-8' : 'p-6 sm:p-8')}>{children}</div>
    </div>
  )
}
