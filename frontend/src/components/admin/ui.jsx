import { KIND_LABELS } from '../../lib/itemSchema'

export function Spinner({ className = '' }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent ${className}`}
    />
  )
}

const VARIANTS = {
  primary: 'border-cyan-400 bg-cyan-400 text-slate-950 hover:bg-cyan-300',
  secondary: 'border-slate-700 text-slate-200 hover:border-slate-500 hover:bg-white/5',
  danger: 'border-slate-700 text-red-300 hover:border-red-400/60 hover:bg-red-500/10',
}

export function Button({ variant = 'secondary', busy = false, disabled = false, className = '', children, ...props }) {
  return (
    <button
      type="button"
      {...props}
      disabled={busy || disabled}
      aria-busy={busy || undefined}
      className={
        'inline-flex items-center justify-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-medium ' +
        'transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 ' +
        `disabled:cursor-not-allowed disabled:opacity-60 ${VARIANTS[variant]} ${className}`
      }
    >
      {busy && <Spinner />}
      {children}
    </button>
  )
}

const CHIP_COLORS = {
  skill: 'bg-cyan-400/10 text-cyan-300',
  note: 'bg-cyan-400/10 text-cyan-300',
  project: 'bg-violet-400/10 text-violet-300',
  experience: 'bg-violet-400/10 text-violet-300',
  certification: 'bg-violet-400/10 text-violet-300',
}

export function KindChip({ kind }) {
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${CHIP_COLORS[kind] ?? 'bg-slate-800 text-slate-300'}`}>
      {KIND_LABELS[kind] ?? kind}
    </span>
  )
}

export function LockIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  )
}