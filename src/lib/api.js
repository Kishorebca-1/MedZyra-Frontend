const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')
const TOKEN_STORAGE_KEY = 'medzyra_access_token'

export function getAccessToken() {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY) || ''
  } catch {
    return ''
  }
}

export function setAccessToken(token) {
  if (token) {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token)
  } else {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY)
  }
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

export async function uploadAndAnalyzeDocument(file) {
  const uploadForm = new FormData()
  uploadForm.append('document', file)
  const uploaded = await apiRequest('/api/documents/upload', {
    method: 'POST',
    body: uploadForm,
  })

  const docId = uploaded.document?.id
  if (docId) {
    try {
      const processed = await apiRequest(`/api/documents/${docId}/process`, {
        method: 'POST',
      })
      return {
        document: uploaded.document,
        extractedText: processed.result?.extracted_text || processed.result?.summary || '',
        summary: processed.result?.summary || '',
      }
    } catch {
      // Fallback to direct OCR endpoint if full document processing fails
    }
  }

  const ocrForm = new FormData()
  ocrForm.append('document', file)
  const ocrResult = await apiRequest('/api/documents/ocr', {
    method: 'POST',
    body: ocrForm,
  })

  return {
    document: uploaded.document || { file_name: file.name },
    extractedText: ocrResult.extractedText || ocrResult.data?.extractedText || '',
    summary: '',
  }
}
