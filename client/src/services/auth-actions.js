import { apiRequest, setAccessToken } from '@/services/api'

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const SESSION_STORAGE_KEY = 'medzyra_current_patient'

function value(formData, field) {
  const entry = formData.get(field)
  return typeof entry === 'string' ? entry.trim() : ''
}

function normalizeUser(data, fallbackRole = 'patient') {
  const userObj = data?.user || data || {}
  const rawRole = userObj.role || data?.role || fallbackRole
  return {
    id: userObj.userId || userObj.id,
    authUserId: userObj.authUserId || null,
    email: userObj.email || '',
    phone: userObj.phone || '',
    fullName: userObj.fullName || userObj.name || userObj.full_name || (rawRole === 'doctor' ? 'Doctor' : 'Patient'),
    dateOfBirth: userObj.dateOfBirth || userObj.date_of_birth || null,
    role: rawRole === 'doctor' ? 'doctor' : 'patient',
    doctorProfile: userObj.doctorProfile || data?.doctorProfile || null,
    healthProfile: data?.healthProfile || null,
  }
}

export function getCurrentPatient() {
  try {
    let raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY)
    if (!raw) {
      raw = window.localStorage.getItem(SESSION_STORAGE_KEY)
      if (raw) {
        window.sessionStorage.setItem(SESSION_STORAGE_KEY, raw)
        window.localStorage.removeItem(SESSION_STORAGE_KEY)
      }
    }
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || !parsed.id) return null
    return parsed
  } catch {
    return null
  }
}

export async function loginPatient(formData, expectedRole = 'patient') {
  const email = value(formData, 'email').toLowerCase()
  const password = value(formData, 'password')

  if (!emailPattern.test(email) || !password) {
    return { ok: false, error: 'Enter a valid email and password.' }
  }

  try {
    const payload = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, role: expectedRole }),
    })
    const user = normalizeUser(payload.data, expectedRole)
    setAccessToken(payload.data?.accessToken || payload.data?.token || '')
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(user))
    return { ok: true, user }
  } catch (error) {
    return { ok: false, error: error.message || 'Invalid email or password.' }
  }
}

export async function requestPasswordReset(email) {
  const cleanEmail = String(email || '').trim().toLowerCase()
  if (!emailPattern.test(cleanEmail)) {
    return { ok: false, error: 'Enter a valid email address.' }
  }

  try {
    const payload = await apiRequest('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email: cleanEmail }),
    })
    return { ok: true, message: payload.message || 'Password reset instructions sent.' }
  } catch (error) {
    return { ok: false, error: error.message || 'Unable to send reset email.' }
  }
}

export async function resetPatientPassword(token, password) {
  if (!token) return { ok: false, error: 'This password reset link is missing or invalid.' }
  if (typeof password !== 'string' || password.length < 8) {
    return { ok: false, error: 'Use at least 8 characters for your password.' }
  }

  try {
    const payload = await apiRequest('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, password }),
    })
    return { ok: true, message: payload.message || 'Password reset. You can now sign in.' }
  } catch (error) {
    return { ok: false, error: error.message || 'Unable to reset your password.' }
  }
}

export async function sendPatientOtp(identifier, role = 'patient') {
  const clean = String(identifier || '').trim()
  if (!clean) {
    return { ok: false, error: 'Enter your email address or phone number with country code.' }
  }

  try {
    const payload = await apiRequest('/api/auth/send-otp', {
      method: 'POST',
      body: JSON.stringify({ identifier: clean, role }),
    })
    return { ok: true, message: payload.message || 'OTP sent!' }
  } catch (error) {
    return { ok: false, error: error.message || 'Unable to send OTP.' }
  }
}

export async function verifyPatientOtp(identifier, otp, role = 'patient') {
  const cleanIdentifier = String(identifier || '').trim()
  const cleanOtp = String(otp || '').trim()
  if (!cleanIdentifier || !cleanOtp) {
    return { ok: false, error: 'Enter both your email/phone and the 6-digit OTP.' }
  }

  try {
    const payload = await apiRequest('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ identifier: cleanIdentifier, otp: cleanOtp, role }),
    })
    const user = normalizeUser(payload.data, role)
    setAccessToken(payload.data?.accessToken || payload.data?.token || '')
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(user))
    return { ok: true, user }
  } catch (error) {
    return { ok: false, error: error.message || 'Invalid or expired OTP.' }
  }
}

export async function createPatientAccount(formData, role = 'patient') {
  const fullName = value(formData, 'fullName')
  const email = value(formData, 'email').toLowerCase()
  const password = value(formData, 'password')
  const confirmPassword = value(formData, 'confirmPassword')
  const specialty = value(formData, 'specialty')
  const licenseNumber = value(formData, 'licenseNumber')
  const clinicName = value(formData, 'clinicName')
  const roomNumber = value(formData, 'roomNumber')

  if (fullName.length < 2) return { ok: false, error: 'Enter your full name.' }
  if (!emailPattern.test(email)) return { ok: false, error: 'Enter a valid email address.' }
  if (password.length < 8) return { ok: false, error: 'Use at least 8 characters for your password.' }
  if (password !== confirmPassword) return { ok: false, error: 'Passwords do not match.' }

  if (role === 'doctor') {
    if (!specialty) return { ok: false, error: 'Select or enter your medical specialty.' }
    if (!licenseNumber) return { ok: false, error: 'Enter your medical license or registration number.' }
    if (!clinicName) return { ok: false, error: 'Enter your clinic or hospital name.' }
  }

  try {
    const payload = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        fullName,
        email,
        password,
        role,
        ...(role === 'doctor'
          ? {
              specialty,
              licenseNumber,
              clinicName,
              roomNumber: roomNumber || 'Room 4',
            }
          : {}),
        termsAccepted: true,
      }),
    })
    const user = normalizeUser(payload.data, role)
    setAccessToken(payload.data?.accessToken || payload.data?.token || '')
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(user))
    return { ok: true, user }
  } catch (error) {
    return { ok: false, error: error.message || 'Could not create your account.' }
  }
}

export async function getGoogleClientId() {
  const envClientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim()
  if (envClientId) return envClientId

  try {
    const payload = await apiRequest('/api/auth/google/config')
    return payload.googleClientId || ''
  } catch {
    return ''
  }
}

export async function loginWithGoogle(credential, role = 'patient', { mode = 'login', fullName = '', doctorProfile = null } = {}) {
  if (!credential) {
    return { ok: false, error: 'Google sign-in did not return a credential.' }
  }

  try {
    const payload = await apiRequest('/api/auth/google', {
      method: 'POST',
      body: JSON.stringify({ credential, role, mode, fullName, doctorProfile }),
    })
    const user = normalizeUser(payload.data, role)
    setAccessToken(payload.data?.accessToken || payload.data?.token || '')
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(user))
    return { ok: true, user }
  } catch (error) {
    return { ok: false, error: error.message || 'Google sign-in failed.' }
  }
}

export async function logoutPatient() {
  setAccessToken('')
  window.sessionStorage.removeItem(SESSION_STORAGE_KEY)
  window.localStorage.removeItem(SESSION_STORAGE_KEY)
  return { ok: true }
}
