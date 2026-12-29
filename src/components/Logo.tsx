import { cn } from '@/lib/utils'

type Size = 'sm' | 'md' | 'lg'

const heights: Record<Size, string> = {
  sm: 'h-9', //  admin header
  md: 'h-14', // QR print card
  lg: 'h-20', // guest upload page
}

interface LogoProps {
  size?: Size
  /**
   * logo.png has a transparent background (keyed from the supplied JPG, whose
   * backdrop was rgb(247,247,247) — grey enough to show as a box on the cream
   * page). It therefore sits directly on the background and needs no plate;
   * the plate remains available for dark surfaces such as the admin header.
   */
  plate?: boolean
  className?: string
}

export function Logo({ size = 'lg', plate = false, className }: LogoProps) {
  const img = (
    <img
      src="/logo.png"
      alt="TDS Global — Beyond Training, Into Transformation"
      width={612}
      height={408}
      className={cn('w-auto object-contain', heights[size])}
    />
  )

  if (!plate) return <div className={className}>{img}</div>

  return (
    <div
      className={cn(
        'inline-flex items-center justify-center rounded-2xl border-4 border-navy-900 bg-white px-5 py-3 shadow-card',
        className,
      )}
    >
      {img}
    </div>
  )
}
