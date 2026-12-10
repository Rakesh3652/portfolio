import { useState } from 'react'
import { approveProposal, rejectProposal } from '../../lib/adminApi'
import { KIND_LABELS, fromForm, toForm } from '../../lib/itemSchema'
import ItemFields from './ItemFields'
import { cardClass } from './styles'
import { Button, KindChip, Spinner } from './ui'

function ProposalCard({ proposal, onDone, onError }) {
  const [values, setValues] = useState(() => toForm(proposal.kind, proposal.payload))
  const [busy, setBusy] = useState(null) // 'approve' | 'reject' | null
  const [error, setError] = useState('')

  async function run(action) {
    setBusy(action)
    setError('')
    try {
      const result =
        action === 'approve'
          ? await approveProposal(proposal.id, fromForm(proposal.kind, values))
          : await rejectProposal(proposal.id)
      await onDone(action, proposal, result)
    } catch (err) {
      if (err.status === 401 || err.status === 403) onError(err)
      else setError(err.message)
      setBusy(null)
    }
  }

  return (
    <article className="rounded-lg border border-slate-800 p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <KindChip kind={proposal.kind} />
        <time className="text-xs text-slate-500" dateTime={proposal.created_at}>
          {new Date(proposal.created_at).toLocaleString()}
        </time>
      </div>

      <ItemFields kind={proposal.kind} values={values} onChange={setValues} disabled={busy !== null} />

      {proposal.reason && <p className="mt-3 text-xs text-slate-400">Why: {proposal.reason}</p>}
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-300">
          {error}
        </p>
      )}

      <div className="mt-4 flex justify-end gap-2">
        <Button busy={busy === 'reject'} disabled={busy !== null} onClick={() => run('reject')}>
          Reject
        </Button>
        <Button variant="primary" busy={busy === 'approve'} disabled={busy !== null} onClick={() => run('approve')}>
          Approve
        </Button>
      </div>
    </article>
  )
}

export default function ProposalList({ proposals, onChanged, notify, onError }) {
  async function handleDone(action, proposal, result) {
    if (action === 'approve') {
      notify(`Approved ${KIND_LABELS[proposal.kind].toLowerCase()}. Chatbot ${result.knowledge}.`)
    } else {
      notify('Proposal rejected.')
    }
    await onChanged()
  }

  return (
    <div className={cardClass}>
      <h2 className="text-base font-semibold text-slate-100">Review proposals</h2>
      <p className="mt-1 text-xs text-slate-400">Nothing goes live until you approve it. You can edit any field first.</p>

      <div className="mt-4 space-y-3">
        {proposals === null ? (
          <p className="flex items-center gap-2 text-sm text-slate-400">
            <Spinner /> Loading proposals…
          </p>
        ) : proposals.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-800 p-6 text-center text-sm text-slate-400">
            No proposals waiting. Add knowledge to create some.
          </p>
        ) : (
          proposals.map((p) => <ProposalCard key={p.id} proposal={p} onDone={handleDone} onError={onError} />)
        )}
      </div>
    </div>
  )
}