// Client for the admin API. Session cookie is sent automatically; changes also send the CSRF header.

const BASE = '/api'
let csrfToken = null

export const loginUrl = `${BASE}/auth/login`

export class AdminError extends Error {
  constructor(message, status) {
    super(message)
    this.name = 'AdminError'
    this.status = status
  }
}

function errorMessage(body, status) {
  const detail = body?.detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail) && detail.length) return detail.map((d) => d.msg).join('; ')
  if (status === 413) return 'That file is too large.'
  if (status === 429) return 'Too many requests. Wait a moment and try again.'
  return `Request failed (${status}).`
}

export async function adminRequest(path, { method = 'GET', json, form } = {}) {
  const headers = {}
  let body
  if (json !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(json)
  } else if (form) {
    body = form // the browser sets the multipart boundary
  }
  if (method !== 'GET' && csrfToken) headers['X-CSRF-Token'] = csrfToken

  let response
  try {
    response = await fetch(`${BASE}${path}`, { method, headers, body, credentials: 'same-origin' })
  } catch {
    throw new AdminError('Network error. Check your connection and try again.', 0)
  }
  const data = await response.json().catch(() => null)
  if (!response.ok) throw new AdminError(errorMessage(data, response.status), response.status)
  return data
}

// Session
export async function getMe() {
  try {
    const me = await adminRequest('/auth/me')
    csrfToken = me.csrf_token
    return me
  } catch (err) {
    if (err.status === 401) {
      csrfToken = null
      return null
    }
    throw err
  }
}

export async function logout() {
  try {
    await adminRequest('/auth/logout', { method: 'POST' })
  } finally {
    csrfToken = null
  }
}

// Knowledge manager
export const listItems = () => adminRequest('/admin/items')
export const listProposals = (status = 'pending') => adminRequest(`/admin/proposals?status=${status}`)
export const createProposals = ({ text, mode, title }) =>
  adminRequest('/admin/proposals', { method: 'POST', json: { text, mode, title } })

export function uploadFile(file) {
  const form = new FormData()
  form.append('file', file)
  return adminRequest('/admin/upload', { method: 'POST', form })
}

export const approveProposal = (id, data) =>
  adminRequest(`/admin/proposals/${id}/approve`, { method: 'POST', json: { data } })
export const rejectProposal = (id) => adminRequest(`/admin/proposals/${id}/reject`, { method: 'POST', json: {} })
export const updateItem = (kind, id, data) =>
  adminRequest(`/admin/items/${kind}/${id}`, { method: 'PUT', json: { data } })
export const deleteItem = (kind, id) => adminRequest(`/admin/items/${kind}/${id}`, { method: 'DELETE' })