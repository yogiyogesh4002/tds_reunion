import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}
interface State {
  hasError: boolean
}

/** Keeps a crash from showing a blank white page to an elderly visitor. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled error', error, info)
  }

  render() {
    if (!this.state.hasError) return this.props.children
    return (
      <div className="mx-auto flex min-h-screen max-w-xl items-center px-4">
        <div className="w-full rounded-3xl border-4 border-navy-900 bg-white p-8 text-center shadow-card">
          <h1 className="font-display text-3xl font-extrabold text-navy-900">
            Something went wrong
          </h1>
          <p className="mt-4 text-xl text-navy-700">
            Please close this page and open it again.
          </p>
          <p lang="ta" className="mt-2 font-tamil text-xl text-navy-700">
            இந்தப் பக்கத்தை மூடி மீண்டும் திறக்கவும்.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 min-h-[68px] w-full rounded-2xl border-4 border-navy-900 bg-gold px-6 font-display text-2xl font-bold text-navy-900"
          >
            Open again
          </button>
        </div>
      </div>
    )
  }
}
