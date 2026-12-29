import { forwardRef, useId } from 'react'
import { cn } from '@/lib/utils'

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string
  hint?: string
  error?: string
  /** Rendered to the right of the field, e.g. a voice-input button. */
  trailing?: React.ReactNode
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, hint, error, trailing, className, id, ...props },
  ref,
) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const hintId = `${inputId}-hint`
  const errorId = `${inputId}-error`

  return (
    <div className="w-full">
      <label htmlFor={inputId} className="mb-2 block font-display text-xl font-bold text-navy-900">
        {label}
      </label>
      {hint && (
        <p id={hintId} className="mb-3 text-base text-navy-700/80">
          {hint}
        </p>
      )}
      <div className="flex items-stretch gap-3">
        <input
          ref={ref}
          id={inputId}
          aria-describedby={cn(hint && hintId, error && errorId) || undefined}
          aria-invalid={error ? true : undefined}
          className={cn(
            'min-h-[68px] w-full rounded-2xl border-4 bg-white px-5 text-xl text-navy-900',
            'placeholder:text-navy-700/40',
            error ? 'border-coral' : 'border-navy-200 focus:border-navy',
            className,
          )}
          {...props}
        />
        {trailing}
      </div>
      {error && (
        <p id={errorId} role="alert" className="mt-2 text-base font-bold text-coral-600">
          {error}
        </p>
      )}
    </div>
  )
})
