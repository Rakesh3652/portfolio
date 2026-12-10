// Form definitions for each knowledge type. Mirrors the Pydantic schemas in backend/app/knowledge.py.

export const KIND_LABELS = {
  skill: 'Skill',
  project: 'Project',
  experience: 'Experience',
  certification: 'Certification',
  note: 'Note',
}

export const FIELDS = {
  skill: [
    { name: 'category', label: 'Category', placeholder: 'Frontend' },
    { name: 'name', label: 'Skill', placeholder: 'GSAP' },
  ],
  project: [
    { name: 'name', label: 'Name' },
    { name: 'summary', label: 'Summary', type: 'textarea', rows: 3 },
    { name: 'highlights', label: 'Highlights (one per line)', type: 'lines', rows: 4 },
    { name: 'tech', label: 'Tech (comma separated)', type: 'csv', placeholder: 'React, FastAPI, Postgres' },
    { name: 'repo_url', label: 'Repository URL', type: 'url', optional: true, placeholder: 'https://github.com/...' },
    { name: 'live_url', label: 'Live URL', type: 'url', optional: true, placeholder: 'https://...' },
  ],
  experience: [
    { name: 'role', label: 'Role' },
    { name: 'organization', label: 'Organization' },
    { name: 'location', label: 'Location', optional: true, placeholder: 'Remote' },
    { name: 'start_month', label: 'Start', type: 'month', placeholder: 'YYYY-MM' },
    { name: 'end_month', label: 'End (empty = present)', type: 'month', optional: true, placeholder: 'YYYY-MM' },
    { name: 'bullets', label: 'What you did (one per line)', type: 'lines', rows: 4 },
  ],
  certification: [
    { name: 'name', label: 'Name' },
    { name: 'issuer', label: 'Issuer' },
    { name: 'kind', label: 'Type', type: 'select', options: ['certification', 'achievement'] },
  ],
  note: [
    { name: 'title', label: 'Title' },
    { name: 'content', label: 'Content', type: 'textarea', rows: 8 },
  ],
}

/** API data -> form strings. */
export function toForm(kind, data = {}) {
  const values = {}
  for (const field of FIELDS[kind]) {
    const value = data[field.name]
    if (field.type === 'lines') values[field.name] = (value ?? []).join('\n')
    else if (field.type === 'csv') values[field.name] = (value ?? []).join(', ')
    else if (field.type === 'month') values[field.name] = value ? String(value).slice(0, 7) : ''
    else if (field.type === 'select') values[field.name] = value ?? field.options[0]
    else values[field.name] = value ?? ''
  }
  return values
}

/** Form strings -> API data. The server validates again. */
export function fromForm(kind, values) {
  const data = {}
  for (const field of FIELDS[kind]) {
    const value = values[field.name] ?? ''
    if (field.type === 'lines') data[field.name] = value.split('\n').map((s) => s.trim()).filter(Boolean)
    else if (field.type === 'csv') data[field.name] = value.split(',').map((s) => s.trim()).filter(Boolean)
    else if (field.type === 'month') data[field.name] = value ? `${value}-01` : null
    else {
      const text = value.trim()
      data[field.name] = text === '' && field.optional ? null : text
    }
  }
  return data
}