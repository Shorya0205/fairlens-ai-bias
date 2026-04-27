const envUrl = import.meta.env.VITE_API_URL || 'http://localhost:8080/api'
const BASE_URL = envUrl.endsWith('/api') ? envUrl : `${envUrl}/api`

async function request(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, options)
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: `HTTP ${res.status}` }))
    throw new Error(err.detail || `Request failed: ${res.status}`)
  }
  return res.json()
}

async function requestBlob(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, options)
  if (!res.ok) throw new Error(`PDF request failed: ${res.status}`)
  return res.blob()
}

export const api = {
  auditDataset: (formData) =>
    request('/audit/dataset', { method: 'POST', body: formData }),

  auditModel: (formData) =>
    request('/audit/model', { method: 'POST', body: formData }),

  explain: (payload) =>
    request('/explain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  getReport: (id) =>
    request(`/report/${id}`),

  downloadPDF: (report, explanation) =>
    requestBlob('/pdf', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ report, explanation }),
    }),
}
