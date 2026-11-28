import { useCallback, useEffect, useRef, useState } from 'react'
import DoctorWorkspace from '@/components/DoctorWorkspace'
import {
  createPatientAccount,
  getGoogleClientId,
  loginPatient,
  loginWithGoogle,
  logoutPatient,
  requestPasswordReset,
  sendPatientOtp,
  verifyPatientOtp,
} from '@/services/auth-actions'
import {
  fetchPatientTimeline,
  fetchPatientQueueStatus,
  fetchRecentDocuments,
  removeSavedDocument,
  startBackendInterview,
  submitBackendInterviewAnswer,
  uploadAndAnalyzeDocument,
  resolveDoctorCode,
  shareVisitWithDoctor,
} from '@/services/api'

const paths = {
  heart: <><path d="M20.8 5.7a5.5 5.5 0 0 0-7.8 0L12 6.8l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 22l8.8-8.5a5.5 5.5 0 0 0 0-7.8Z"/><path d="M7 12h3l1.2-3 2 6 1.3-3H18"/></>,
  shield: <><path d="M12 3 4 6v5c0 5 3.2 8.6 8 10 4.8-1.4 8-5 8-10V6Z"/><path d="m9 12 2 2 4-4"/></>,
  arrow: <><path d="M5 12h14"/><path d="m14 7 5 5-5 5"/></>,
  doctor: <><path d="M8 3v4a4 4 0 0 0 8 0V3"/><path d="M6 3h4m4 0h4"/><path d="M12 11v2a7 7 0 0 0 7 7"/><circle cx="19" cy="17" r="2"/></>,
  patient: <><circle cx="12" cy="8" r="4"/><path d="M4 21c.7-5 3.3-8 8-8s7.3 3 8 8"/></>,
  scan: <><path d="M8 3H3v5m13-5h5v5M8 21H3v-5m13 5h5v-5"/><path d="M8 8h8v8H8z"/></>,
  sparkles: <><path d="m12 3 1.2 3.8L17 8l-3.8 1.2L12 13l-1.2-3.8L7 8l3.8-1.2Z"/><path d="m19 15 .7 2.3L22 18l-2.3.7L19 21l-.7-2.3L16 18l2.3-.7Z"/></>,
  upload: <><path d="M12 16V4m-5 5 5-5 5 5"/><path d="M4 15v5h16v-5"/></>,
  file: <><path d="M6 2h8l4 4v16H6Z"/><path d="M14 2v5h5M9 12h6m-6 4h6"/></>,
  trash: <><path d="M3 6h18"/><path d="M8 6V4h8v2m3 0-1 14H6L5 6"/><path d="M10 11v5m4-5v5"/></>,
  check: <path d="m5 12 4 4L19 6"/>,
  lock: <><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  qr: <><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zm4 4h3v3h-3zm0-4h3"/></>,
  back: <path d="m15 18-6-6 6-6"/>,
  eye: <><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/></>,
  star: <path d="M12 2l3.1 6.3L22 9.3l-5 4.9L18.2 21 12 17.6 5.8 21l1.2-6.8-5-4.9 6.9-1Z"/>,
  info: <><circle cx="12" cy="12" r="10"/><path d="M12 16v-4m0-4h.01"/></>,
  activity: <><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></>,
}

function Icon({ name, size = 20 }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}

function calculateAge(dateOfBirth) {
  if (!dateOfBirth) return null
  const birthDate = new Date(`${String(dateOfBirth).slice(0, 10)}T00:00:00`)
  if (Number.isNaN(birthDate.getTime())) return null

  const today = new Date()
  let age = today.getFullYear() - birthDate.getFullYear()
  const birthdayHasPassed = today.getMonth() > birthDate.getMonth() ||
    (today.getMonth() === birthDate.getMonth() && today.getDate() >= birthDate.getDate())
  if (!birthdayHasPassed) age -= 1
  if (age < 0 || age > 125) return null
  if (age === 0) return 'Under 1 year'
  return `${age} ${age === 1 ? 'year' : 'years'}`
}

const steps = [
  { key: 'scan', label: 'Connect' },
  { key: 'interview', label: 'Interview' },
  { key: 'documents', label: 'Records' },
  { key: 'ocr', label: 'Analysis' },
  { key: 'recommendation', label: 'Guidance' },
  { key: 'summary', label: 'Share' },
]

function Brand({ dark = false }) {
  return (
    <PopOut tip="Return to the MedZyra home screen" tipTitle="MedZyra" placement="bottom">
      <button type="button" className="flex items-center gap-2.5 rounded-xl px-1.5 py-1 btn-lifted-secondary transition" onClick={() => window.location.reload()}>
        <span className={`grid h-9 w-9 place-items-center rounded-xl shadow-sm ${dark ? 'bg-white/15 text-white border border-white/20' : 'bg-[#0D7A63] text-white shadow-[0_2px_8px_rgba(13,122,99,.3)]'}`}>
          <Icon name="heart" size={19}/>
        </span>
        <span className={`text-[18px] font-bold tracking-[-0.045em] ${dark ? 'text-white' : 'text-[#1A3B34]'}`}>
          med<span className={dark ? 'text-[#8EDEC8]' : 'text-[#0D7A63]'}>zyra</span>
        </span>
      </button>
    </PopOut>
  )
}

function FlowHeader({ current, onBack }) {
  const index = Math.max(0, steps.findIndex(step => step.key === current))
  return (
    <header className="sticky top-0 z-30 border-b border-[#E2EDEA] bg-white/90 backdrop-blur-md px-5 py-3.5">
      <div className="mx-auto flex max-w-5xl items-center gap-5">
        <PopOut tip="Go back to the previous step" tipTitle="Back" placement="right">
          <button type="button" onClick={onBack} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#DDE8E5] bg-white text-[#5A7870] hover:bg-[#F4F9F7] transition btn-lifted-secondary" aria-label="Go back"><Icon name="back" size={18}/></button>
        </PopOut>
        <div className="hidden min-w-0 flex-1 items-center sm:flex">
          {steps.map((step, stepIndex) => (
            <div className="flex flex-1 items-center" key={step.key}>
              <div className="flex flex-col items-center gap-1">
                <span className={`grid h-6 w-6 place-items-center rounded-full text-[9px] font-bold transition-all ${stepIndex < index ? 'bg-[#0D7A63] text-white' : stepIndex === index ? 'bg-[#0D7A63] text-white ring-4 ring-[#D3EEE7]' : 'bg-[#EBF2F0] text-[#9CAAA6]'}`}>
                  {stepIndex < index ? <Icon name="check" size={11}/> : stepIndex + 1}
                </span>
                <span className={`text-[9px] font-semibold ${stepIndex <= index ? 'text-[#0D7A63]' : 'text-[#A0B4AE]'}`}>{step.label}</span>
              </div>
              {stepIndex < steps.length - 1 && (
                <span className={`mx-2 mb-5 h-px flex-1 transition-all ${stepIndex < index ? 'bg-[#0D7A63]' : 'bg-[#DDE8E4]'}`}/>
              )}
            </div>
          ))}
        </div>
        <div className="ml-auto sm:ml-0"><Brand/></div>
      </div>
    </header>
  )
}

/* ── PopOut Tooltip Component ── */
function PopOut({ children, tip, tipTitle, placement = 'top', className = '' }) {
  const [visible, setVisible] = useState(false)
  const [focused, setFocused] = useState(false)
  const timeoutRef = useRef(null)
  const show = visible || focused

  const open  = useCallback(() => { clearTimeout(timeoutRef.current); setVisible(true)  }, [])
  const close = useCallback(() => { timeoutRef.current = setTimeout(() => setVisible(false), 80) }, [])

  useEffect(() => () => clearTimeout(timeoutRef.current), [])

  if (!tip) return <>{children}</>

  const isTop    = placement === 'top'
  const isBottom = placement === 'bottom'
  const isLeft   = placement === 'left'
  const isRight  = placement === 'right'

  const positionClass = isTop
    ? 'bottom-full left-1/2 -translate-x-1/2 mb-2.5'
    : isBottom
      ? 'top-full left-1/2 -translate-x-1/2 mt-2.5'
      : isLeft
        ? 'right-full top-1/2 -translate-y-1/2 mr-2.5'
        : 'left-full top-1/2 -translate-y-1/2 ml-2.5'

  const arrowClass = isTop
    ? 'top-full left-1/2 -translate-x-1/2 border-l-transparent border-r-transparent border-b-transparent border-t-[#1A3B34]'
    : isBottom
      ? 'bottom-full left-1/2 -translate-x-1/2 border-l-transparent border-r-transparent border-t-transparent border-b-[#1A3B34]'
      : isLeft
        ? 'left-full top-1/2 -translate-y-1/2 border-t-transparent border-b-transparent border-r-transparent border-l-[#1A3B34]'
        : 'right-full top-1/2 -translate-y-1/2 border-t-transparent border-b-transparent border-l-transparent border-r-[#1A3B34]'

  const animClass = (isTop || isLeft || isRight) ? 'pop-tooltip' : 'pop-tooltip-up'

  return (
    <span
      className={`relative inline-flex ${className}`}
      onMouseEnter={open}
      onMouseLeave={close}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      {children}
      {show && (
        <span
          role="tooltip"
          className={`pointer-events-none absolute z-50 w-max max-w-[220px] ${positionClass} ${animClass}`}
        >
          <span className="relative block rounded-xl bg-[#1A3B34] px-3.5 py-2.5 shadow-[0_8px_24px_rgba(26,59,52,.28)]">
            {tipTitle && (
              <span className="mb-1 block text-[9px] font-bold uppercase tracking-wider text-[#72C9AE]">
                {tipTitle}
              </span>
            )}
            <span className="block text-[11px] leading-4 font-medium text-white/90">{tip}</span>
            <span className={`absolute h-0 w-0 border-4 ${arrowClass}`} />
          </span>
        </span>
      )}
    </span>
  )
}

/* ── Ripple hook ── */
function useRipple() {
  const [ripples, setRipples] = useState([])
  const addRipple = useCallback((e) => {
    const btn = e.currentTarget
    const rect = btn.getBoundingClientRect()
    const x = e.clientX - rect.left - 40
    const y = e.clientY - rect.top  - 40
    const id = Date.now()
    setRipples(r => [...r, { id, x, y }])
    setTimeout(() => setRipples(r => r.filter(rp => rp.id !== id)), 530)
  }, [])
  return [ripples, addRipple]
}

/* ── Upgraded ActionButton with pop-out animation + ripple ── */
function ActionButton({ children, onClick, disabled = false, secondary = false, danger = false, className = '', tip, tipTitle, tipPlacement = 'top' }) {
  const [ripples, addRipple] = useRipple()

  const base = 'inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40 btn-lifted'
  const variant = danger
    ? 'bg-[#E8534A] text-white shadow-sm btn-lifted-danger'
    : secondary
      ? 'border border-[#D0E5DF] bg-white text-[#2D6B5E] hover:bg-[#F2F9F7] hover:border-[#B5D5CD] btn-lifted-secondary shadow-xs'
      : 'bg-[#0D7A63] text-white shadow-[0_4px_16px_rgba(13,122,99,.22)] hover:bg-[#0A6250] hover:shadow-[0_8px_24px_rgba(13,122,99,.32)]'

  const btn = (
    <button
      type="button"
      disabled={disabled}
      onClick={(e) => { if (!disabled) { addRipple(e); onClick?.(e) } }}
      className={`${base} ${variant} ${className}`}
      aria-label={typeof children === 'string' ? children : undefined}
    >
      {ripples.map(rp => (
        <span
          key={rp.id}
          className="btn-ripple"
          style={{ left: rp.x, top: rp.y }}
        />
      ))}
      {children}
    </button>
  )

  if (!tip) return btn

  return (
    <PopOut tip={tip} tipTitle={tipTitle} placement={tipPlacement}>
      {btn}
    </PopOut>
  )
}

function FieldLabel({ children }) {
  return <span className="mb-1.5 block text-[11px] font-semibold tracking-wide text-[#4A6E65] uppercase">{children}</span>
}

function TextInput({ className = '', ...props }) {
  return (
    <input
      className={`h-12 w-full rounded-xl border border-[#D5E4E0] bg-white px-4 text-sm text-[#1A3B34] placeholder-[#A0B4AE] outline-none transition focus:border-[#0D7A63] focus:ring-3 focus:ring-[#D3EEE7] ${className}`}
      {...props}
    />
  )
}

