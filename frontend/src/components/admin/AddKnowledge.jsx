import { useId, useRef, useState } from 'react'
import { createProposals, uploadFile } from '../../lib/adminApi'
import { cardClass, inputClass } from './styles'
import { Button } from './ui'

const MAX_CHARS = 20_000
const MAX_FILE_BYTES = 2_000_000
const ALLOWED_FILE = /\.(pdf|md|txt)$/i

const MODES = [
  { id: 'extract', label: 'AI extract', hint: 'The AI splits your text into skills, projects, experience and more.' },
  { id: 'note', label: 'Save as note', hint: 'Keeps the text as one note the chatbot can read.' },
]

export default function AddKnowledge({ onCreated, onError }) {
  const [mode, setMode] = useState('extract')
  const [text, setText] = useState('')
  const [title, setTitle] = useState('')
  const [busy, setBusy] = useState(null) // 'text' | 'file' | null
  const [problems, setProblems] = useState([])
  const [dragging, setDragging] = useState(false)
  const fileInput = useRef(null)
  const ids = useId()

  function handleResult(result, clear) {
    if (result.proposals.length) {
      clear()
      onCreated(result.proposals.length, result.problems)
    } else {
      setProblems(result.problems.length ? result.problems : ['Nothing to add was found. Try adding more detail.'])
    }
  }

  function handleFailure(err) {
    if (err.status === 401 || err.status === 403) onError(err)
    else setProblems([err.message])
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (!text.trim()) {
      setProblems(['Write something first.'])
      return
    }
    setBusy('text')
    setProblems([])
    try {
      const result = await createProposals({ text, mode, title: mode === 'note' ? title.trim() || null : null })
      handleResult(result, () => {
        setText('')
        setTitle('')
      })
    } catch (err) {
      handleFailure(err)
    } finally {
      setBusy(null)
    }
  }

  async function handleFile(file) {
    if (!file) return
    if (!ALLOWED_FILE.test(file.name)) {
      setProblems(['Only .pdf, .md and .txt files are allowed.'])
      return
    }
    if (file.size > MAX_FILE_BYTES) {
      setProblems(['Files are limited to 2 MB.'])
      return
    }
    setBusy('file')
    setProblems([])
    try {
      handleResult(await uploadFile(file), () => {})
    } catch (err) {
      handleFailure(err)
    } finally {
      setBusy(null)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  return (
    <div className={cardClass}>
      <h2 className="text-base font-semibold text-slate-100">Add knowledge</h2>

      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        <div role="radiogroup" aria-label="How to save" className="flex flex-wrap gap-2">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={mode === m.id}
              onClick={() => setMode(m.id)}
              className={`rounded-lg border px-3 py-1.5 text-sm transition-colors ${
                mode === m.id
                  ? 'border-cyan-400 bg-cyan-400 text-slate-950'
                  : 'border-slate-700 text-slate-300 hover:border-slate-500'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-slate-400">{MODES.find((m) => m.id === mode).hint}</p>

        {mode === 'note' && (
          <div>
            <label htmlFor={`${ids}-title`} className="mb-1 block text-xs text-slate-400">
              Note title <span className="text-slate-500">· optional</span>
            </label>
            <input
              id={`${ids}-title`}
              className={inputClass}
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="How I built my portfolio chatbot"
            />
          </div>
        )}

        <div>
          <label htmlFor={`${ids}-text`} className="sr-only">
            Knowledge text
          </label>
          <textarea
            id={`${ids}-text`}
            rows={6}
            maxLength={MAX_CHARS}
            className={inputClass}
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              if (problems.length) setProblems([])
            }}
            placeholder="I finished the Google Cloud Generative AI badge and added Redis caching to HireFlow AI."
          />
        </div>

        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-slate-500">
            {text.length.toLocaleString()} / {MAX_CHARS.toLocaleString()}
          </span>
          <Button type="submit" variant="primary" busy={busy === 'text'} disabled={busy !== null}>
            {mode === 'extract' ? 'Create proposals' : 'Create note proposal'}
          </Button>
        </div>
      </form>

      <label
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          handleFile(e.dataTransfer.files?.[0])
        }}
        className={`mt-4 flex cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed px-4 py-6 text-center text-sm transition-colors ${
          dragging ? 'border-cyan-400 bg-cyan-400/5 text-cyan-200' : 'border-slate-700 text-slate-400 hover:border-slate-500'
        }`}
      >
        <input
          ref={fileInput}
          type="file"
          accept=".pdf,.md,.txt"
          className="sr-only"
          disabled={busy !== null}
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
        {busy === 'file' ? (
          <span className="text-cyan-300">Reading file…</span>
        ) : (
          <>
            <span>
              Drop a PDF, .md or .txt file here, or <span className="text-cyan-300 underline">browse</span>
            </span>
            <span className="text-xs text-slate-500">Max 2 MB · 30 pages. It becomes a note proposal.</span>
          </>
        )}
      </label>

      {problems.length > 0 && (
        <ul role="alert" className="mt-4 space-y-1 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">
          {problems.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
      )}
    </div>
  )
}