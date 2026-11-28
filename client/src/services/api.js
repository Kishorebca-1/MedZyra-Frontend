const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')
const TOKEN_STORAGE_KEY = 'medzyra_access_token'

export function getAccessToken() {
  try {
    const sessionToken = window.sessionStorage.getItem(TOKEN_STORAGE_KEY)
    if (sessionToken) return sessionToken

    // Migrate an existing single shared browser token into this tab's session.
    const legacyToken = window.localStorage.getItem(TOKEN_STORAGE_KEY)
    if (legacyToken) {
      window.sessionStorage.setItem(TOKEN_STORAGE_KEY, legacyToken)
      window.localStorage.removeItem(TOKEN_STORAGE_KEY)
      return legacyToken
    }
    return ''
  } catch {
    return ''
  }
}

export function setAccessToken(token) {
  if (token) window.sessionStorage.setItem(TOKEN_STORAGE_KEY, token)
  else window.sessionStorage.removeItem(TOKEN_STORAGE_KEY)
  // Remove tokens written by previous versions, which were shared by all tabs.
  window.localStorage.removeItem(TOKEN_STORAGE_KEY)
}

export async function apiRequest(path, options = {}) {
  const token = getAccessToken()
  const headers = new Headers(options.headers || {})

  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  })

  const payload = await response.json().catch(() => ({}))
  if (!response.ok || payload.success === false) {
    throw new Error(payload.message || payload.error || `Request failed (${response.status})`)
  }
  return payload
}

export async function fetchPatientTimeline() {
  return apiRequest('/api/patient/timeline')
}

export async function fetchRecentDocuments() {
  return apiRequest('/api/documents/recent')
}

export async function removeSavedDocument(documentId) {
  return apiRequest(`/api/documents/${encodeURIComponent(documentId)}`, { method: 'DELETE' })
}

export async function resolveDoctorCode(code) {
  return apiRequest(`/api/patient/doctors/${encodeURIComponent(code)}`)
}

export async function shareVisitWithDoctor(doctorId, interviewId) {
  return apiRequest('/api/patient/shares', {
    method: 'POST',
    body: JSON.stringify({ doctorId, interviewId }),
  })
}

export async function fetchDoctorShares() {
  return apiRequest('/api/doctor/shares')
}

export async function startDoctorConsultation(shareId) {
  return apiRequest(`/api/doctor/shares/${encodeURIComponent(shareId)}/start`, { method: 'POST' })
}

export async function endDoctorConsultation(shareId) {
  return apiRequest(`/api/doctor/shares/${encodeURIComponent(shareId)}/end`, { method: 'POST' })
}

export async function fetchPatientQueueStatus() {
  return apiRequest('/api/patient/queue-status')
}

export async function startBackendInterview(language = 'en') {
  return apiRequest('/api/health-interview/start', {
    method: 'POST',
    body: JSON.stringify({ language }),
  })
}

export async function submitBackendInterviewAnswer(payload) {
  return apiRequest('/api/health-interview/answer', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function uploadAndAnalyzeDocument(file, language = 'en') {
  const uploadForm = new FormData()
  uploadForm.append('document', file)
  const uploaded = await apiRequest('/api/documents/upload', {
    method: 'POST',
    body: uploadForm,
  })

  const docId = uploaded.document?.id
  if (!docId) throw new Error('The document upload did not return a record ID.')
  const processed = await apiRequest(`/api/documents/${docId}/process`, {
    method: 'POST',
    body: JSON.stringify({ language }),
  })
  return {
    document: uploaded.document,
    extractedText: processed.result?.extractedText || '',
    ocrQuality: processed.result?.ocrQuality || null,
    summary: processed.result?.summary || '',
    structuredAnalysis: processed.result?.structuredAnalysis || processed.result?.analysis?.structured || null,
    analysis: processed.result?.analysis || null,
  }
}