function Notice({ type = 'info', children }) {
  const styles = {
    info:    'border-[#BDD8F0] bg-[#EBF3FA] text-[#2B5F88]',
    success: 'border-[#B8DED2] bg-[#E8F5F1] text-[#16614A]',
    warn:    'border-[#E5C97E] bg-[#FEF4E5] text-[#7A5218]',
    error:   'border-[#EFC5C0] bg-[#FEF0EE] text-[#872624]',
  }
  return (
    <div role="alert" className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs leading-5 font-medium ${styles[type]}`}>
      <span className="mt-0.5 shrink-0"><Icon name={type === 'error' ? 'info' : type === 'warn' ? 'info' : type === 'success' ? 'check' : 'info'} size={15}/></span>
      <span>{children}</span>
    </div>
  )
}

export default function MedZyraWorkflow({ initialUser, initialScreen = 'landing', onNavigate }) {
  const [isPending, setIsPending] = useState(false)
  const [screen, setScreen] = useState(initialScreen)
  const [authUser, setAuthUser] = useState(initialUser)
  const [authRole, setAuthRole] = useState('patient')
  const [authMode, setAuthMode] = useState('login')
  const [loginMethod, setLoginMethod] = useState('password')
  const [authError, setAuthError] = useState('')
  const [authNotice, setAuthNotice] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [authIdentifier, setAuthIdentifier] = useState('')
  const [googleClientId, setGoogleClientId] = useState('')
  const [googleReady, setGoogleReady] = useState(false)
  const googleButtonRef = useRef(null)
  const authFormRef = useRef(null)
  const [timelineSummary, setTimelineSummary] = useState(null)
  const [timelineEvents, setTimelineEvents] = useState([])
  const [interviewSession, setInterviewSession] = useState(null)
  const [interviewAssessment, setInterviewAssessment] = useState(null)
  const [interviewError, setInterviewError] = useState('')
  const [interviewBusy, setInterviewBusy] = useState(false)
  const [connectedDoctor, setConnectedDoctor] = useState(null)
  const [doctorCode, setDoctorCode] = useState('')
  const [doctorConnectError, setDoctorConnectError] = useState('')
  const [doctorConnectBusy, setDoctorConnectBusy] = useState(false)
  const [shareNotice, setShareNotice] = useState('')
  const [shareError, setShareError] = useState('')
  const [queueNumber, setQueueNumber] = useState(null)
  const [patientQueue, setPatientQueue] = useState(null)
  const [queueStatusError, setQueueStatusError] = useState('')
  const [queueStatusLoading, setQueueStatusLoading] = useState(false)
  const [cameraError, setCameraError] = useState('')
  const [scannerActive, setScannerActive] = useState(false)
  const [qrImageBusy, setQrImageBusy] = useState(false)
  const [answer, setAnswer] = useState('')
  const [answers, setAnswers] = useState([])
  const [files, setFiles] = useState([])
  const [uploadedFileObjects, setUploadedFileObjects] = useState([])
  const [savedDocuments, setSavedDocuments] = useState([])
  const [documentError, setDocumentError] = useState('')
  const [documentToDelete, setDocumentToDelete] = useState(null)
  const [documentDeleteBusy, setDocumentDeleteBusy] = useState(false)
  const [ocrResults, setOcrResults] = useState({})
  const [ocrLoading, setOcrLoading] = useState(false)
  const [documentLanguage, setDocumentLanguage] = useState('en')
  const [consent, setConsent] = useState(false)
  const [expandedSummaryDoc, setExpandedSummaryDoc] = useState(null)
  const [showAiRawDetails, setShowAiRawDetails] = useState(false)
  const fileInput = useRef(null)
  const qrImageInput = useRef(null)
  const scannerVideoRef = useRef(null)
  const scannerControlsRef = useRef(null)
  const qrReaderRef = useRef(null)

  useEffect(() => {
    if (screen !== 'auth' || googleClientId) return
    let cancelled = false
    getGoogleClientId().then((clientId) => {
      if (!cancelled && clientId) setGoogleClientId(clientId)
    })
    return () => {
      cancelled = true
    }
  }, [screen, googleClientId])

  useEffect(() => {
    if (screen !== 'auth' || !googleClientId) return
    let cancelled = false
    let pollTimer = null

    const initGoogleButton = () => {
      if (cancelled || !window.google?.accounts?.id || !googleButtonRef.current) return false
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response) => {
          setAuthError('')
          setAuthNotice('')
          setIsPending(true)
          try {
            const authFormData = new FormData(authFormRef.current || undefined)
            const doctorProfile = authRole === 'doctor' && authMode === 'create'
              ? {
                  specialty: String(authFormData.get('specialty') || '').trim(),
                  licenseNumber: String(authFormData.get('licenseNumber') || '').trim(),
                  clinicName: String(authFormData.get('clinicName') || '').trim(),
                  roomNumber: String(authFormData.get('roomNumber') || '').trim(),
                }
              : null
            if (authMode === 'create' && authRole === 'doctor' && (!doctorProfile.specialty || !doctorProfile.licenseNumber || !doctorProfile.clinicName)) {
              setAuthError('Enter your specialty, license number, and clinic name before signing up with Google.')
              return
            }
            const result = await loginWithGoogle(response?.credential, authRole, {
              mode: authMode,
              fullName: String(authFormData.get('fullName') || '').trim(),
              doctorProfile,
            })
            if (!result.ok) {
              setAuthError(result.error)
              return
            }
            setAuthUser(result.user)
            const nextScreen = result.user.role === 'doctor' ? 'doctor' : 'dashboard'
            const nextPath = result.user.role === 'doctor' ? '/doctor' : '/dashboard'
            setScreen(nextScreen)
            if (onNavigate) onNavigate(nextPath, result.user)
          } finally {
            setIsPending(false)
          }
        },
      })
      googleButtonRef.current.innerHTML = ''
      window.google.accounts.id.renderButton(googleButtonRef.current, {
        theme: 'outline',
        size: 'large',
        shape: 'rectangular',
        width: googleButtonRef.current.offsetWidth || 380,
        text: authMode === 'create' ? 'signup_with' : 'signin_with',
      })
      setGoogleReady(true)
      return true
    }

    if (!initGoogleButton()) {
      if (!document.querySelector('script[src="https://accounts.google.com/gsi/client"]')) {
        const script = document.createElement('script')
        script.src = 'https://accounts.google.com/gsi/client'
        script.async = true
        script.defer = true
        script.onerror = () => {
          if (!cancelled) {
            setAuthError('Unable to load Google Sign-In script. Check your internet connection or ad blocker.')
          }
        }
        document.head.appendChild(script)
      }

      let attempts = 0
      pollTimer = window.setInterval(() => {
        attempts += 1
        if (initGoogleButton() || attempts >= 80) {
          window.clearInterval(pollTimer)
        }
      }, 100)
    }

    return () => {
      cancelled = true
      if (pollTimer) window.clearInterval(pollTimer)
    }
  }, [screen, authMode, authRole, googleClientId, onNavigate])

  useEffect(() => {
    if (screen === 'dashboard' && authUser) {
      fetchPatientTimeline()
        .then((res) => {
          if (res?.summary) setTimelineSummary(res.summary)
          setTimelineEvents(res?.timeline || [])
        })
        .catch(() => {
          // Keep default dashboard metrics if backend timeline is unavailable
        })
    }
  }, [screen, authUser])

  useEffect(() => {
    if (!authUser || authUser.role !== 'patient' || !['dashboard', 'complete'].includes(screen)) return
    let active = true
    const loadQueueStatus = () => {
      setQueueStatusLoading(true)
      fetchPatientQueueStatus()
        .then((result) => {
          if (!active) return
          setQueueStatusError('')
          setPatientQueue(result.queue || null)
        })
        .catch((error) => {
          if (active) setQueueStatusError(error.message || 'Unable to load your queue status.')
        })
        .finally(() => active && setQueueStatusLoading(false))
    }
    loadQueueStatus()
    const timer = window.setInterval(loadQueueStatus, 10000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [screen, authUser])

  useEffect(() => {
    if (screen === 'documents' && authUser) {
      fetchRecentDocuments()
        .then((res) => setSavedDocuments(res.documents || []))
        .catch((error) => setDocumentError(error.message || 'Unable to load your uploaded documents.'))
    }
  }, [screen, authUser])

  useEffect(() => {
    if (screen === 'interview' && authUser && !interviewSession) {
      setInterviewError('')
      startBackendInterview('en')
        .then((res) => {
          if (res?.data) setInterviewSession(res.data)
          else setInterviewError('The health interview could not be started. Please try again.')
        })
        .catch((error) => setInterviewError(error.message || 'The health interview could not be started.'))
    }
  }, [screen, authUser, interviewSession])

  useEffect(() => {
    if (screen !== 'scan') {
      scannerControlsRef.current?.stop()
      scannerControlsRef.current = null
      setScannerActive(false)
    }
  }, [screen])

  const connectDoctorFromPayload = async (rawValue) => {
    let code = String(rawValue || '').trim()
    if (code.startsWith('medzyra:doctor:')) code = code.slice('medzyra:doctor:'.length)
    else if (/^https?:\/\//i.test(code)) {
      try {
        const url = new URL(code)
        code = url.searchParams.get('doctorId') || url.searchParams.get('doctor') || code
      } catch { /* keep the scanned value for the server lookup */ }
    }
    if (!code) {
      setDoctorConnectError('Enter or scan a doctor code.')
      return
    }
    setDoctorConnectBusy(true)
    setDoctorConnectError('')
    try {
      const result = await resolveDoctorCode(code)
      setConnectedDoctor(result.doctor)
      setDoctorCode(result.doctor.id)
      setCameraError('')
    } catch (error) {
      setDoctorConnectError(error.message || 'That doctor code could not be verified.')
    } finally {
      setDoctorConnectBusy(false)
    }
  }

  const startQrScanner = async () => {
    setCameraError('')
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera scanning requires a secure page (HTTPS) or localhost. Enter the doctor code below instead.')
      return
    }
    try {
      const { BrowserQRCodeReader } = await import('@zxing/browser')
      qrReaderRef.current ||= new BrowserQRCodeReader()
      let handled = false
      const controls = await qrReaderRef.current.decodeFromVideoDevice(
        undefined,
        scannerVideoRef.current,
        (result) => {
          if (!result || handled) return
          handled = true
          scannerControlsRef.current?.stop()
          setScannerActive(false)
          connectDoctorFromPayload(result.getText())
        }
      )
      scannerControlsRef.current = controls
      setScannerActive(true)
      if (handled) controls.stop()
    } catch (error) {
      setScannerActive(false)
      setCameraError(error?.name === 'NotAllowedError'
        ? 'Camera permission was denied. Allow camera access in your browser settings, or enter the doctor code below.'
        : error?.message || 'Could not start the camera. Enter the doctor code below instead.')
    }
  }

  const readDoctorQrImage = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setCameraError('')
    setQrImageBusy(true)
    const imageUrl = URL.createObjectURL(file)
    try {
      const { BrowserQRCodeReader } = await import('@zxing/browser')
      qrReaderRef.current ||= new BrowserQRCodeReader()
      const result = await qrReaderRef.current.decodeFromImageUrl(imageUrl)
      await connectDoctorFromPayload(result.getText())
    } catch {
      setCameraError('Could not read a doctor QR code from that image. Try a clear image or enter the doctor code below.')
    } finally {
      URL.revokeObjectURL(imageUrl)
      setQrImageBusy(false)
    }
  }

  const submitAnswer = async () => {
    if (!answer.trim() || !interviewSession?.interviewId || interviewBusy) return
    const trimmed = answer.trim()
    const currentQ = interviewSession.question
    setInterviewBusy(true)
    setInterviewError('')
    try {
      const res = await submitBackendInterviewAnswer({
        interviewId: interviewSession.interviewId,
        questionId: currentQ?.id,
        questionText: currentQ?.text,
        answer: trimmed,
        language: 'en',
      })
      setAnswers((previous) => [...previous, trimmed])
      setAnswer('')
      const result = res?.data
      if (result?.type === 'completed') {
        setInterviewAssessment(result.assessment || null)
        setInterviewSession((previous) => ({ ...previous, completed: true }))
        setScreen('documents')
      } else if (result?.type === 'question' && result.question) {
        setInterviewSession((previous) => ({ ...previous, question: result.question }))
      } else if (result?.type === 'redFlag') {
        setInterviewError(`${result.message || 'Your answer may need prompt clinical attention.'} ${result.instruction || ''}`.trim())
      } else if (result?.message) {
        setInterviewError(result.message)
      }
    } catch (error) {
      setInterviewError(error.message || 'Your answer could not be saved. Please try again.')
    } finally {
      setInterviewBusy(false)
    }
  }

  const processDocuments = async () => {
    const filesToProcess = uploadedFileObjects.filter((file) => !ocrResults[file.name]?.document?.id)
    if (filesToProcess.length === 0) {
      setScreen('ocr')
      return
    }
    setOcrLoading(true)
    setDocumentError('')
    const nextResults = { ...ocrResults }
    const failures = []
    try {
      await Promise.all(filesToProcess.map(async (file) => {
        try {
          nextResults[file.name] = await uploadAndAnalyzeDocument(file, documentLanguage)
        } catch (error) {
          nextResults[file.name] = { error: error.message || 'Upload or OCR failed.' }
          failures.push(`${file.name}: ${error.message || 'Upload or OCR failed.'}`)
        }
      }))
      setOcrResults(nextResults)
      const saved = await fetchRecentDocuments().catch(() => null)
      if (saved?.documents) setSavedDocuments(saved.documents)
      if (failures.length) setDocumentError(failures.join(' '))
      setScreen('ocr')
    } finally {
      setOcrLoading(false)
    }
  }

  const confirmRemoveSavedDocument = async () => {
    if (!documentToDelete || documentDeleteBusy) return
    setDocumentDeleteBusy(true)
    setDocumentError('')
    try {
      await removeSavedDocument(documentToDelete.id)
      setSavedDocuments((current) => current.filter((document) => document.id !== documentToDelete.id))
      setDocumentToDelete(null)
    } catch (error) {
      setDocumentError(error.message || 'Could not remove this saved document.')
    } finally {
      setDocumentDeleteBusy(false)
    }
  }

  const grantAccess = async () => {
    if (!connectedDoctor?.id || !interviewSession?.interviewId || !consent) return
    setShareError('')
    setShareNotice('')
    setIsPending(true)
    try {
      const result = await shareVisitWithDoctor(connectedDoctor.id, interviewSession.interviewId)
      const issuedQueueNumber = result.share?.queueNumber || null
      setQueueNumber(issuedQueueNumber)
      setPatientQueue(issuedQueueNumber ? {
        queueNumber: issuedQueueNumber,
        status: 'waiting',
        isYourTurn: false,
        doctorName: connectedDoctor.fullName,
      } : null)
      setQueueStatusError('')
      setShareNotice('Your approved visit summary and uploaded records are now available to this doctor for seven days.')
      setScreen('complete')
    } catch (error) {
      setShareError(error.message || 'Unable to share this visit with the doctor.')
    } finally {
      setIsPending(false)
    }
  }

  const submitAuth = async (event) => {
    event.preventDefault()
    setAuthError('')
    setAuthNotice('')
    const formData = new FormData(event.currentTarget)
    setIsPending(true)
    try {
      const completeLogin = (user) => {
        setAuthUser(user)
        const nextScreen = user.role === 'doctor' ? 'doctor' : 'dashboard'
        const nextPath = user.role === 'doctor' ? '/doctor' : '/dashboard'
        setScreen(nextScreen)
        if (onNavigate) onNavigate(nextPath, user)
      }

      if (authMode === 'login') {
        if (loginMethod === 'password') {
          const result = await loginPatient(formData, authRole)
          if (!result.ok) {
            setAuthError(result.error)
            return
          }
          completeLogin(result.user)
          return
        }

        if (loginMethod === 'forgot') {
          const email = String(formData.get('email') || '').trim()
          const res = await requestPasswordReset(email)
          if (!res.ok) {
            setAuthError(res.error)
            return
          }
          setAuthNotice(res.message)
          return
        }

        if (!otpSent) {
          const identifier = String(formData.get('identifier') || '').trim()
          const res = await sendPatientOtp(identifier, authRole)
          if (!res.ok) {
            setAuthError(res.error)
            return
          }
          setAuthIdentifier(identifier)
          setOtpSent(true)
          setAuthNotice(res.message)
          return
        }

        const otp = String(formData.get('otp') || '').trim()
        const result = await verifyPatientOtp(authIdentifier, otp, authRole)
        if (!result.ok) {
          setAuthError(result.error)
          return
        }
        completeLogin(result.user)
        return
      }

      const result = await createPatientAccount(formData, authRole)
      if (!result.ok) {
        setAuthError(result.error)
        return
      }
      completeLogin(result.user)
    } finally {
      setIsPending(false)
    }
  }

  const signOut = async () => {
    setIsPending(true)
    try {
      await logoutPatient()
      setAuthUser(null)
      setOtpSent(false)
      setAuthIdentifier('')
      setAuthNotice('')
      setTimelineSummary(null)
      setInterviewSession(null)
      setScreen('landing')
      if (onNavigate) onNavigate('/', null)
    } finally {
      setIsPending(false)
    }
  }

  if (screen === 'doctor' && authUser?.role === 'doctor') {
    return <DoctorWorkspace user={authUser} onSignOut={signOut} />
  }

  if (screen === 'landing') {
    return (
      <main className="min-h-screen overflow-hidden bg-[#F8FAFA] text-[#1A3B34]">
        {/* Nav */}
        <nav className="mx-auto flex max-w-7xl items-center px-6 py-5 lg:px-10">
          <Brand/>
          <div className="ml-auto hidden items-center gap-8 text-xs font-semibold text-[#5A7870] md:flex">
            <a href="#how-it-works" className="hover:text-[#0D7A63] transition">How it works</a>
            <span className="inline-flex items-center gap-1.5"><Icon name="shield" size={15}/> Private by design</span>
          </div>
          <button type="button" onClick={() => setScreen('role')} className="ml-6 rounded-xl bg-[#0D7A63] px-5 py-2.5 text-xs font-semibold text-white shadow-[0_4px_14px_rgba(13,122,99,.25)] hover:bg-[#0A6250] transition btn-lifted">
            Get started
          </button>
        </nav>

        {/* Hero */}
        <section className="relative mx-auto grid max-w-7xl items-center gap-14 px-6 pb-24 pt-10 lg:grid-cols-[1.1fr_.9fr] lg:px-10 lg:pt-16">
          {/* Decorative soft ambient glow */}
          <div className="pointer-events-none absolute -top-32 right-0 h-[600px] w-[600px] rounded-full bg-gradient-to-br from-[#E0F5EE] to-[#EBF3FA] opacity-55 blur-3xl" aria-hidden="true"/>

          <div className="relative z-10 fade-up">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#C9DED8] bg-white px-3.5 py-2 text-[10px] font-semibold uppercase tracking-widest text-[#2D6B5E] shadow-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-[#2FBF8F] pulse-dot"/>
              One connected care journey
            </div>
            <h1 className="max-w-2xl text-[40px] font-bold leading-[1.06] tracking-[-0.055em] text-[#142F28] sm:text-[52px] lg:text-[58px] xl:text-[64px]">
              Less paperwork.<br/>
              <span className="font-serif font-normal italic text-[#0D7A63]">More meaningful care.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-[#5A7870]">
              Check in with your doctor, prepare your health story, and share a clear summary — only when <em>you</em> choose.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ActionButton onClick={() => setScreen('role')} tip="Begin your guided health check-in with your doctor" tipTitle="Start journey">
                Start your journey <Icon name="arrow" size={17}/>
              </ActionButton>
              <ActionButton secondary onClick={() => document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' })} tip="Scroll down to see how MedZyra protects your privacy" tipTitle="Learn more">
                See how it works
              </ActionButton>
            </div>
            <div className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-[11px] font-semibold text-[#7A9A92]">
              <span className="inline-flex items-center gap-1.5"><Icon name="lock" size={13}/> Patient-controlled access</span>
              <span className="inline-flex items-center gap-1.5"><Icon name="sparkles" size={13}/> AI-assisted, never a diagnosis</span>
              <span className="inline-flex items-center gap-1.5"><Icon name="shield" size={13}/> Secure &amp; private</span>
            </div>
          </div>

          {/* Hero card */}
          <div className="relative">
            <div className="absolute inset-6 rounded-[42px] bg-gradient-to-br from-[#CCE9DF] to-[#D6E8F5] blur-2xl opacity-70"/>
            <div className="relative ml-auto max-w-[520px] rounded-[28px] border border-white/60 bg-[#122E27] p-7 text-white shadow-[0_30px_80px_rgba(18,46,39,.28)]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#A8CEBC]">Today’s care journey</span>
                <span className="rounded-full bg-white/10 px-3 py-1 text-[9px] font-bold text-[#7FD9C0] border border-white/10">PRIVATE</span>
              </div>
              <div className="mt-7 space-y-2.5">
                {[
                  ['01', 'Connect with your doctor', 'Scan QR — visit starts instantly'],
                  ['02', 'Share your health story', 'Guided, private, at your pace'],
                  ['03', 'AI reads your records', 'Lab reports explained simply'],
                  ['04', 'Review and approve', 'You stay in full control'],
                ].map((item, index) => (
                  <div key={item[0]} className={`flex items-center gap-4 rounded-2xl border p-3.5 transition ${index === 0 ? 'border-[#4AAB8C] bg-white/10' : 'border-white/8 bg-white/[.04]'}`}>
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/8 text-xs font-bold text-[#7ED5BC]">{item[0]}</span>
                    <div>
                      <p className="text-[13px] font-semibold">{item[1]}</p>
                      <p className="mt-0.5 text-[10px] text-[#9CC5B6]">{item[2]}</p>
                    </div>
                    {index === 0 && <span className="ml-auto text-[#7ED5BC]"><Icon name="scan" size={18}/></span>}
                  </div>
                ))}
              </div>
              <div className="mt-5 flex items-center gap-3 rounded-2xl bg-[#F4EDE2]/10 border border-[#C9A97A]/20 p-3.5 text-[#F0DDC4]">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-white/10 shrink-0"><Icon name="shield" size={16}/></span>
                <p className="text-[10px] leading-[1.5]"><strong className="block text-[11px] font-semibold">Nothing is shared automatically.</strong>You approve the final summary before your doctor can view it.</p>
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="border-t border-[#E0EDEA] bg-white px-6 py-20">
          <div className="mx-auto max-w-6xl">
            <p className="text-center text-[10px] font-bold uppercase tracking-[.18em] text-[#5A8278]">Designed around the consultation</p>
            <h2 className="mx-auto mt-3 max-w-xl text-center text-[28px] font-bold tracking-[-0.04em] text-[#1A3B34]">From arrival to informed conversation</h2>
            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {[
                ['scan', 'Check in', 'Scan the doctor’s personal QR to connect your visit instantly.'],
                ['sparkles', 'Prepare', 'Answer guided questions and let AI organise your past records.'],
                ['shield', 'You decide', 'Approve a concise summary with auto-expiring 7-day access.'],
              ].map(([icon, title, copy], index) => (
                <div key={title} className="rounded-2xl border border-[#E0EAE7] bg-[#F8FAFA] p-7 hover:border-[#C0D9D2] hover:shadow-sm transition">
                  <div className="mb-5 flex items-center justify-between">
                    <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#E0F5EE] text-[#0D7A63]"><Icon name={icon} size={22}/></span>
                    <span className="text-[11px] font-bold text-[#B4C5C1]">0{index + 1}</span>
                  </div>
                  <h3 className="text-base font-bold">{title}</h3>
                  <p className="mt-2 text-xs leading-5 text-[#6A8880]">{copy}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
    )
  }

  if (screen === 'role') {
    return (
      <main className="grid min-h-screen place-items-center bg-[#F8FAFA] p-6">
        <div className="w-full max-w-4xl fade-up">
          <div className="text-center">
            <div className="inline-flex justify-center"><Brand/></div>
            <p className="mt-10 text-[10px] font-bold uppercase tracking-[.18em] text-[#5A8278]">Welcome to MedZyra</p>
            <h1 className="mt-3 text-4xl font-bold tracking-[-0.045em] text-[#1A3B34]">How are you joining today?</h1>
            <p className="mt-3 text-sm text-[#5A7870]">Choose your role to continue to your calm, private workspace.</p>
          </div>
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            <button type="button" onClick={() => {
              if (authUser?.role === 'patient') {
                setScreen('dashboard')
                if (onNavigate) onNavigate('/dashboard')
              } else {
                setAuthRole('patient')
                setAuthMode('login')
                setAuthError('')
                setAuthNotice('')
                setOtpSent(false)
                setScreen('auth')
              }
            }} className="group rounded-[26px] border-2 border-[#E2EDEA] bg-white p-8 text-left shadow-[0_12px_40px_rgba(26,59,52,.06)] card-lift hover:border-[#0D7A63] hover:shadow-[0_18px_48px_rgba(13,122,99,.12)]">
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[#E8F5F1] text-[#0D7A63] transition group-hover:scale-105"><Icon name="patient" size={27}/></span>
              <h2 className="mt-7 text-2xl font-bold tracking-[-0.03em] text-[#1A3B34]">I’m a patient</h2>
              <p className="mt-2 text-sm leading-6 text-[#5A7870]">Scan your doctor’s QR, prepare your health story, and understand your medical reports in simple words.</p>
              <span className="mt-7 inline-flex items-center gap-2 text-xs font-bold text-[#0D7A63]">Continue as patient <Icon name="arrow" size={16}/></span>
            </button>
            <button type="button" onClick={() => {
              if (authUser?.role === 'doctor') {
                setScreen('doctor')
                if (onNavigate) onNavigate('/doctor')
              } else {
                setAuthRole('doctor')
                setAuthMode('login')
                setAuthError('')
                setAuthNotice('')
                setOtpSent(false)
                setScreen('auth')
              }
            }} className="group rounded-[26px] border-2 border-transparent bg-[#122E27] p-8 text-left text-white shadow-[0_16px_45px_rgba(18,46,39,.18)] card-lift hover:border-[#4AAB8C]">
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white/10 text-[#8EDEC8] transition group-hover:scale-105"><Icon name="doctor" size={27}/></span>
              <h2 className="mt-7 text-2xl font-bold tracking-[-0.03em]">I’m a doctor</h2>
              <p className="mt-2 text-sm leading-6 text-[#B2CEC6]">Display your check-in QR, manage your OPD queue, and review only patient-approved summaries.</p>
              <span className="mt-7 inline-flex items-center gap-2 text-xs font-bold text-[#8EDEC8]">Open doctor workspace <Icon name="arrow" size={16}/></span>
            </button>
          </div>
          <button type="button" onClick={() => setScreen('landing')} className="mx-auto mt-8 flex items-center gap-1.5 text-xs font-semibold text-[#5A7870] hover:text-[#0D7A63] transition btn-lifted-secondary rounded-lg px-3 py-2"><Icon name="back" size={15}/> Back to home</button>
        </div>
      </main>
    )
  }

  if (screen === 'auth') {
    const isDoctorAuth = authRole === 'doctor'
    return (
      <main className="grid min-h-screen bg-[#F8FAFA] lg:grid-cols-[.9fr_1.1fr]">
        <section className="relative hidden overflow-hidden bg-[#122E27] p-12 text-white lg:flex lg:flex-col">
          <div className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-[#1C4D41] opacity-60 blur-3xl" aria-hidden="true"/>
          <Brand dark/>
          <div className="relative z-10 my-auto max-w-md">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white/10 text-[#8EDEC8] border border-white/10"><Icon name={isDoctorAuth ? 'doctor' : 'shield'} size={27}/></span>
            <h1 className="mt-8 text-4xl font-semibold leading-tight tracking-[-0.045em]">
              {isDoctorAuth ? <>Focused consultations,<br/><span className="font-serif font-normal italic text-[#8EDEC8]">prepared before arrival.</span></> : <>Your health journey,<br/><span className="font-serif font-normal italic text-[#8EDEC8]">protected at every step.</span></>}
            </h1>
            <p className="mt-5 text-sm leading-6 text-[#B2CEC6]">
              {isDoctorAuth
                ? 'Sign in to display your personal check-in QR and review visits patients have shared with you.'
                : 'Sign in before connecting to a doctor. Your interview, records, and sharing permissions stay tied to your private account.'}
            </p>
            <div className="mt-8 space-y-3">
              {(isDoctorAuth
                ? ['Unique check-in QR for your consultation room', 'Only patient-consented summaries are visible', 'Verified medical license & specialty profile']
                : ['Medical records remain private by default', 'You approve every doctor access grant', 'Access expires automatically after 7 days']
              ).map(item => <div key={item} className="flex items-center gap-3 text-[11px] font-semibold text-[#C8DDD7]"><span className="grid h-5 w-5 place-items-center rounded-full bg-white/10 text-[#8EDEC8]"><Icon name="check" size={12}/></span>{item}</div>)}
            </div>
          </div>
          <p className="relative z-10 text-[9px] text-white/45">{isDoctorAuth ? 'MedZyra Doctor Portal · Verified clinician sessions.' : 'MedZyra uses secure, isolated patient sessions.'}</p>
        </section>

        <section className="flex items-center justify-center p-6 sm:p-10">
          <div className="w-full max-w-md fade-up">
            <div className="flex items-center justify-between lg:hidden"><Brand/><button type="button" onClick={() => setScreen('role')} className="text-xs font-bold text-[#5A7870]">Back</button></div>
            <button type="button" onClick={() => setScreen('role')} className="mb-8 hidden items-center gap-1.5 text-xs font-semibold text-[#5A7870] hover:text-[#0D7A63] transition lg:flex"><Icon name="back" size={15}/> Back to role selection</button>
            <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#0D7A63]">{authMode === 'login' ? (isDoctorAuth ? 'Doctor portal' : 'Welcome back') : (isDoctorAuth ? 'Doctor registration' : 'Patient registration')}</p>
            <h2 className="mt-2.5 text-3xl font-bold tracking-[-0.04em] text-[#1A3B34]">{authMode === 'login' ? (isDoctorAuth ? 'Sign in to doctor workspace' : 'Sign in to your account') : (isDoctorAuth ? 'Create your doctor account' : 'Create your patient account')}</h2>
            <p className="mt-2 text-xs leading-5 text-[#5A7870]">{authMode === 'login' ? (isDoctorAuth ? 'Access your OPD queue and check-in QR.' : 'Continue to your calm, private health dashboard.') : (isDoctorAuth ? 'Register with your clinical credentials to receive patient check-ins.' : 'Create one secure account for records, interviews, and consent.')}</p>

            <div className="mt-7 flex rounded-xl bg-[#E8F0EE] p-1">
              <button type="button" onClick={() => { setAuthMode('login'); setLoginMethod('password'); setAuthError(''); setAuthNotice(''); setOtpSent(false) }} className={`h-10 flex-1 rounded-lg text-xs font-bold transition ${authMode === 'login' ? 'bg-white text-[#1A3B34] shadow-sm' : 'text-[#5A7870]'}`}>Log in</button>
              <button type="button" onClick={() => { setAuthMode('create'); setAuthError(''); setAuthNotice(''); setOtpSent(false) }} className={`h-10 flex-1 rounded-lg text-xs font-bold transition ${authMode === 'create' ? 'bg-white text-[#1A3B34] shadow-sm' : 'text-[#5A7870]'}`}>Create account</button>
            </div>

            <form ref={authFormRef} onSubmit={submitAuth} className="mt-6 space-y-4">
              {authMode === 'login' ? (
                loginMethod === 'password' ? (
                  <>
                    <label className="block"><FieldLabel>Email address</FieldLabel><TextInput name="email" type="email" autoComplete="email" required placeholder="you@example.com"/></label>
                    <label className="block"><FieldLabel>Password</FieldLabel><TextInput name="password" type="password" autoComplete="current-password" required minLength={8} placeholder="At least 8 characters"/></label>
                    <div className="flex items-center justify-between text-[11px] font-bold text-[#0D7A63]">
                      <button type="button" onClick={() => { setLoginMethod('otp'); setAuthError(''); setAuthNotice(''); setOtpSent(false) }} className="hover:underline">Use OTP instead</button>
                      <button type="button" onClick={() => { setLoginMethod('forgot'); setAuthError(''); setAuthNotice('') }} className="hover:underline">Forgot password?</button>
                    </div>
                  </>
                ) : loginMethod === 'forgot' ? (
                  <>
                    <label className="block"><FieldLabel>Account email address</FieldLabel><TextInput name="email" type="email" autoComplete="email" required placeholder="you@example.com"/></label>
                    <button type="button" onClick={() => { setLoginMethod('password'); setAuthError(''); setAuthNotice('') }} className="text-[11px] font-bold text-[#0D7A63] hover:underline">Back to password login</button>
                  </>
                ) : (
                  <>
                    <label className="block">
                      <FieldLabel>Email or phone (+country code)</FieldLabel>
                      <TextInput
                        name="identifier"
                        type="text"
                        autoComplete="email"
                        required
                        disabled={otpSent}
                        value={otpSent ? authIdentifier : undefined}
                        className="disabled:bg-[#F2F6F4]"
                        placeholder="you@example.com or +14155552671"
                      />
                    </label>
                    {otpSent && (
                      <label className="block">
                        <FieldLabel>6-digit OTP</FieldLabel>
                        <TextInput
                          name="otp"
                          type="text"
                          inputMode="numeric"
                          required
                          minLength={4}
                          maxLength={8}
                          className="tracking-widest"
                          placeholder="Enter OTP code"
                        />
                      </label>
                    )}
                    <div className="flex items-center justify-between text-[11px] font-bold text-[#0D7A63]">
                      <button type="button" onClick={() => { setLoginMethod('password'); setAuthError(''); setAuthNotice(''); setOtpSent(false) }} className="hover:underline">Use password instead</button>
                      {otpSent && <button type="button" onClick={() => { setOtpSent(false); setAuthError(''); setAuthNotice('') }} className="hover:underline">Change email/phone</button>}
                    </div>
                  </>
                )
              ) : (
                <>
                  <label className="block"><FieldLabel>Full name</FieldLabel><TextInput name="fullName" autoComplete="name" required minLength={2} placeholder={isDoctorAuth ? 'Dr. Your Name' : 'Your full name'}/></label>
                  {isDoctorAuth && (
                    <>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="block">
                          <FieldLabel>Medical specialty</FieldLabel>
                          <select name="specialty" required className="h-12 w-full rounded-xl border border-[#D5E4E0] bg-white px-3 text-sm text-[#1A3B34] outline-none focus:border-[#0D7A63] focus:ring-3 focus:ring-[#D3EEE7]">
                            <option value="">Select specialty</option>
                            <option value="General Physician">General Physician</option>
                            <option value="Internal Medicine">Internal Medicine</option>
                            <option value="Cardiologist">Cardiologist</option>
                            <option value="Neurologist">Neurologist</option>
                            <option value="Pediatrician">Pediatrician</option>
                            <option value="Dermatologist">Dermatologist</option>
                          </select>
                        </label>
                        <label className="block">
                          <FieldLabel>License / Reg. number</FieldLabel>
                          <TextInput name="licenseNumber" required placeholder="e.g. MED-20481"/>
                        </label>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="block">
                          <FieldLabel>Hospital / Clinic name</FieldLabel>
                          <TextInput name="clinicName" required placeholder="MedCare Hospital"/>
                        </label>
                        <label className="block">
                          <FieldLabel>Consultation room</FieldLabel>
                          <TextInput name="roomNumber" placeholder="e.g. Room 4"/>
                        </label>
                      </div>
                    </>
                  )}
                  <label className="block"><FieldLabel>Email address</FieldLabel><TextInput name="email" type="email" autoComplete="email" required placeholder="you@example.com"/></label>
                  <label className="block"><FieldLabel>Password</FieldLabel><TextInput name="password" type="password" autoComplete="new-password" required minLength={8} placeholder="At least 8 characters"/></label>
                  <label className="block"><FieldLabel>Confirm password</FieldLabel><TextInput name="confirmPassword" type="password" autoComplete="new-password" required minLength={8} placeholder="Repeat your password"/></label>
                </>
              )}
              {authNotice && <Notice type="success">{authNotice}</Notice>}
              {authError && <Notice type="error">{authError}</Notice>}
              <button type="submit" disabled={isPending} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0D7A63] text-xs font-bold text-white shadow-[0_6px_20px_rgba(13,122,99,.22)] hover:bg-[#0A6250] transition btn-lifted disabled:opacity-60">
                {isPending ? 'Please wait…' : authMode === 'login' ? (loginMethod === 'password' ? 'Log in securely' : loginMethod === 'forgot' ? 'Send reset link' : otpSent ? 'Verify & log in' : 'Send OTP') : 'Create account'} {!isPending && <Icon name="arrow" size={16}/>}
              </button>
            </form>

            <div className="my-5 flex items-center gap-3">
              <span className="h-px flex-1 bg-[#DCE5E2]" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#8AAAA0]">or</span>
              <span className="h-px flex-1 bg-[#DCE5E2]" />
            </div>

            {googleClientId ? (
              <div className="w-full">
                <div ref={googleButtonRef} className={`flex w-full items-center justify-center ${googleReady ? 'min-h-[44px]' : 'h-0 overflow-hidden'}`} />
                {!googleReady && (
                  <button type="button" disabled className="flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-[#D5E4E0] bg-white text-xs font-bold text-[#2D6B5E] opacity-70">
                    Loading Google Sign-In…
                  </button>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAuthError('Google sign-in is not configured yet. Add GOOGLE_CLIENT_ID in server/.env (or VITE_GOOGLE_CLIENT_ID).')}
                className="flex h-12 w-full items-center justify-center gap-2.5 rounded-xl border border-[#D5E4E0] bg-white text-xs font-bold text-[#1A3B34] transition hover:bg-[#F2F9F7]"
              >
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.39 3.62v3.01h3.87c2.26-2.08 3.58-5.15 3.58-8.84Z"/>
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.87-3.01c-1.07.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.27v3.11A12 12 0 0 0 12 24Z"/>
                  <path fill="#FBBC05" d="M5.27 14.27A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.37-2.27V6.62H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.38l4-3.11Z"/>
                  <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.62l4 3.11C6.22 6.88 8.87 4.77 12 4.77Z"/>
                </svg>
                {authMode === 'create' ? 'Sign up with Google' : 'Continue with Google'}
              </button>
            )}
            <p className="mt-5 flex items-center justify-center gap-1.5 text-center text-[9px] leading-4 text-[#8AAAA0]"><Icon name="lock" size={12}/> Your patient login is separate from the MedZyra administrator system.</p>
          </div>
        </section>
      </main>
    )
  }

  if (screen === 'dashboard' && authUser) {
    const firstName = authUser.fullName.split(' ')[0]
    return (
      <main className="min-h-screen bg-[#F8FAFA] text-[#1A3B34]">
        <header className="sticky top-0 z-20 flex h-16 items-center border-b border-[#E2EDEA] bg-white/90 backdrop-blur-md px-5 lg:px-10">
          <Brand/>
          <span className="ml-4 hidden rounded-full bg-[#E8F5F1] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#0D7A63] sm:block">Patient workspace</span>
          <div className="ml-auto flex items-center gap-3.5">
            <div className="hidden text-right sm:block">
              <p className="text-xs font-semibold text-[#1A3B34]">{authUser.fullName}</p>
              <p className="text-[10px] text-[#7A9A92]">{authUser.email}</p>
            </div>
            <span className="grid h-9 w-9 place-items-center rounded-full bg-[#0D7A63] text-[11px] font-bold text-white shadow-sm">
              {authUser.fullName.split(' ').map(part => part[0]).slice(0,2).join('').toUpperCase()}
            </span>
            <PopOut tip="Sign out of your private patient session" tipTitle="Session" placement="bottom">
              <button type="button" disabled={isPending} onClick={signOut} className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#5A7870] hover:bg-[#EDF5F2] hover:text-[#1A3B34] transition btn-lifted-secondary">Log out</button>
            </PopOut>
          </div>
        </header>

        <div className="mx-auto max-w-6xl px-5 py-9 lg:px-8 fade-up">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#0D7A63]">Your health workspace</p>
              <h1 className="mt-2 text-3xl font-bold tracking-[-0.04em] text-[#1A3B34]">Good to see you, {firstName}</h1>
              <p className="mt-1.5 text-xs text-[#5A7870]">Take your time. Start a new doctor check-in or review your private health activity below.</p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D3E8E1] bg-white px-3.5 py-1.5 text-[10px] font-semibold text-[#2D6B5E]">
              <Icon name="shield" size={13}/> End-to-end patient control
            </span>
          </div>

          {(patientQueue || queueStatusLoading || queueStatusError) && (
            <section className={`mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5 transition ${patientQueue?.isYourTurn ? 'border-[#72C9AE] bg-[#E0F4EC]' : patientQueue?.status === 'completed' ? 'border-[#E2EDEA] bg-white' : 'border-[#BDD8F0] bg-[#EBF3FA]'}`} aria-live="polite">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#2B5F88]">
                  {patientQueue ? `Consultation queue · ${patientQueue.doctorName}` : 'Consultation queue'}
                </p>
                <p className="mt-1 text-sm font-bold text-[#1A3B34]">
                  {queueStatusError ? `Queue status unavailable: ${queueStatusError}` : queueStatusLoading && !patientQueue ? 'Loading your queue status…' : patientQueue?.isYourTurn ? 'It’s your turn. The doctor is ready for your consultation.' : patientQueue?.status === 'completed' ? 'Your consultation has ended. Thank you for visiting.' : `You are #${patientQueue?.queueNumber} in the queue. We’ll update this automatically when it’s your turn.`}
                </p>
              </div>
              {patientQueue?.queueNumber && (
                <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white text-xl font-bold text-[#0D7A63] shadow-sm">
                  #{patientQueue.queueNumber}
                </span>
              )}
            </section>
          )}

          <section className="mt-7 overflow-hidden rounded-[28px] bg-[#122E27] text-white shadow-[0_20px_55px_rgba(18,46,39,.18)]">
            <div className="grid items-center md:grid-cols-[1.25fr_.75fr]">
              <div className="p-7 sm:p-10">
                <span className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/10 px-3 py-1.5 text-[9px] font-bold uppercase tracking-wider text-[#8EDEC8]">
                  <Icon name="scan" size={13}/> New consultation
                </span>
                <h2 className="mt-5 text-3xl font-bold tracking-[-0.04em]">Ready to check in<br/>with your doctor?</h2>
                <p className="mt-3 max-w-lg text-xs leading-5 text-[#B2CEC6]">Scan your doctor’s QR code to connect your visit, answer a few gentle questions, and have AI explain your reports in plain language.</p>
                <PopOut tip="Start a new visit by scanning your doctor’s QR code" tipTitle="Check-in" placement="right">
                  <button type="button" onClick={() => { setConnectedDoctor(null); setDoctorCode(''); setDoctorConnectError(''); setInterviewSession(null); setInterviewAssessment(null); setInterviewError(''); setAnswers([]); setFiles([]); setUploadedFileObjects([]); setOcrResults({}); setConsent(false); setShareNotice(''); setShareError(''); setScreen('scan') }} className="mt-6 inline-flex h-12 items-center gap-2 rounded-xl bg-white px-6 text-xs font-bold text-[#122E27] shadow-sm hover:bg-[#E8F5F1] transition btn-lifted">
                    <Icon name="scan" size={17}/> Scan doctor QR
                  </button>
                </PopOut>
              </div>
              <div className="relative hidden h-full min-h-72 place-items-center overflow-hidden bg-[#194037] md:grid">
                <div className="absolute h-64 w-64 rounded-full border border-white/10"/>
                <div className="absolute h-44 w-44 rounded-full border border-white/15"/>
                <span className="relative grid h-24 w-24 place-items-center rounded-[28px] border border-white/15 bg-white/10 text-[#8EDEC8]"><Icon name="qr" size={42}/></span>
              </div>
            </div>
          </section>

          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {[
              ['file', 'Medical records', `${timelineSummary?.documentCount || 0} documents`, 'Your uploaded records', 'bg-[#E8F5F1] text-[#0D7A63]'],
              ['sparkles', 'Health interviews', `${timelineSummary?.interviewCount || 0} saved`, 'Your private responses', 'bg-[#EBF3FA] text-[#2B5F88]'],
              ['clock', 'Latest activity', timelineSummary?.latestActivityAt ? new Date(timelineSummary.latestActivityAt).toLocaleDateString() : 'None yet', 'Account data only', 'bg-[#F0F4F3] text-[#4A6E65]'],
            ].map(([icon, title, value, copy, tone]) => (
              <div key={title} className="rounded-2xl border border-[#E2EDEA] bg-white p-6 shadow-xs card-lift hover:border-[#C0D9D2]">
                <span className={`grid h-10 w-10 place-items-center rounded-xl ${tone}`}><Icon name={icon} size={18}/></span>
                <p className="mt-4 text-xs font-bold text-[#5A7870]">{title}</p>
                <p className="mt-1.5 text-2xl font-bold tracking-[-0.03em] text-[#1A3B34]">{value}</p>
                <p className="mt-1 text-[10px] text-[#8AAAA0]">{copy}</p>
              </div>
            ))}
          </div>

          <section className="mt-6 rounded-2xl border border-[#E2EDEA] bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-[#1A3B34]">Recent activity</h2>
                <p className="mt-0.5 text-[10px] text-[#7A9A92]">Your saved interviews and uploaded medical records</p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F5F1] px-3 py-1.5 text-[10px] font-bold text-[#0D7A63]"><Icon name="shield" size={12}/> Private by default</span>
            </div>
            <div className="mt-5 space-y-2.5">
              {timelineEvents.slice(0, 5).map((item) => (
                <div key={item.id} className="flex items-center gap-3.5 rounded-xl border border-[#EDF3F1] bg-[#F8FAFA] p-4 card-lift hover:border-[#C0D9D2]">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white text-[#0D7A63] border border-[#E2EDEA]">
                    <Icon name={item.type === 'document' ? 'file' : 'sparkles'} size={16}/>
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-[#1A3B34]">{item.title}: {item.preview || item.status}</p>
                    <p className="mt-0.5 text-[10px] text-[#7A9A92]">{new Date(item.occurredAt).toLocaleString()}</p>
                  </div>
                </div>
              ))}
              {timelineEvents.length === 0 && (
                <div className="rounded-xl border border-dashed border-[#D5E4E0] bg-[#F8FAFA] p-6 text-center text-xs text-[#7A9A92]">
                  No account activity yet. Start a consultation check-in above when you’re ready.
                </div>
              )}
            </div>
          </section>
        </div>
      </main>
    )
  }

  const previousScreen = {
    scan: 'dashboard', interview: 'scan', documents: 'interview', ocr: 'documents',
    recommendation: 'ocr', summary: 'recommendation', complete: 'landing',
  }

  return (
    <main className="min-h-screen bg-[#F8FAFA] text-[#1A3B34]">
      <FlowHeader current={screen} onBack={() => setScreen(previousScreen[screen] ?? 'role')}/>
      <div className="mx-auto max-w-4xl px-5 py-10 sm:py-12 fade-up">
        {screen === 'scan' && (
          <section>
            <div className="text-center">
              <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#0D7A63]">Step 1 · Connect your visit</p>
              <h1 className="mt-2.5 text-3xl font-bold tracking-[-0.04em]">Scan your doctor’s QR code</h1>
              <p className="mx-auto mt-2.5 max-w-lg text-sm leading-6 text-[#5A7870]">Every verified doctor has a unique code. Scanning it connects this visit safely to the right physician.</p>
            </div>
            <div className="mx-auto mt-8 max-w-xl rounded-[26px] border border-[#E2EDEA] bg-white p-6 shadow-[0_14px_40px_rgba(26,59,52,.06)]">
              {!connectedDoctor ? <>
                <input ref={qrImageInput} type="file" accept="image/*" className="hidden" onChange={readDoctorQrImage}/>
                <div className="relative overflow-hidden rounded-2xl bg-[#122E27]">
                  <video ref={scannerVideoRef} className="h-64 w-full object-cover" muted playsInline />
                  <div className="pointer-events-none absolute inset-6 rounded-[20px] border-2 border-white/40"/><div className="scan-corners"/>
                  {scannerActive && <div className="scan-line"/>}
                </div>
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  <ActionButton disabled={doctorConnectBusy || qrImageBusy} onClick={() => { if (scannerActive) { scannerControlsRef.current?.stop(); scannerControlsRef.current = null; setScannerActive(false) } else startQrScanner() }}>
                    <Icon name="scan" size={17}/> {doctorConnectBusy ? 'Checking code…' : scannerActive ? 'Stop camera' : 'Scan with camera'}
                  </ActionButton>
                  <ActionButton secondary disabled={doctorConnectBusy || qrImageBusy} onClick={() => qrImageInput.current?.click()} tip="Upload a saved QR image from your gallery" tipTitle="QR Image">
                    {qrImageBusy ? 'Reading QR image…' : 'Upload QR image'}
                  </ActionButton>
                </div>
                {cameraError && <div className="mt-4"><Notice type="error">{cameraError}</Notice></div>}
                <div className="my-5 flex items-center gap-3"><span className="h-px flex-1 bg-[#E2EDEA]"/><span className="text-[10px] font-bold text-[#8AAAA0]">OR ENTER CODE</span><span className="h-px flex-1 bg-[#E2EDEA]"/></div>
                <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); connectDoctorFromPayload(doctorCode) }}>
                  <TextInput aria-label="Doctor code" value={doctorCode} onChange={(event) => setDoctorCode(event.target.value)} placeholder="Paste your doctor’s code" className="h-11 flex-1 text-xs"/>
                  <button type="submit" disabled={doctorConnectBusy} className="rounded-xl border border-[#C8DCD6] bg-[#F8FAFA] px-5 text-xs font-bold text-[#0D7A63] hover:bg-[#E8F5F1] transition btn-lifted-secondary disabled:opacity-50">Connect</button>
                </form>
                {doctorConnectError && <div className="mt-3"><Notice type="error">{doctorConnectError}</Notice></div>}
              </> : <>
                <div className="py-4 text-center">
                  <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[#E0F4EC] text-[#0D7A63] badge-pop"><Icon name="check" size={22}/></span>
                  <p className="mt-3 text-xs font-bold uppercase tracking-wider text-[#0D7A63]">Doctor verified</p>
                </div>
                <div className="flex items-center gap-4 rounded-2xl border border-[#D3E8E1] bg-[#F2F9F7] p-4">
                  <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-[#122E27] text-sm font-bold text-white">{connectedDoctor.fullName.split(' ').map(part => part[0]).slice(0, 2).join('').toUpperCase()}</span>
                  <div className="flex-1">
                    <p className="font-bold text-[#1A3B34]">{connectedDoctor.fullName}</p>
                    <p className="mt-0.5 text-xs text-[#5A7870]">{connectedDoctor.doctorProfile?.specialty || 'Doctor'}{connectedDoctor.doctorProfile?.clinicName ? ` · ${connectedDoctor.doctorProfile.clinicName}` : ''}</p>
                    <p className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold text-[#0D7A63]"><Icon name="shield" size={12}/> Verified MedZyra physician</p>
                  </div>
                </div>
                <div className="mt-6 flex items-center justify-between">
                  <PopOut tip="Scan a different doctor QR code" tipTitle="Change doctor" placement="right"><button type="button" onClick={() => setConnectedDoctor(null)} className="text-xs font-bold text-[#5A7870] hover:text-[#1A3B34] btn-lifted-secondary rounded-lg px-3 py-2 transition">Change doctor</button></PopOut>
                  <ActionButton onClick={() => { setInterviewSession(null); setInterviewAssessment(null); setAnswers([]); setScreen('interview') }} tip="Start the guided health interview — takes about 5 minutes" tipTitle="Health interview">Begin health interview <Icon name="arrow" size={17}/></ActionButton>
                </div>
              </>}
              <p className="mt-5 flex items-start gap-2 text-[10px] leading-4 text-[#7A9A92]"><Icon name="lock" size={14}/>Scanning identifies the doctor only. No medical information is shared until you review and approve.</p>
            </div>
          </section>
        )}

        {screen === 'interview' && (
          <section>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#0D7A63]">Step 2 · Guided interview</p>
                <h1 className="mt-2 text-3xl font-bold tracking-[-0.04em]">Tell us what’s going on</h1>
              </div>
              <span className="rounded-full bg-[#E8F5F1] px-3.5 py-1.5 text-xs font-bold text-[#0D7A63]">{answers.length} {answers.length === 1 ? 'answer' : 'answers'} saved</span>
            </div>
            <div className="mt-7 overflow-hidden rounded-[26px] border border-[#E2EDEA] bg-white shadow-[0_14px_40px_rgba(26,59,52,.06)]">
              <div className="flex items-center gap-3 border-b border-[#EDF3F1] bg-[#F4F9F7] px-6 py-4">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#E0F4EC] text-[#0D7A63]"><Icon name="sparkles" size={18}/></span>
                <div>
                  <p className="text-xs font-bold text-[#1A3B34]">MedZyra health assistant</p>
                  <p className="text-[10px] text-[#5A7870]">Guided intake · Take your time, answer in your own words</p>
                </div>
              </div>
              <div className="p-6 sm:p-8">
                {interviewError && <div className="mb-4"><Notice type="error">{interviewError}</Notice></div>}
                {interviewAssessment ? (
                  <>
                    <h2 className="text-xl font-bold text-[#1A3B34]">Interview complete</h2>
                    <p className="mt-3 text-sm leading-6 text-[#4A6E65]">{interviewAssessment.summary}</p>
                  </>
                ) : interviewSession?.question ? (
                  <>
                    <h2 className="text-xl font-bold leading-snug text-[#1A3B34]">{interviewSession.question.text}</h2>
                    <p className="mt-2 text-xs text-[#7A9A92]">Your answer is saved privately and used to prepare your visit summary.</p>
                    {interviewSession.question.options?.length > 0 && (
                      <div className="mt-5 flex flex-wrap gap-2">
                        {interviewSession.question.options.map(option => (
                          <button type="button" key={option} onClick={() => setAnswer(option)} className={`chip-option rounded-full border px-4 py-2 text-xs font-semibold ${answer === option ? 'selected border-[#0D7A63] bg-[#E8F5F1] text-[#0D7A63]' : 'border-[#D5E4E0] bg-white text-[#4A6E65] hover:border-[#8EC7B7]'}`}>
                            {option}
                          </button>
                        ))}
                      </div>
                    )}
                    <textarea value={answer} onChange={event => setAnswer(event.target.value)} placeholder="Type your answer in your own words…" className="mt-5 min-h-28 w-full resize-none rounded-2xl border border-[#D5E4E0] bg-[#F8FAFA] p-4 text-sm text-[#1A3B34] placeholder-[#A0B4AE] outline-none transition focus:border-[#0D7A63] focus:bg-white focus:ring-3 focus:ring-[#D3EEE7]"/>
                    <div className="mt-5 flex justify-end">
                      <ActionButton disabled={!answer.trim() || interviewBusy} onClick={submitAnswer} tip="Save your response and continue the guided interview" tipTitle="Save answer">
                        {interviewBusy ? 'Saving answer…' : 'Send answer'} <Icon name="arrow" size={16}/>
                      </ActionButton>
                    </div>
                  </>
                ) : (
                  <div className="py-10 text-center">
                    <div className="mx-auto h-6 w-48 skeleton mb-3"/>
                    <p className="text-sm text-[#5A7870]">Starting your private health interview…</p>
                  </div>
                )}
              </div>
            </div>
            <p className="mx-auto mt-5 max-w-xl text-center text-[10px] leading-4 text-[#7A9A92]">If you are experiencing severe chest pain, difficulty breathing, or another emergency, seek immediate emergency assistance. This interview does not provide emergency care.</p>
          </section>
        )}

        {screen === 'documents' && (
          <section>
            <div className="text-center">
              <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#0D7A63]">Step 3 · Previous records</p>
              <h1 className="mt-2.5 text-3xl font-bold tracking-[-0.04em]">Add relevant medical records</h1>
              <p className="mx-auto mt-2.5 max-w-xl text-sm leading-6 text-[#5A7870]">Upload prescriptions, lab reports, or discharge summaries. Our AI will explain them in simple, comforting language.</p>
            </div>
            <div className="mt-8 rounded-[26px] border border-[#E2EDEA] bg-white p-6 sm:p-7 shadow-[0_14px_40px_rgba(26,59,52,.06)]">
              <button type="button" onClick={() => fileInput.current?.click()} className="group flex w-full flex-col items-center rounded-2xl border-2 border-dashed border-[#A6D4C6] bg-[#F4F9F7] px-6 py-10 card-lift hover:border-[#0D7A63] hover:bg-[#EBF5F2]">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#DCF0EA] text-[#0D7A63] transition group-hover:scale-105"><Icon name="upload" size={22}/></span>
                <span className="mt-3.5 text-sm font-bold text-[#1A3B34]">Choose medical documents</span>
                <span className="mt-1 text-[11px] text-[#5A7870]">JPG, PNG, WEBP or PDF · Up to 10 MB each · First 10 PDF pages are analyzed</span>
              </button>
              <input ref={fileInput} className="hidden" type="file" multiple accept="image/jpeg,image/png,image/webp,application/pdf,.pdf" onChange={event => {
                const chosen = Array.from(event.target.files ?? [])
                const duplicates = chosen.filter((file) =>
                  savedDocuments.some((document) => document.file_name === file.name && Number(document.file_size) === file.size) ||
                  uploadedFileObjects.some((uploaded) => uploaded.name === file.name && uploaded.size === file.size)
                )
                const freshFiles = chosen.filter((file) => !duplicates.includes(file))
                if (freshFiles.length) {
                  setFiles((previous) => [...previous, ...freshFiles.map(file => file.name)])
                  setUploadedFileObjects((previous) => [...previous, ...freshFiles])
                }
                setDocumentError(duplicates.length ? `${duplicates.map(file => file.name).join(', ')} already appears in your saved or selected records. It will be shared after you approve; it was not uploaded again.` : '')
                event.target.value = ''
              }}/>
              {documentError && <div className="mt-4"><Notice type="error">{documentError}</Notice></div>}
              {savedDocuments.length > 0 && (
                <div className="mt-6">
                  <div>
                    <h2 className="text-sm font-bold text-[#1A3B34]">Saved documents</h2>
                    <p className="mt-1 text-xs leading-5 text-[#5A7870]">Saved files are included after you approve sharing. Remove duplicates here if needed.</p>
                  </div>
                  <div className="mt-3 space-y-2.5">
                    {savedDocuments.map((document) => (
                      <div key={document.id} className="rounded-xl border border-[#E2EDEA] bg-[#F8FAFA] p-3.5 sm:p-4">
                        <div className="flex min-w-0 flex-wrap items-center gap-3">
                          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#E8F5F1] text-[#0D7A63]"><Icon name="file" size={17}/></span>
                          <div className="min-w-0 flex-1">
                            <p className="break-words text-sm font-semibold text-[#1A3B34]">{document.file_name}</p>
                            <p className="mt-0.5 text-xs text-[#7A9A92]">{document.status} · {document.file_size ? `${(document.file_size / 1024).toFixed(0)} KB` : 'Saved to account'}</p>
                          </div>
                          <div className="ml-auto flex shrink-0 items-center gap-2">
                            <span className="rounded-full bg-[#E0F4EC] px-2.5 py-1 text-[10px] font-bold text-[#156B4A]">Saved</span>
                            <PopOut tip="Permanently remove this saved document" tipTitle="Remove file" placement="left">
                              <button type="button" onClick={() => { setDocumentToDelete(document); setDocumentError('') }} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#EFC5C0] bg-white px-3 text-xs font-bold text-[#9B2C2C] hover:bg-[#FEF0EE] transition btn-lifted-danger" aria-label={`Remove ${document.file_name}`}><Icon name="trash" size={14}/>Remove</button>
                            </PopOut>
                          </div>
                        </div>
                        {documentToDelete?.id === document.id && (
                          <div role="alertdialog" aria-label="Confirm document removal" className="mt-3 rounded-xl border border-[#EFC5C0] bg-[#FEF0EE] p-4">
                            <p className="text-sm font-bold text-[#872624]">Remove this saved document?</p>
                            <p className="mt-1 text-xs leading-5 text-[#872624]">This permanently deletes the file from your account and removes it from doctors’ access to your records. You can upload it again afterward.</p>
                            <div className="mt-3 flex flex-wrap justify-end gap-2">
                              <button type="button" disabled={documentDeleteBusy} onClick={() => setDocumentToDelete(null)} className="min-h-9 rounded-lg border border-[#E0C5C2] bg-white px-4 text-xs font-bold text-[#5A7870] btn-lifted-secondary">Cancel</button>
                              <button type="button" disabled={documentDeleteBusy} onClick={confirmRemoveSavedDocument} className="min-h-9 rounded-lg bg-[#9B2C2C] px-4 text-xs font-bold text-white btn-lifted-danger disabled:opacity-60">{documentDeleteBusy ? 'Removing…' : 'Delete permanently'}</button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {files.length > 0 && (
                <div className="mt-6">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[#5A7870]">Selected for this visit</h2>
                  <div className="mt-2.5 space-y-2">
                    {files.map((file, index) => (
                      <div key={`${file}-${index}`} className="flex items-center gap-3 rounded-xl border border-[#D3E8E1] bg-[#F4F9F7] p-3">
                        <span className="grid h-9 w-9 place-items-center rounded-lg bg-white text-[#0D7A63] border border-[#E2EDEA]"><Icon name="file" size={17}/></span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-bold text-[#1A3B34]">{file}</p>
                          <p className="mt-0.5 text-[10px] text-[#5A7870]">Ready for secure upload &amp; AI explanation</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {files.length === 0 && savedDocuments.length === 0 && <p className="mt-5 text-center text-xs text-[#7A9A92]">No documents uploaded yet. Upload an image or skip this step if you don’t have any.</p>}
              <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-[#EDF3F1] pt-5">
                <label className="flex items-center gap-2.5 text-xs font-semibold text-[#4A6E65]">
                  <span>Explanation language</span>
                  <select value={documentLanguage} onChange={(event) => setDocumentLanguage(event.target.value)} className="rounded-xl border border-[#D5E4E0] bg-[#F8FAFA] px-3 py-2 text-xs font-semibold text-[#1A3B34] outline-none focus:border-[#0D7A63]">
                    <option value="en">English</option>
                    <option value="bn">বাংলা (Bengali)</option>
                    <option value="hi">हिन्दी (Hindi)</option>
                  </select>
                </label>
                <div className="flex flex-wrap justify-end gap-3">
                  <ActionButton secondary onClick={() => { setFiles([]); setUploadedFileObjects([]); setOcrResults({}); setScreen('ocr') }} tip="Continue without uploading medical documents" tipTitle="Skip step">Skip for now</ActionButton>
                  <ActionButton disabled={files.length === 0 || ocrLoading} onClick={processDocuments} tip="Run OCR and AI plain-language analysis on your selected files" tipTitle="Analyze records">
                    {ocrLoading ? 'Reading & explaining…' : `Explain ${files.length} selected`} {!ocrLoading && <Icon name="arrow" size={16}/>}
                  </ActionButton>
                </div>
              </div>
            </div>
          </section>
        )}

        {screen === 'ocr' && (
          <section>
            <div className="text-center">
              <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#0D7A63]">Step 4 · Document intelligence</p>
              <h1 className="mt-2.5 text-3xl font-bold tracking-[-0.04em]">Uploaded record review</h1>
              <p className="mx-auto mt-2.5 max-w-xl text-sm leading-6 text-[#5A7870]">Here is a calm, plain-language breakdown of your uploaded records. Always verify key numbers with your doctor.</p>
            </div>
            <div className="mt-8 grid gap-5 lg:grid-cols-[.75fr_1.25fr]">
              <div className="h-fit rounded-[24px] border border-[#E2EDEA] bg-white p-5 shadow-xs">
                <h2 className="text-[11px] font-bold uppercase tracking-wider text-[#5A7870]">Processed documents</h2>
                <div className="mt-4 space-y-3">
                  {files.map((file, index) => {
                    const realOcr = ocrResults[file]
                    const qualityStatus = realOcr?.ocrQuality?.status || realOcr?.structuredAnalysis?.extraction_quality?.status
                    const qualityConf = realOcr?.ocrQuality?.confidence
                    const extractionLabel = realOcr?.ocrQuality?.method === 'pdf_text' ? 'PDF text' : 'OCR'
                    return (
                      <div key={`${file}-ocr-${index}`} className="rounded-xl border border-[#EDF3F1] bg-[#F8FAFA] p-3.5">
                        <div className="flex items-center gap-2">
                          <span className="text-[#0D7A63]"><Icon name="file" size={15}/></span>
                          <p className="min-w-0 flex-1 truncate text-xs font-bold text-[#1A3B34]">{file}</p>
                          <span className={`rounded-full px-2.5 py-0.5 text-[9px] font-bold ${realOcr?.error ? 'bg-[#FEF0EE] text-[#9B2C2C]' : qualityStatus === 'poor' ? 'bg-[#FEF4E5] text-[#8A5D19]' : 'bg-[#E0F4EC] text-[#156B4A]'}`}>
                            {realOcr?.error ? 'Failed' : qualityStatus ? `${extractionLabel}: ${qualityStatus}${qualityConf !== null && qualityConf !== undefined ? ` (${qualityConf}%)` : ''}` : realOcr ? 'Processed' : 'Not processed'}
                          </span>
                        </div>
                        {realOcr?.error && <p className="mt-2 text-[11px] text-[#9B2C2C]">{realOcr.error}</p>}
                        {realOcr?.extractedText && (
                          <details className="mt-2.5">
                            <summary className="cursor-pointer text-[11px] font-semibold text-[#0D7A63] hover:underline">View raw OCR text</summary>
                            <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-[#E2EDEA] bg-white p-3 font-mono text-[10px] leading-4 text-[#4A6E65]">{realOcr.extractedText}</pre>
                          </details>
                        )}
                      </div>
                    )
                  })}
                  {files.length === 0 && <p className="text-xs text-[#7A9A92]">No documents were uploaded for this visit.</p>}
                </div>
                <p className="mt-4 flex items-start gap-2 text-[10px] leading-4 text-[#7A9A92]"><Icon name="sparkles" size={14}/>Machine-extracted and unverified. Confirm all values against your original records.</p>
              </div>

              <div className="space-y-4">
                {files.map((file, index) => {
                  const realOcr = ocrResults[file]
                  const s = realOcr?.structuredAnalysis
                  if (!realOcr || realOcr.error) return null
                  if (!s) {
                    return (
                      <div key={`${file}-legacy-${index}`} className="rounded-[24px] border border-[#D3E8E1] bg-white p-6 shadow-xs">
                        <div className="flex items-center gap-2 text-[#0D7A63]"><Icon name="sparkles" size={18}/><h2 className="text-sm font-bold">{file} — Summary</h2></div>
                        <p className="mt-3 whitespace-pre-wrap text-xs leading-6 text-[#4A6E65]">{realOcr.summary || 'No AI document summary is available.'}</p>
                      </div>
                    )
                  }
                  const ov = s.document_overview || {}
                  return (
                    <article key={`${file}-structured-${index}`} className="space-y-4 rounded-[26px] border border-[#D3E8E1] bg-[#F2F9F7] p-5 sm:p-6 shadow-xs">
                      {s.urgent_warning && (
                        <div role="alert" className="rounded-xl border border-[#EFC5C0] bg-[#FEF0EE] p-4 text-xs font-semibold text-[#872624]">
                          <p className="text-[10px] font-bold uppercase tracking-wider">Urgent notice in document</p>
                          <p className="mt-1 leading-5">{s.urgent_warning}</p>
                        </div>
                      )}

                      {s.quality_warning && (
                        <div role="alert" className="rounded-xl border border-[#E5C97E] bg-[#FEF4E5] p-4 text-xs text-[#7A5218]">
                          <p className="text-[10px] font-bold uppercase tracking-wider">Partial / low-clarity extraction warning</p>
                          <p className="mt-1 leading-5">{s.quality_warning}</p>
                        </div>
                      )}

                      <div className="rounded-2xl border border-[#E2EDEA] bg-white p-4 sm:p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-[10px] font-bold uppercase tracking-wider text-[#5A7870]">Document overview</p>
                            <h2 className="mt-1 text-base font-bold text-[#1A3B34]">{ov.document_name || s.document_type}</h2>
                          </div>
                          <span className={`rounded-full px-3 py-1 text-[10px] font-bold ${s.extraction_quality?.status === 'poor' ? 'bg-[#FEF0EE] text-[#9B2C2C]' : s.extraction_quality?.status === 'fair' ? 'bg-[#FEF4E5] text-[#8A5D19]' : 'bg-[#E0F4EC] text-[#156B4A]'}`}>
                            OCR quality: {s.extraction_quality?.status || 'good'}
                          </span>
                        </div>
                        <div className="mt-3 grid gap-2 text-[11px] text-[#4A6E65] sm:grid-cols-2">
                          <p><strong className="text-[#1A3B34]">Date:</strong> {ov.report_date || s.report_date || 'Not mentioned'}</p>
                          <p><strong className="text-[#1A3B34]">Facility/Lab:</strong> {ov.facility_name || 'Not mentioned'}</p>
                          <p><strong className="text-[#1A3B34]">Patient:</strong> {ov.patient_name || 'Not mentioned'}</p>
                          <p><strong className="text-[#1A3B34]">Doctor:</strong> {ov.doctor_name || 'Not mentioned'}</p>
                        </div>
                      </div>

                      <div className="rounded-2xl border border-[#E2EDEA] bg-white p-4 sm:p-5">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#0D7A63]">Simple summary</p>
                        <p className="mt-2 whitespace-pre-wrap text-xs leading-6 text-[#1A3B34]">{s.document_summary}</p>
                      </div>

                      {s.main_findings?.length > 0 && (
                        <div className="rounded-2xl border border-[#E2EDEA] bg-white p-4 sm:p-5">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-[#5A7870]">Main findings</p>
                          <div className="mt-3 space-y-2.5">
                            {s.main_findings.map((finding, fIdx) => {
                              const statusTone =
                                finding.status === 'Critical' ? 'bg-[#FEF0EE] text-[#9B2C2C] border border-[#EFC5C0]' :
                                finding.status === 'Above range' || finding.status === 'Below range' ? 'bg-[#FEF4E5] text-[#8A5D19] border border-[#E5C97E]' :
                                finding.status === 'Within range' ? 'bg-[#E0F4EC] text-[#156B4A] border border-[#B8DED2]' :
                                'bg-[#F0F4F3] text-[#4A6E65] border border-[#DDE8E4]'
                              return (
                                <div key={`${finding.name}-${fIdx}`} className="rounded-xl border border-[#EDF3F1] bg-[#F8FAFA] p-3.5">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <p className="text-xs font-bold text-[#1A3B34]">{finding.name}</p>
                                    <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${statusTone}`}>{finding.status}</span>
                                  </div>
                                  <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-[#4A6E65]">
                                    <span><strong>Value:</strong> {finding.value !== null ? `${finding.value}${finding.unit ? ` ${finding.unit}` : ''}` : 'Not available'}</span>
                                    <span><strong>Reference range:</strong> {finding.reference_range || 'Not available'}</span>
                                  </div>
                                  {finding.simple_explanation && <p className="mt-2 text-[11px] leading-5 text-[#5A7870]">{finding.simple_explanation}</p>}
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      )}

                      {s.important_observations?.length > 0 && (
                        <div className="rounded-2xl border border-[#E2EDEA] bg-white p-4 sm:p-5">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-[#5A7870]">Important observations</p>
                          <ul className="mt-2 list-inside list-disc space-y-1.5 text-xs leading-5 text-[#4A6E65]">
                            {s.important_observations.map((obs, oIdx) => <li key={oIdx}>{obs}</li>)}
                          </ul>
                        </div>
                      )}

                      {s.medical_terms?.length > 0 && (
                        <div className="rounded-2xl border border-[#E2EDEA] bg-white p-4 sm:p-5">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-[#5A7870]">Medical terms explained</p>
                          <div className="mt-2.5 space-y-2">
                            {s.medical_terms.map((item, tIdx) => (
                              <div key={tIdx} className="rounded-lg bg-[#F8FAFA] px-3 py-2 text-xs leading-5 text-[#4A6E65]">
                                <strong className="text-[#1A3B34]">{item.term}:</strong> {item.simple_explanation}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {s.questions_for_doctor?.length > 0 && (
                        <div className="rounded-2xl border border-[#BDD8F0] bg-[#EBF3FA] p-4 sm:p-5">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-[#2B5F88]">Questions you can ask your doctor</p>
                          <ul className="mt-2 list-inside list-disc space-y-1.5 text-xs leading-5 text-[#2B5F88]">
                            {s.questions_for_doctor.map((q, qIdx) => <li key={qIdx}>{q}</li>)}
                          </ul>
                        </div>
                      )}

                      {s.specialist_suggestions?.length > 0 && (
                        <div className="rounded-2xl border border-[#E2EDEA] bg-white p-4 sm:p-5">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-[#5A7870]">Doctor consultation suggestions</p>
                          <div className="mt-2 space-y-1.5">
                            {s.specialist_suggestions.map((sp, spIdx) => (
                              <p key={spIdx} className="text-xs leading-5 text-[#4A6E65]">
                                <strong className="text-[#1A3B34]">{sp.specialty}</strong>{sp.reason ? ` — ${sp.reason}` : ''}
                              </p>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="rounded-2xl border border-[#E2EDEA] bg-white/80 p-4 text-[11px] leading-5 text-[#5A7870]">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#5A7870]">AI limitations &amp; confidence</p>
                        {s.extraction_quality?.uncertain_sections?.length > 0 && (
                          <p className="mt-1.5"><strong>Uncertain sections:</strong> {s.extraction_quality.uncertain_sections.join('; ')}</p>
                        )}
                        {s.limitations?.length > 0 && (
                          <ul className="mt-1.5 list-inside list-disc space-y-0.5">
                            {s.limitations.map((lim, lIdx) => <li key={lIdx}>{lim}</li>)}
                          </ul>
                        )}
                        <p className="mt-2 font-semibold text-[#1A3B34]">{s.disclaimer}</p>
                      </div>
                    </article>
                  )
                })}

                {Object.keys(ocrResults).length === 0 && (
                  <div className="rounded-[24px] border border-[#D3E8E1] bg-white p-6">
                    <div className="flex items-center gap-2 text-[#0D7A63]"><Icon name="sparkles" size={18}/><h2 className="text-sm font-bold">Document summary</h2></div>
                    <p className="mt-3 text-xs leading-6 text-[#5A7870]">No AI document summary is available. Upload and process a document to view its structured explanation.</p>
                  </div>
                )}

                <div className="flex justify-end pt-2"><ActionButton onClick={() => setScreen('recommendation')} tip="View specialist guidance based on your interview" tipTitle="Next step">See care guidance <Icon name="arrow" size={16}/></ActionButton></div>
              </div>
            </div>
          </section>
        )}

        {screen === 'recommendation' && (
          <section>
            <div className="text-center">
              <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#0D7A63]">Step 5 · Care guidance</p>
              <h1 className="mt-2.5 text-3xl font-bold tracking-[-0.04em]">A specialist that may help</h1>
              <p className="mx-auto mt-2.5 max-w-xl text-sm leading-6 text-[#5A7870]">This gentle suggestion helps you connect with an appropriate professional. It is not a diagnosis or definitive referral.</p>
            </div>
            <div className="mx-auto mt-8 max-w-2xl rounded-[28px] border border-[#D3E8E1] bg-white p-7 sm:p-8 shadow-[0_14px_40px_rgba(26,59,52,.06)]">
              <div className="flex flex-wrap items-start gap-5">
                <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-[#E8F5F1] text-[#0D7A63]"><Icon name="doctor" size={30}/></span>
                <div className="flex-1">
                  <span className="rounded-full bg-[#E8F5F1] px-3 py-1 text-[9px] font-bold uppercase tracking-wider text-[#0D7A63]">AI-assisted guidance</span>
                  <h2 className="mt-3 text-2xl font-bold text-[#1A3B34]">{interviewAssessment?.recommendedDoctor || 'General Physician'}</h2>
                  <p className="mt-2 text-xs leading-5 text-[#5A7870]">{interviewAssessment?.nextStep || 'Discuss your reported symptoms with a qualified healthcare professional.'}</p>
                  <p className="mt-2 text-[10px] text-[#7A9A92]">{interviewAssessment?.disclaimer || 'This summary is not a diagnosis.'}</p>
                </div>
              </div>
              <div className="my-6 h-px bg-[#EDF3F1]"/>
              <div className="rounded-2xl border border-[#E2EDEA] bg-[#F8FAFA] p-4">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#5A7870]">Connected doctor</p>
                <p className="mt-1.5 text-sm font-bold text-[#1A3B34]">{connectedDoctor?.fullName || 'No doctor selected'}</p>
                <p className="mt-1 text-xs leading-5 text-[#5A7870]">{connectedDoctor?.doctorProfile?.specialty || 'Scan or enter a registered doctor code to connect this visit.'}</p>
              </div>
              <div className="mt-6 flex justify-end"><ActionButton onClick={() => setScreen('summary')} tip="Review your complete health journey before sharing" tipTitle="Final review">Prepare final summary <Icon name="arrow" size={16}/></ActionButton></div>
            </div>
          </section>
        )}

        {screen === 'summary' && (() => {
          const completedOcrList = files
            .map((file) => ({ file, res: ocrResults[file] }))
            .filter(({ res }) => res && !res.error)
          const labCount = completedOcrList.filter(({ res }) =>
            /blood|lab|pathology|cbc|hematology|urine|panel|diagnostic/i.test(res?.structuredAnalysis?.document_type || '')
          ).length
          const rxCount = completedOcrList.filter(({ res }) =>
            /prescription|rx|medication/i.test(res?.structuredAnalysis?.document_type || '')
          ).length
          const documentOverview = completedOcrList
            .map(({ res }) => res?.structuredAnalysis?.document_overview || {})
          const documentPatientName = documentOverview
            .map((overview) => overview.patient_name)
            .find((name) => name && !/^not mentioned$/i.test(String(name).trim()))
          const documentPatientAge = documentOverview
            .map((overview) => overview.patient_age)
            .find((age) => age && !/^not mentioned$/i.test(String(age).trim()))
          const patientName = documentPatientName || authUser?.fullName || 'Not provided'
          const patientAge = calculateAge(authUser?.dateOfBirth) || documentPatientAge || 'Not provided'
          const langLabel = documentLanguage === 'bn' ? 'বাংলা (Bengali)' : documentLanguage === 'hi' ? 'हिन्दी (Hindi)' : 'English'
          const storyParts = []
          if (interviewAssessment?.summary) storyParts.push(interviewAssessment.summary)
          if (completedOcrList.length > 0) {
            const docSummaries = completedOcrList
              .map(({ file, res }) => res?.structuredAnalysis?.document_summary || res?.summary)
              .filter(Boolean)
            if (docSummaries.length > 0) {
              storyParts.push(docSummaries.join(' '))
            } else {
              storyParts.push(`${completedOcrList.length} medical document(s) were submitted and processed for review.`)
            }
          }
          const healthStoryText = storyParts.length > 0
            ? storyParts.join('\n\n')
            : `The patient has started the MedZyra digital health intake process. ${answers.length} interview response(s) and ${files.length} medical document(s) were recorded. Information not provided is marked as "Not documented".`

          return (
            <section className="space-y-6 fade-up">
              <div className="text-center">
                <h1 className="font-serif text-3xl font-bold tracking-[-0.02em] text-[#1A3B34] sm:text-4xl">Your Complete Health Journey</h1>
                <p className="mx-auto mt-2.5 max-w-lg text-xs leading-5 text-[#5A7870]">
                  MedZyra has organized the information you provided into one clear summary for your doctor.
                </p>
              </div>

              {/* AI Summary Ready bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D3E8E1] bg-[#F2F9F7] px-5 py-3.5 shadow-xs">
                <div className="flex items-center gap-3">
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-white text-[#0D7A63] border border-[#D3E8E1]"><Icon name="sparkles" size={17}/></span>
                  <div>
                    <p className="text-xs font-bold text-[#1A3B34]">AI Summary Ready</p>
                    <p className="text-[10px] text-[#5A7870]">Based only on the information you provided.</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D3E8E1] bg-white px-3 py-1 text-[10px] font-semibold text-[#4A6E65]">
                  <Icon name="lock" size={11}/> Evidence Locked
                </span>
              </div>

              {/* Card 1: Patient Overview */}
              <article className="rounded-[24px] border border-[#E2EDEA] bg-white p-6 shadow-xs">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#EEF2FA] text-[#4A5BA8]"><Icon name="patient" size={18}/></span>
                  <div>
                    <p className="text-[9px] font-bold uppercase tracking-[.14em] text-[#0D7A63]">Patient overview</p>
                    <h2 className="text-base font-bold text-[#1A3B34]">Basic Information</h2>
                  </div>
                </div>
                <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    ['Patient Name', patientName],
                    ['Age', patientAge],
                    ['Role', 'Patient'],
                    ['Selected Language', langLabel],
                  ].map(([label, val]) => (
                    <div key={label} className="rounded-xl border border-[#EDF3F1] bg-[#F8FAFA] px-4 py-3">
                      <p className="text-[10px] font-medium text-[#7A9A92]">{label}</p>
                      <p className="mt-1 truncate text-xs font-bold text-[#1A3B34]">{val}</p>
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-[10px] leading-4 text-[#7A9A92]">Name comes from your account. Age comes from your profile date of birth, or from an age explicitly printed on an analyzed document.</p>
              </article>

              {/* Card 2: AI Generated Overview - Your Health Story */}
              <article className="rounded-[24px] border border-[#E2EDEA] bg-white p-6 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#FEF4E5] text-[#D97706]"><Icon name="sparkles" size={18}/></span>
                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-[.14em] text-[#0D7A63]">AI generated overview</p>
                      <h2 className="text-base font-bold text-[#1A3B34]">Your Health Story</h2>
                    </div>
                  </div>
                  <PopOut tip={showAiRawDetails ? 'Hide structured AI details' : 'Inspect structured AI summary details'} tipTitle="AI Details" placement="left">
                    <button
                      type="button"
                      onClick={() => setShowAiRawDetails((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#D3E8E1] bg-[#F8FAFA] px-3 py-1.5 text-[11px] font-bold text-[#0D7A63] hover:bg-[#E8F5F1] transition btn-lifted-secondary"
                      aria-expanded={showAiRawDetails}
                    >
                      <Icon name="info" size={13}/> {showAiRawDetails ? 'Hide details' : 'AI details'}
                    </button>
                  </PopOut>
                </div>

                <div className="mt-5 rounded-2xl border border-[#D3E8E1] border-l-4 border-l-[#0D7A63] bg-[#F8FAFA] p-4 sm:p-5">
                  <p className="whitespace-pre-wrap text-xs leading-6 text-[#1A3B34]">{healthStoryText}</p>
                </div>

                {showAiRawDetails && (
                  <div className="mt-4 rounded-xl border border-[#D3E8E1] bg-[#F2F9F7] p-4 fade-up">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#0D7A63]">Structured AI Assessment</p>
                    <pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-[#E2EDEA] bg-white p-3 font-mono text-[10px] leading-4 text-[#4A6E65]">
                      {JSON.stringify({
                        recommendedDoctor: interviewAssessment?.recommendedDoctor || 'General Physician',
                        urgency: interviewAssessment?.urgency || 'Routine',
                        answersCount: answers.length,
                        documentsProcessed: completedOcrList.length,
                        language: langLabel,
                      }, null, 2)}
                    </pre>
                  </div>
                )}

                {answers.length > 0 && (
                  <div className="mt-4 rounded-xl border border-[#EDF3F1] bg-[#F8FAFA] p-4">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#5A7870]">Recorded Interview Responses</p>
                    <ul className="mt-2 list-inside list-disc space-y-1 text-xs leading-5 text-[#4A6E65]">
                      {answers.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}
                    </ul>
                  </div>
                )}

                <div className="mt-5 flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#1A3B34]">Key Information Collected</p>
                  <span className="rounded-full bg-[#E8F5F1] px-2.5 py-1 text-[9px] font-semibold text-[#0D7A63]">Evidence based</span>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    ['file', 'Documents', files.length > 0 ? `${files.length} document${files.length === 1 ? '' : 's'} uploaded` : 'Not documented', 'bg-[#F0F4F8] text-[#4A6E65]'],
                    ['activity', 'Laboratory Reports', labCount > 0 ? `${labCount} report${labCount === 1 ? '' : 's'} analyzed` : 'Not documented', 'bg-[#E8F5F1] text-[#0D7A63]'],
                    ['shield', 'Prescriptions', rxCount > 0 ? `${rxCount} prescription${rxCount === 1 ? '' : 's'} analyzed` : 'Not documented', 'bg-[#FEF0EE] text-[#C44D44]'],
                    ['sparkles', 'AI Analyses', completedOcrList.length > 0 ? `${completedOcrList.length} completed` : 'Not documented', 'bg-[#F5EEF8] text-[#8E44AD]'],
                  ].map(([icon, label, val, tone]) => (
                    <div key={label} className="flex items-center gap-3 rounded-xl border border-[#EDF3F1] bg-[#F8FAFA] p-3.5 card-lift hover:border-[#C0D9D2]">
                      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${tone}`}><Icon name={icon} size={16}/></span>
                      <div className="min-w-0">
                        <p className="text-[10px] text-[#7A9A92]">{label}</p>
                        <p className="truncate text-xs font-bold text-[#1A3B34]">{val}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </article>

              {/* Card 3: Medical Journey - Everything You Have Done */}
              <article className="rounded-[24px] border border-[#E2EDEA] bg-white p-6 shadow-xs">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#E8F5F1] text-[#0D7A63]"><Icon name="clock" size={18}/></span>
                  <div>
                    <p className="text-[9px] font-bold uppercase tracking-[.14em] text-[#0D7A63]">Medical journey</p>
                    <h2 className="text-base font-bold text-[#1A3B34]">Everything You Have Done</h2>
                  </div>
                </div>

                <div className="mt-5 space-y-3 border-l-2 border-[#D3E8E1] pl-5">
                  {answers.length > 0 && (
                    <div className="relative flex items-center justify-between gap-3 rounded-xl border border-[#EDF3F1] bg-[#F8FAFA] p-3.5">
                      <span className="absolute -left-[27px] h-3 w-3 rounded-full border-2 border-[#0D7A63] bg-white"/>
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#E8F5F1] text-[#0D7A63]"><Icon name="sparkles" size={15}/></span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#1A3B34]">Guided health interview completed</p>
                          <p className="truncate text-[10px] text-[#7A9A92]">{answers.length} response{answers.length === 1 ? '' : 's'} saved for your doctor</p>
                        </div>
                      </div>
                      <span className="shrink-0 text-[10px] text-[#8AAAA0]">Today</span>
                    </div>
                  )}

                  {files.map((file, idx) => {
                    const ocr = ocrResults[file]
                    return (
                      <div key={`journey-${file}-${idx}`} className="space-y-3">
                        <div className="relative flex items-center justify-between gap-3 rounded-xl border border-[#EDF3F1] bg-[#F8FAFA] p-3.5">
                          <span className="absolute -left-[27px] h-3 w-3 rounded-full border-2 border-[#0D7A63] bg-white"/>
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#EEF2FA] text-[#4A5BA8]"><Icon name="file" size={15}/></span>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#1A3B34]">Medical document uploaded</p>
                              <p className="truncate text-[10px] text-[#7A9A92]">{file} was added to your medical records.</p>
                            </div>
                          </div>
                          <span className="shrink-0 text-[10px] text-[#8AAAA0]">Uploaded</span>
                        </div>
                        {ocr && !ocr.error && (
                          <div className="relative flex items-center justify-between gap-3 rounded-xl border border-[#EDF3F1] bg-[#F8FAFA] p-3.5">
                            <span className="absolute -left-[27px] h-3 w-3 rounded-full border-2 border-[#0D7A63] bg-white"/>
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#FEF4E5] text-[#D97706]"><Icon name="sparkles" size={15}/></span>
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-[#1A3B34]">AI document analysis completed</p>
                                <p className="truncate text-[10px] text-[#7A9A92]">Important information was extracted from {file}.</p>
                              </div>
                            </div>
                            <span className="shrink-0 text-[10px] text-[#8AAAA0]">Analyzed</span>
                          </div>
                        )}
                      </div>
                    )
                  })}

                  {answers.length === 0 && files.length === 0 && (
                    <p className="text-xs text-[#7A9A92]">No interview responses or documents recorded yet for this visit.</p>
                  )}
                </div>
              </article>

              {/* Card 4: Document Record - Submitted Documents */}
              <article className="rounded-[24px] border border-[#E2EDEA] bg-white p-6 shadow-xs">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#FEF4E5] text-[#D97706]"><Icon name="file" size={18}/></span>
                  <div>
                    <p className="text-[9px] font-bold uppercase tracking-[.14em] text-[#0D7A63]">Document record</p>
                    <h2 className="text-base font-bold text-[#1A3B34]">Submitted Documents</h2>
                  </div>
                </div>
                <div className="mt-4 space-y-2.5">
                  {files.length > 0 ? files.map((file, idx) => {
                    const ocr = ocrResults[file]
                    const isExpanded = expandedSummaryDoc === idx
                    return (
                      <div key={`sub-${file}-${idx}`} className="rounded-xl border border-[#EDF3F1] bg-[#F8FAFA] p-3.5 card-lift">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white border border-[#E2EDEA] text-[#5A7870]"><Icon name="file" size={16}/></span>
                            <div className="min-w-0">
                              <p className="truncate text-xs font-bold text-[#1A3B34]">{file}</p>
                              <p className="text-[10px] text-[#7A9A92]">Medical document uploaded</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {ocr?.extractedText && (
                              <PopOut tip={isExpanded ? 'Collapse extracted OCR text' : 'View the raw text extracted from this document'} tipTitle="OCR Text" placement="left">
                                <button
                                  type="button"
                                  onClick={() => setExpandedSummaryDoc(isExpanded ? null : idx)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#D3E8E1] bg-white px-2.5 py-1 text-[10px] font-bold text-[#0D7A63] hover:bg-[#E8F5F1] transition btn-lifted-secondary"
                                  aria-expanded={isExpanded}
                                >
                                  <Icon name="eye" size={12}/> {isExpanded ? 'Hide OCR' : 'View OCR'}
                                </button>
                              </PopOut>
                            )}
                            <span className="shrink-0 rounded-full bg-[#E0F4EC] px-3 py-1 text-[10px] font-bold text-[#156B4A]">✓ Submitted</span>
                          </div>
                        </div>
                        {isExpanded && ocr?.extractedText && (
                          <pre className="mt-3 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-[#E2EDEA] bg-white p-3 font-mono text-[10px] leading-4 text-[#4A6E65] fade-up">
                            {ocr.extractedText}
                          </pre>
                        )}
                      </div>
                    )
                  }) : (
                    <p className="rounded-xl border border-dashed border-[#D5E4E0] bg-[#F8FAFA] p-4 text-center text-xs text-[#7A9A92]">No documents uploaded for this visit.</p>
                  )}
                </div>
              </article>

              {/* Consent & Doctor Share Panel */}
              <article className="rounded-[24px] border border-[#D3E8E1] bg-[#F2F9F7] p-6 shadow-xs">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-[#0D7A63] border border-[#E2EDEA]"><Icon name="shield" size={18}/></span>
                    <div>
                      <h2 className="text-sm font-bold text-[#1A3B34]">Share with {connectedDoctor?.fullName || 'your doctor'}?</h2>
                      <p className="text-[11px] text-[#5A7870]">Your doctor can view this summary and uploaded records for 7 days. Access expires automatically.</p>
                    </div>
                  </div>
                </div>
                <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-[#C8DCD6] bg-white p-4 card-lift hover:border-[#0D7A63]">
                  <input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} className="mt-0.5 h-4 w-4 accent-[#0D7A63]"/>
                  <span className="text-xs leading-5 text-[#4A6E65]"><strong className="text-[#1A3B34]">I approve sharing this visit</strong> — {connectedDoctor?.fullName || 'the connected doctor'} can view my interview summary and uploaded records for seven days.</span>
                </label>
                {shareError && <div className="mt-3"><Notice type="error">{shareError}</Notice></div>}
                {!connectedDoctor && <p className="mt-3 text-[11px] font-medium text-[#9B2C2C]">Connect to a registered doctor in Step 1 before sharing.</p>}
              </article>

              {/* Evidence-Locked Footer Notice */}
              <div className="flex items-start gap-3 rounded-2xl border border-[#E2EDEA] bg-white/80 p-4 text-[11px] leading-5 text-[#5A7870]">
                <span className="mt-0.5 shrink-0 text-[#D97706]"><Icon name="lock" size={15}/></span>
                <div>
                  <p className="font-bold text-[#1A3B34]">Evidence-Locked Summary</p>
                  <p className="mt-0.5">This summary only uses information provided by you or extracted from your uploaded documents. Information that was not provided is marked as &ldquo;Not documented&rdquo;. MedZyra does not replace your doctor&apos;s clinical judgment.</p>
                </div>
              </div>

              {/* Bottom Action Row */}
              <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                <ActionButton secondary onClick={() => setScreen('recommendation')} tip="Return to specialist care guidance" tipTitle="Back">
                  &larr; Back
                </ActionButton>
                <p className="font-serif italic text-sm font-semibold text-[#0D7A63]">Your health matters.</p>
                <ActionButton disabled={!consent || !connectedDoctor || !interviewSession?.interviewId || isPending} onClick={grantAccess} tip="Share your approved summary and join your doctor's queue" tipTitle="Share & Check-in">
                  {isPending ? 'Sharing securely…' : 'Continue to Consultation'} {!isPending && <Icon name="arrow" size={16}/>}
                </ActionButton>
              </div>
            </section>
          )
        })()}

        {screen === 'complete' && (
          <section className="mx-auto max-w-2xl py-6 text-center fade-up">
            <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-[#E0F4EC] text-[#0D7A63] shadow-[0_0_0_14px_#F2F9F7] badge-pop"><Icon name="check" size={34}/></span>
            <p className="mt-8 text-[10px] font-bold uppercase tracking-[.16em] text-[#0D7A63]">Visit shared</p>
            <h1 className="mt-3 text-4xl font-bold tracking-[-0.045em] text-[#1A3B34]">Your information is with {connectedDoctor?.fullName || 'your doctor'}</h1>
            <p className="mx-auto mt-4 max-w-lg text-sm leading-6 text-[#5A7870]">{shareNotice || 'Your approved visit information is available to this doctor for seven days.'}</p>
            {(patientQueue?.queueNumber || queueNumber) && (
              <div className={`mx-auto mt-7 w-fit rounded-2xl border px-9 py-6 shadow-xs ${patientQueue?.isYourTurn ? 'border-[#72C9AE] bg-[#E0F4EC]' : 'border-[#D3E8E1] bg-white'}`} aria-live="polite">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#5A7870]">{patientQueue?.isYourTurn ? 'It’s your turn' : 'Your queue number'}</p>
                <p className="mt-1.5 text-4xl font-bold text-[#0D7A63]">#{patientQueue?.queueNumber || queueNumber}</p>
                <p className="mt-2 text-[11px] text-[#5A7870]">{patientQueue?.isYourTurn ? 'The doctor has started your consultation.' : patientQueue?.status === 'completed' ? 'Consultation complete.' : `Waiting for ${patientQueue?.doctorName || connectedDoctor?.fullName || 'your doctor'}. This status refreshes automatically.`}</p>
              </div>
            )}
            <div className="mt-8 flex justify-center"><ActionButton onClick={() => { setTimelineSummary(null); setTimelineEvents([]); setScreen('dashboard') }} tip="Go back to your personal health workspace" tipTitle="Dashboard">Return to dashboard</ActionButton></div>
          </section>
        )}

      </div>
    </main>
  )
}
