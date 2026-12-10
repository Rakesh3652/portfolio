import { useCallback, useEffect, useState } from 'react'
import { getMe, listProposals, loginUrl, logout } from '../../lib/adminApi'
import AddKnowledge from './AddKnowledge'
import ManageItems from './ManageItems'
import ProposalList from './ProposalList'
import { cardClass } from './styles'
import { Button, Spinner } from './ui'

const LOGIN_ERRORS = {
  state: 'The sign-in link expired. Try again.',
  github: "GitHub didn't respond. Try again.",
  denied: "That GitHub account isn't allowed here.",
}

const TABS = [
  { id: 'add', label: 'Add knowledge' },
  { id: 'review', label: 'Review' },
  { id: 'manage', label: 'Manage items' },
]

function readLoginError() {
  const query = window.location.hash.split('?')[1]
  if (!query) return null
  return LOGIN_ERRORS[new URLSearchParams(query).get('error')] ?? null
}

function Shell({ children }) {
  return <main className="min-h-screen bg-[#05070d] text-slate-200">{children}</main>
}

function SignIn({ notice }) {
  return (
    <Shell>
      <div className="mx-auto flex min-h-screen max-w-md items-center px-4">
        <div className={`${cardClass} w-full text-center`}>
          <div className="mx-auto flex size-12 items-center justify-center rounded-xl bg-violet-400/15 font-semibold text-violet-300">
            RP
          </div>
          <h1 className="mt-4 text-xl font-semibold text-slate-100">Admin</h1>
          <p className="mt-1 text-sm text-slate-400">Only the site owner can sign in.</p>
          {notice && (
            <p role="alert" className="mt-4 rounded-lg border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-200">
              {notice}
            </p>
          )}
          <a
            href={loginUrl}
            className="mt-6 inline-flex w-full items-center justify-center rounded-lg bg-cyan-400 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
          >
            Sign in with GitHub
          </a>
          <a href="#/" className="mt-4 inline-block text-sm text-slate-400 hover:text-slate-200">
            ← Back to site
          </a>
        </div>
      </div>
    </Shell>
  )
}

export default function AdminApp() {
  const [me, setMe] = useState(undefined) // undefined = loading, null = signed out
  const [notice, setNotice] = useState(readLoginError)
  const [tab, setTab] = useState('add')
  const [proposals, setProposals] = useState(null)
  const [toast, setToast] = useState(null)

    useEffect(() => {
    const previousTitle = document.title
    document.title = 'Admin · Rakesh Prajapati'
    const robots = document.createElement('meta')
    robots.name = 'robots'
    robots.content = 'noindex, nofollow'
    document.head.appendChild(robots)
    return () => {
      document.title = previousTitle
      robots.remove()
    }
  }, [])
  useEffect(() => {
    if (window.location.hash.includes('?')) {
      window.history.replaceState(null, '', `${window.location.pathname}#/admin`)
    }
    getMe()
      .then(setMe)
      .catch(() => {
        setMe(null)
        setNotice("Couldn't reach the server. Try again in a moment.")
      })
  }, [])

  useEffect(() => {
    if (!toast) return undefined
    const timer = setTimeout(() => setToast(null), 6000)
    return () => clearTimeout(timer)
  }, [toast])

  const handleError = useCallback((err) => {
    if (err.status === 401 || err.status === 403) {
      setMe(null)
      setNotice('Your session expired. Sign in again.')
      return
    }
    setToast({ type: 'error', text: err.message })
  }, [])

  const notify = useCallback((text) => setToast({ type: 'success', text }), [])

  const loadProposals = useCallback(async () => {
    try {
      setProposals(await listProposals())
    } catch (err) {
      handleError(err)
    }
  }, [handleError])

  useEffect(() => {
    if (me) loadProposals()
  }, [me, loadProposals])

  async function handleCreated(count, problems) {
    const skipped = problems.length ? ` Skipped: ${problems.join('; ')}` : ''
    notify(`${count} proposal${count === 1 ? '' : 's'} ready for review.${skipped}`)
    await loadProposals()
    setTab('review')
  }

  async function handleSignOut() {
    try {
      await logout()
    } catch {
      // The session is cleared locally either way.
    }
    setMe(null)
    setNotice('You signed out.')
  }

  if (me === undefined) {
    return (
      <Shell>
        <div className="flex min-h-screen items-center justify-center gap-2 text-sm text-slate-400">
          <Spinner /> Checking your session…
        </div>
      </Shell>
    )
  }

  if (!me) return <SignIn notice={notice} />

  const pending = proposals?.length ?? 0
  const expires = new Date(me.expires_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

  return (
    <Shell>
      <div className="mx-auto max-w-4xl px-4 py-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-lg bg-violet-400/15 text-sm font-semibold text-violet-300">
              RP
            </div>
            <div>
              <h1 className="text-lg font-semibold text-slate-100">Knowledge manager</h1>
              <p className="text-xs text-slate-400">
                Signed in as {me.login} · session ends {expires}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <a
              href="#/"
              className="inline-flex items-center rounded-lg border border-slate-700 px-3 py-1.5 text-sm text-slate-200 transition-colors hover:border-slate-500 hover:bg-white/5"
            >
              View site
            </a>
            <Button onClick={handleSignOut}>Sign out</Button>
          </div>
        </header>

                <div role="tablist" aria-label="Admin sections" className="mt-6 flex gap-1 border-b border-slate-800">
          {TABS.map((t) => (
            <button
              key={t.id}
              id={`tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              aria-controls="admin-panel"
              onClick={() => setTab(t.id)}
              className={`-mb-px inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2 text-sm transition-colors ${
                tab === t.id ? 'border-cyan-400 text-cyan-300' : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              {t.label}
              {t.id === 'review' && pending > 0 && (
                <span className="rounded-full bg-cyan-400/15 px-2 text-xs text-cyan-300">{pending}</span>
              )}
            </button>
          ))}
        </div>

        <section id="admin-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="mt-6">
          {tab === 'add' && <AddKnowledge onCreated={handleCreated} onError={handleError} />}
          {tab === 'review' && (
            <ProposalList proposals={proposals} onChanged={loadProposals} notify={notify} onError={handleError} />
          )}
          {tab === 'manage' && <ManageItems notify={notify} onError={handleError} />}
        </section>
      </div>

      <div aria-live="polite" className="fixed bottom-4 right-4 z-50 max-w-sm">
        {toast && (
          <div
            role={toast.type === 'error' ? 'alert' : 'status'}
            className={`flex items-start gap-3 rounded-lg border p-3 text-sm ${
              toast.type === 'error'
                ? 'border-red-500/40 bg-[#1a0b10] text-red-200'
                : 'border-cyan-400/40 bg-[#071a20] text-cyan-100'
            }`}
          >
            <span className="flex-1">{toast.text}</span>
            <button type="button" aria-label="Dismiss" onClick={() => setToast(null)} className="text-slate-400 hover:text-slate-200">
              ×
            </button>
          </div>
        )}
      </div>
    </Shell>
  )
}