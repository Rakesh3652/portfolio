import { useCallback, useEffect, useState } from 'react'
import { deleteItem, listItems, updateItem } from '../../lib/adminApi'
import { fromForm, toForm } from '../../lib/itemSchema'
import ItemFields from './ItemFields'
import { cardClass, inputClass } from './styles'
import { Button, LockIcon, Spinner } from './ui'

const GROUPS = [
  { key: 'projects', kind: 'project', label: 'Projects' },
  { key: 'skills', kind: 'skill', label: 'Skills' },
  { key: 'experience', kind: 'experience', label: 'Experience' },
  { key: 'certifications', kind: 'certification', label: 'Certifications' },
  { key: 'notes', kind: 'note', label: 'Notes' },
]

function describe(kind, item) {
  switch (kind) {
    case 'project':
      return { title: item.name, meta: `${item.source} · ${item.slug}` }
    case 'skill':
      return { title: item.name, meta: `${item.category} · ${item.source}` }
    case 'experience':
      return { title: item.role, meta: `${item.organization} · ${item.source}` }
    case 'certification':
      return { title: item.name, meta: `${item.issuer} · ${item.kind} · ${item.source}` }
    default:
      return { title: item.title, meta: `note · updated ${new Date(item.updated_at).toLocaleDateString()}` }
  }
}

export default function ManageItems({ notify, onError }) {
  const [items, setItems] = useState(null)
  const [groupKey, setGroupKey] = useState('projects')
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState(null) // { kind, id, values }
  const [busy, setBusy] = useState(null) // row key
  const [rowError, setRowError] = useState(null) // { key, text }

  const load = useCallback(async () => {
    try {
      setItems(await listItems())
    } catch (err) {
      onError(err)
    }
  }, [onError])

  useEffect(() => {
    load()
  }, [load])

  function fail(err, key) {
    if (err.status === 401 || err.status === 403) onError(err)
    else setRowError({ key, text: err.message })
  }

  async function save() {
    const key = `${editing.kind}:${editing.id}`
    setBusy(key)
    setRowError(null)
    try {
      const result = await updateItem(editing.kind, editing.id, fromForm(editing.kind, editing.values))
      notify(`Saved. Chatbot ${result.knowledge}.`)
      setEditing(null)
      await load()
    } catch (err) {
      fail(err, key)
    } finally {
      setBusy(null)
    }
  }

  async function remove(kind, item) {
    const key = `${kind}:${item.id}`
    const { title } = describe(kind, item)
    if (!window.confirm(`Delete "${title}"? The chatbot will forget it too.`)) return
    setBusy(key)
    setRowError(null)
    try {
      const result = await deleteItem(kind, item.id)
      notify(`Deleted. Chatbot ${result.knowledge}.`)
      if (editing?.id === item.id && editing?.kind === kind) setEditing(null)
      await load()
    } catch (err) {
      fail(err, key)
    } finally {
      setBusy(null)
    }
  }

  const group = GROUPS.find((g) => g.key === groupKey)
  const needle = query.trim().toLowerCase()
  const rows = (items?.[groupKey] ?? []).filter((item) => {
    if (!needle) return true
    const { title, meta } = describe(group.kind, item)
    return `${title} ${meta}`.toLowerCase().includes(needle)
  })

  return (
    <div className={cardClass}>
      <h2 className="text-base font-semibold text-slate-100">Manage items</h2>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {GROUPS.map((g) => (
          <button
            key={g.key}
            type="button"
            aria-pressed={groupKey === g.key}
            onClick={() => {
              setGroupKey(g.key)
              setEditing(null)
              setRowError(null)
            }}
            className={`rounded-lg border px-3 py-1.5 text-sm transition-colors ${
              groupKey === g.key
                ? 'border-cyan-400 text-cyan-300'
                : 'border-slate-700 text-slate-400 hover:border-slate-500 hover:text-slate-200'
            }`}
          >
            {g.label} <span className="text-xs text-slate-500">{items?.[g.key]?.length ?? '–'}</span>
          </button>
        ))}
        <label className="w-full sm:ml-auto sm:w-56">
          <span className="sr-only">Search</span>
          <input type="search" className={inputClass} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search…" />
        </label>
      </div>

      {items === null ? (
        <p className="mt-6 flex items-center gap-2 text-sm text-slate-400">
          <Spinner /> Loading items…
        </p>
      ) : rows.length === 0 ? (
        <p className="mt-6 rounded-lg border border-dashed border-slate-800 p-6 text-center text-sm text-slate-400">
          {needle ? 'No matches for that search.' : `No ${group.label.toLowerCase()} yet.`}
        </p>
      ) : (
        <ul className="mt-4">
          {rows.map((item) => {
            const key = `${group.kind}:${item.id}`
            const { title, meta } = describe(group.kind, item)
            const locked = item.source === 'github'
            const isEditing = editing?.kind === group.kind && editing?.id === item.id

            return (
              <li key={key} className="border-t border-slate-800 py-3 first:border-t-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm text-slate-100">{title}</p>
                    <p className="text-xs text-slate-400">{meta}</p>
                  </div>
                  {locked ? (
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 px-2.5 py-1 text-xs text-slate-400">
                      <LockIcon /> Managed by GitHub
                    </span>
                  ) : (
                    <div className="flex gap-2">
                      <Button
                        disabled={isEditing || busy !== null}
                        onClick={() => {
                          setRowError(null)
                          setEditing({ kind: group.kind, id: item.id, values: toForm(group.kind, item) })
                        }}
                      >
                        Edit
                      </Button>
                      <Button
                        variant="danger"
                        busy={busy === key && !isEditing}
                        disabled={busy !== null}
                        onClick={() => remove(group.kind, item)}
                      >
                        Delete
                      </Button>
                    </div>
                  )}
                </div>

                {isEditing && (
                  <div className="mt-3 rounded-lg border border-slate-800 bg-[#05070d]/60 p-3">
                    <ItemFields
                      kind={group.kind}
                      values={editing.values}
                      onChange={(values) => setEditing({ ...editing, values })}
                      disabled={busy === key}
                    />
                    <div className="mt-3 flex justify-end gap-2">
                      <Button disabled={busy === key} onClick={() => setEditing(null)}>
                        Cancel
                      </Button>
                      <Button variant="primary" busy={busy === key} onClick={save}>
                        Save
                      </Button>
                    </div>
                  </div>
                )}

                {rowError?.key === key && (
                  <p role="alert" className="mt-2 text-sm text-red-300">
                    {rowError.text}
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}