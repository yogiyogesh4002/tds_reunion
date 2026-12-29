import { forwardRef } from 'react'
import { cn } from '@/lib/utils'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
type Size = 'lg' | 'md' | 'sm'

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  fullWidth?: boolean
}

/* Gold on navy text is the loudest, warmest, highest-contrast pairing in the
   brand palette — it is reserved for the one action we want tapped. */
const variants: Record<Variant, string> = {
  primary:
    'bg-gold text-navy-900 shadow-lift hover:bg-gold-300 active:translate-y-1 active:shadow-none border-4 border-navy-900',
  secondary:
    'bg-navy text-white shadow-lift-navy hover:bg-navy-500 active:translate-y-1 active:shadow-none border-4 border-navy-900',
  ghost: 'bg-white text-navy-900 border-4 border-navy-200 hover:border-navy hover:bg-navy-50',
  danger: 'bg-coral text-white border-4 border-coral-600 hover:bg-coral-600',
}

const sizes: Record<Size, string> = {
  lg: 'min-h-[76px] px-8 py-5 text-2xl',
  md: 'min-h-[60px] px-6 py-3 text-lg',
  sm: 'min-h-[48px] px-5 py-2 text-base',
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'lg', fullWidth, className, children, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      className={cn(
        'inline-flex items-center justify-center gap-3 rounded-2xl font-display font-bold',
        'transition-[background-color,transform,box-shadow] duration-150',
        'disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none disabled:translate-y-0',
        variants[variant],
        sizes[size],
        fullWidth && 'w-full',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
})
