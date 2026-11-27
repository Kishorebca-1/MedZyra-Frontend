import { useEffect, useRef, useState } from 'react'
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
}

function Icon({ name, size = 20 }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}

const steps = [
  { key: 'scan', label: 'Doctor' },
  { key: 'interview', label: 'Interview' },
  { key: 'documents', label: 'Records' },
  { key: 'ocr', label: 'OCR' },
  { key: 'recommendation', label: 'Guidance' },
  { key: 'summary', label: 'Consent' },
]

function Brand({ dark = false }) {
  return (
    <button type="button" className="flex items-center gap-3" onClick={() => window.location.reload()}>
      <span className={`grid h-10 w-10 place-items-center rounded-xl ${dark ? 'bg-white text-[#0c765f]' : 'bg-[#0c765f] text-white'}`}><Icon name="heart" size={22}/></span>
      <span className={`text-xl font-bold tracking-[-.04em] ${dark ? 'text-white' : 'text-[#173f35]'}`}>medzyra</span>
    </button>
  )
}

function FlowHeader({ current, onBack }) {
  const index = Math.max(0, steps.findIndex(step => step.key === current))
  return (
    <header className="border-b border-[#e5ece9] bg-white px-5 py-4">
      <div className="mx-auto flex max-w-6xl items-center gap-4">
        <button type="button" onClick={onBack} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[#dfe8e5] text-[#48665e] hover:bg-[#f4f8f6]" aria-label="Go back"><Icon name="back"/></button>
        <div className="hidden min-w-0 flex-1 items-center sm:flex">
          {steps.map((step, stepIndex) => (
            <div className="flex flex-1 items-center" key={step.key}>
              <div className="flex flex-col items-center gap-1.5">
                <span className={`grid h-7 w-7 place-items-center rounded-full text-[10px] font-bold ${stepIndex <= index ? 'bg-[#0c765f] text-white' : 'bg-[#eef3f1] text-[#879b95]'}`}>{stepIndex < index ? <Icon name="check" size={13}/> : stepIndex + 1}</span>
                <span className={`text-[9px] font-semibold ${stepIndex <= index ? 'text-[#285b4f]' : 'text-[#9caaa6]'}`}>{step.label}</span>
              </div>
              {stepIndex < steps.length - 1 && <span className={`mx-2 mb-5 h-px flex-1 ${stepIndex < index ? 'bg-[#4eaa91]' : 'bg-[#dfe7e4]'}`}/>}
            </div>
          ))}
        </div>
        <div className="ml-auto sm:ml-0"><Brand/></div>
      </div>
    </header>
  )
}

function ActionButton({ children, onClick, disabled = false, secondary = false }) {
  return (
    <button type="button" disabled={disabled} onClick={onClick} className={`inline-flex h-12 items-center justify-center gap-2 rounded-xl px-6 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${secondary ? 'border border-[#d5e1dd] bg-white text-[#285b4f] hover:bg-[#f4f8f6]' : 'bg-[#0c765f] text-white shadow-[0_10px_28px_rgba(12,118,95,.18)] hover:-translate-y-0.5 hover:bg-[#095f4d]'}`}>
      {children}
    </button>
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
  const [consent, setConsent] = useState(false)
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
            const result = await loginWithGoogle(response?.credential, authRole)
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
          nextResults[file.name] = await uploadAndAnalyzeDocument(file)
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
          const res = await sendPatientOtp(identifier)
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
      <main className="min-h-screen overflow-hidden bg-[#f7faf8] text-[#173f35]">
        <nav className="mx-auto flex max-w-7xl items-center px-6 py-6 lg:px-10">
          <Brand/>
          <div className="ml-auto hidden items-center gap-8 text-xs font-semibold text-[#607b74] md:flex">
            <a href="#how-it-works" className="hover:text-[#0c765f]">How it works</a>
            <span className="inline-flex items-center gap-2"><Icon name="shield" size={16}/> Private by design</span>
          </div>
          <button type="button" onClick={() => setScreen('role')} className="ml-6 rounded-xl bg-[#0c765f] px-5 py-3 text-xs font-bold text-white">Get started</button>
        </nav>

        <section className="relative mx-auto grid max-w-7xl items-center gap-12 px-6 pb-24 pt-12 lg:grid-cols-[1.08fr_.92fr] lg:px-10 lg:pt-20">
          <div className="relative z-10">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#cfe3dc] bg-white px-3 py-2 text-[10px] font-bold uppercase tracking-[.13em] text-[#347866]"><span className="h-1.5 w-1.5 rounded-full bg-[#42b38f]"/> One connected care journey</div>
            <h1 className="max-w-2xl text-[40px] font-semibold leading-[1.04] tracking-[-.055em] text-[#143f35] sm:text-[52px] lg:text-[58px] xl:text-[64px]">Less paperwork.<br/><span className="font-serif font-normal italic text-[#0c765f]">More meaningful care.</span></h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-[#648079]">Check in with your doctor’s QR code, prepare your health story, and share a clear summary—only when you choose.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ActionButton onClick={() => setScreen('role')}>Start your journey <Icon name="arrow" size={18}/></ActionButton>
              <ActionButton secondary onClick={() => document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' })}>See how it works</ActionButton>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-[11px] font-semibold text-[#769089]">
              <span className="inline-flex items-center gap-2"><Icon name="lock" size={14}/> Patient-controlled access</span>
              <span className="inline-flex items-center gap-2"><Icon name="sparkles" size={14}/> AI-assisted, never a diagnosis</span>
            </div>
          </div>

          <div className="relative min-h-[500px]">
            <div className="absolute inset-4 rounded-[42px] bg-[#dcefe8] blur-3xl"/>
            <div className="relative ml-auto max-w-[520px] rounded-[32px] border border-white/60 bg-[#123e34] p-7 text-white shadow-[0_35px_80px_rgba(22,65,55,.22)]">
              <div className="flex items-center justify-between"><span className="text-xs font-semibold text-[#b9d9cf]">Today’s care journey</span><span className="rounded-full bg-white/10 px-3 py-1 text-[9px] font-bold text-[#8ce0c4]">PRIVATE</span></div>
              <div className="mt-8 space-y-3">
                {[
                  ['01', 'Scan your doctor’s QR', 'Start the right visit instantly'],
                  ['02', 'Tell your health story', 'A guided, safe interview'],
                  ['03', 'Add previous records', 'OCR organizes your documents'],
                  ['04', 'Review and give access', 'You stay in control'],
                ].map((item, index) => (
                  <div key={item[0]} className={`flex items-center gap-4 rounded-2xl border p-4 ${index === 0 ? 'border-[#4da88e] bg-white/10' : 'border-white/10 bg-white/[.04]'}`}>
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/10 text-xs font-bold text-[#7dd5b9]">{item[0]}</span>
                    <div><p className="text-sm font-bold">{item[1]}</p><p className="mt-1 text-[10px] text-[#a9c8bf]">{item[2]}</p></div>
                    {index === 0 && <span className="ml-auto text-[#7dd5b9]"><Icon name="scan"/></span>}
                  </div>
                ))}
              </div>
              <div className="mt-6 flex items-center gap-3 rounded-2xl bg-[#f5eee3] p-4 text-[#694e34]">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-white"><Icon name="shield" size={18}/></span>
                <p className="text-[10px] leading-4"><strong className="block text-[11px]">Nothing is shared automatically.</strong>You approve the final summary before your doctor can view it.</p>
              </div>
            </div>
          </div>
        </section>

        <section id="how-it-works" className="border-t border-[#e3ece9] bg-white px-6 py-16">
          <div className="mx-auto max-w-6xl">
            <p className="text-center text-[10px] font-bold uppercase tracking-[.16em] text-[#5f8177]">Designed around the consultation</p>
            <h2 className="mx-auto mt-3 max-w-xl text-center text-3xl font-semibold tracking-[-.04em] text-[#173f35]">From arrival to informed conversation</h2>
            <div className="mt-10 grid gap-4 md:grid-cols-3">
              {[['scan','Check in','Scan the doctor’s personal QR to connect your visit.'],['sparkles','Prepare','Answer guided questions and organize past records.'],['shield','Choose what to share','Approve a concise summary with seven-day access.']].map(([icon,title,copy], index) => (
                <div key={title} className="rounded-2xl border border-[#e1eae7] bg-[#f9fbfa] p-6"><div className="mb-5 flex items-center justify-between"><span className="grid h-11 w-11 place-items-center rounded-xl bg-[#e1f2ec] text-[#0c765f]"><Icon name={icon}/></span><span className="text-xs font-bold text-[#b4c1bd]">0{index + 1}</span></div><h3 className="text-base font-bold">{title}</h3><p className="mt-2 text-xs leading-5 text-[#718b84]">{copy}</p></div>
              ))}
            </div>
          </div>
        </section>
      </main>
    )
  }

  if (screen === 'role') {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f4f8f6] p-6">
        <div className="w-full max-w-4xl">
          <div className="text-center"><Brand/><p className="mt-10 text-[10px] font-bold uppercase tracking-[.16em] text-[#759088]">Welcome to MedZyra</p><h1 className="mt-3 text-4xl font-semibold tracking-[-.045em] text-[#173f35]">How are you joining today?</h1><p className="mt-3 text-sm text-[#759088]">Choose your role to continue to the right workspace.</p></div>
          <div className="mt-10 grid gap-5 md:grid-cols-2">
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
            }} className="group rounded-[24px] border-2 border-transparent bg-white p-8 text-left shadow-[0_15px_45px_rgba(25,65,55,.08)] transition hover:-translate-y-1 hover:border-[#70bba6]">
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[#e2f2ed] text-[#0c765f]"><Icon name="patient" size={27}/></span><h2 className="mt-7 text-2xl font-bold tracking-[-.03em]">I’m a patient</h2><p className="mt-2 text-sm leading-6 text-[#748b85]">Scan your doctor’s QR, prepare for your visit, and choose what information to share.</p><span className="mt-7 inline-flex items-center gap-2 text-xs font-bold text-[#0c765f]">Continue as patient <Icon name="arrow" size={16}/></span>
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
            }} className="group rounded-[24px] border-2 border-transparent bg-[#163f35] p-8 text-left text-white shadow-[0_15px_45px_rgba(25,65,55,.12)] transition hover:-translate-y-1 hover:border-[#70bba6]">
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white/10 text-[#8ad8bf]"><Icon name="doctor" size={27}/></span><h2 className="mt-7 text-2xl font-bold tracking-[-.03em]">I’m a doctor</h2><p className="mt-2 text-sm leading-6 text-[#b8d0c9]">Display your check-in QR and review only the patient summaries shared with you.</p><span className="mt-7 inline-flex items-center gap-2 text-xs font-bold text-[#8ad8bf]">Open doctor workspace <Icon name="arrow" size={16}/></span>
            </button>
          </div>
          <button type="button" onClick={() => setScreen('landing')} className="mx-auto mt-8 flex items-center gap-1 text-xs font-semibold text-[#718880]"><Icon name="back" size={15}/> Back to home</button>
        </div>
      </main>
    )
  }

  if (screen === 'auth') {
    const isDoctorAuth = authRole === 'doctor'
    return (
      <main className="grid min-h-screen bg-[#f4f8f6] lg:grid-cols-[.9fr_1.1fr]">
        <section className="relative hidden overflow-hidden bg-[#123e34] p-12 text-white lg:flex lg:flex-col">
          <Brand dark/>
          <div className="my-auto max-w-md">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white/10 text-[#83d6bc]"><Icon name={isDoctorAuth ? 'doctor' : 'shield'} size={27}/></span>
            <h1 className="mt-8 text-4xl font-semibold leading-tight tracking-[-.045em]">
              {isDoctorAuth ? <>Focused consultations,<br/><span className="font-serif font-normal italic text-[#91d9c3]">prepared before arrival.</span></> : <>Your health journey,<br/><span className="font-serif font-normal italic text-[#91d9c3]">protected at every step.</span></>}
            </h1>
            <p className="mt-5 text-sm leading-6 text-[#b6d0c8]">
              {isDoctorAuth
                ? 'Sign in to display your personal check-in QR and review visits patients have shared with you.'
                : 'Sign in before connecting to a doctor. Your interview, records, and sharing permissions stay tied to your private account.'}
            </p>
            <div className="mt-8 space-y-3">
              {(isDoctorAuth
                ? ['Unique check-in QR for your consultation room', 'Only patient-consented summaries are visible', 'Verified medical license & specialty profile']
                : ['Medical records remain private by default', 'You approve every doctor access grant', 'Access expires automatically after 7 days']
              ).map(item => <div key={item} className="flex items-center gap-3 text-[11px] font-semibold text-[#c8ddd7]"><span className="grid h-5 w-5 place-items-center rounded-full bg-white/10 text-[#7cd0b6]"><Icon name="check" size={12}/></span>{item}</div>)}
            </div>
          </div>
          <p className="text-[9px] text-white/40">{isDoctorAuth ? 'MedZyra Doctor Portal · Verified clinician sessions.' : 'MedZyra uses secure, isolated patient sessions.'}</p>
        </section>

        <section className="flex items-center justify-center p-6 sm:p-10">
          <div className="w-full max-w-md">
            <div className="flex items-center justify-between lg:hidden"><Brand/><button type="button" onClick={() => setScreen('role')} className="text-xs font-bold text-[#718880]">Back</button></div>
            <button type="button" onClick={() => setScreen('role')} className="mb-9 hidden items-center gap-1 text-xs font-bold text-[#718880] lg:flex"><Icon name="back" size={15}/> Back to role selection</button>
            <p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#4a836f]">{authMode === 'login' ? (isDoctorAuth ? 'Doctor portal' : 'Welcome back') : (isDoctorAuth ? 'Doctor registration' : 'Patient registration')}</p>
            <h2 className="mt-3 text-3xl font-bold tracking-[-.04em]">{authMode === 'login' ? (isDoctorAuth ? 'Sign in to doctor workspace' : 'Sign in to your account') : (isDoctorAuth ? 'Create your doctor account' : 'Create your patient account')}</h2>
            <p className="mt-2 text-xs leading-5 text-[#748b84]">{authMode === 'login' ? (isDoctorAuth ? 'Access your OPD queue and check-in QR.' : 'Continue to your private health dashboard.') : (isDoctorAuth ? 'Register with your clinical credentials to receive patient check-ins.' : 'Create one secure account for records, interviews, and consent.')}</p>

            <div className="mt-7 flex rounded-xl bg-[#e9efed] p-1">
              <button type="button" onClick={() => { setAuthMode('login'); setLoginMethod('password'); setAuthError(''); setAuthNotice(''); setOtpSent(false) }} className={`h-10 flex-1 rounded-lg text-xs font-bold transition ${authMode === 'login' ? 'bg-white text-[#17483d] shadow-sm' : 'text-[#718780]'}`}>Log in</button>
              <button type="button" onClick={() => { setAuthMode('create'); setAuthError(''); setAuthNotice(''); setOtpSent(false) }} className={`h-10 flex-1 rounded-lg text-xs font-bold transition ${authMode === 'create' ? 'bg-white text-[#17483d] shadow-sm' : 'text-[#718780]'}`}>Create account</button>
            </div>

            <form onSubmit={submitAuth} className="mt-6 space-y-4">
              {authMode === 'login' ? (
                loginMethod === 'password' ? (
                  <>
                    <label className="block"><span className="mb-2 block text-[10px] font-bold text-[#4b675f]">Email address</span><input name="email" type="email" autoComplete="email" required className="h-12 w-full rounded-xl border border-[#d6e1dd] bg-white px-4 text-sm outline-none focus:border-[#65a994]" placeholder="you@example.com"/></label>
                    <label className="block"><span className="mb-2 block text-[10px] font-bold text-[#4b675f]">Password</span><input name="password" type="password" autoComplete="current-password" required minLength={8} className="h-12 w-full rounded-xl border border-[#d6e1dd] bg-white px-4 text-sm outline-none focus:border-[#65a994]" placeholder="At least 8 characters"/></label>
                    <div className="flex items-center justify-between text-[11px] font-bold text-[#0c765f]">
                      <button type="button" onClick={() => { setLoginMethod('otp'); setAuthError(''); setAuthNotice(''); setOtpSent(false) }} className="hover:underline">Use OTP instead</button>
                      <button type="button" onClick={() => { setLoginMethod('forgot'); setAuthError(''); setAuthNotice('') }} className="hover:underline">Forgot password?</button>
                    </div>
                  </>
                ) : loginMethod === 'forgot' ? (
                  <>
                    <label className="block"><span className="mb-2 block text-[10px] font-bold text-[#4b675f]">Account email address</span><input name="email" type="email" autoComplete="email" required className="h-12 w-full rounded-xl border border-[#d6e1dd] bg-white px-4 text-sm outline-none focus:border-[#65a994]" placeholder="you@example.com"/></label>
                    <button type="button" onClick={() => { setLoginMethod('password'); setAuthError(''); setAuthNotice('') }} className="text-[11px] font-bold text-[#0c765f] hover:underline">Back to password login</button>
                  </>
                ) : (
                  <>
                    <label className="block">
                      <span className="mb-2 block text-[10px] font-bold text-[#4b675f]">Email or phone (+country code)</span>
                      <input
                        name="identifier"
                        type="text"
                        autoComplete="email"
                        required
                        disabled={otpSent}
                        value={otpSent ? authIdentifier : undefined}
                        className="h-12 w-full rounded-xl border border-[#d6e1dd] bg-white px-4 text-sm outline-none focus:border-[#65a994] disabled:bg-[#f2f6f4]"
                        placeholder="you@example.com or +14155552671"
                      />
                    </label>
                    {otpSent && (
                      <label className="block">
                        <span className="mb-2 block text-[10px] font-bold text-[#4b675f]">6-digit OTP</span>
                        <input
                          name="otp"
                          type="text"
                          inputMode="numeric"
                          required
                          minLength={4}
                          maxLength={8}
                          className="h-12 w-full rounded-xl border border-[#d6e1dd] bg-white px-4 text-sm tracking-widest outline-none focus:border-[#65a994]"
                          placeholder="Enter OTP code"
                        />
                      </label>
                    )}
                    <div className="flex items-center justify-between text-[11px] font-bold text-[#0c765f]">
                      <button type="button" onClick={() => { setLoginMethod('password'); setAuthError(''); setAuthNotice(''); setOtpSent(false) }} className="hover:underline">Use password instead</button>
                      {otpSent && <button type="button" onClick={() => { setOtpSent(false); setAuthError(''); setAuthNotice('') }} className="hover:underline">Change email/phone</button>}
                    </div>
                  </>
                )
              ) : (
                <>
                  <label className="block"><span className="mb-2 block text-[10px] font-bold text-[#4b675f]">Full name</span><input name="fullName" autoComplete="name" required minLength={2} className="h-12 w-full rounded-xl border border-[#d6e1dd] bg-white px-4 text-sm outline-none focus:border-[#65a994]" placeholder={isDoctorAuth ? 'Dr. Your Name' : 'Your full name'}/></label>
                  {isDoctorAuth && (
                    <>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="block">
                          <span className="mb-2 block text-[10px] font-bold text-[#4b675f]">Medical specialty</span>
                          <select name="specialty" required className="h-12 w-full rounded-xl border border-[#d6e1dd] bg-white px-3 text-sm outline-none focus:border-[#65a994]">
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
                          <span className="mb-2 block text-[10px] font-bold text-[#4b675f]">License / Reg. number</span>
                          <input name="licenseNumber" required className="h-12 w-full rounded-xl border border-[#d6e1dd] bg-white px-4 text-sm outline-none focus:border-[#65a994]" placeholder="e.g. MED-20481"/>
                        </label>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="block">
                          <span className="mb-2 block text-[10px] font-bold text-[#4b675f]">Hospital / Clinic name</span>
                          <input name="clinicName" required className="h-12 w-full rounded-xl border border-[#d6e1dd] bg-white px-4 text-sm outline-none focus:border-[#65a994]" placeholder="MedCare Hospital"/>
                        </label>
                        <label className="block">
                          <span className="mb-2 block text-[10px] font-bold text-[#4b675f]">Consultation room</span>
                          <input name="roomNumber" className="h-12 w-full rounded-xl border border-[#d6e1dd] bg-white px-4 text-sm outline-none focus:border-[#65a994]" placeholder="e.g. Room 4"/>
                        </label>
                      </div>
                    </>
                  )}
                  <label className="block"><span className="mb-2 block text-[10px] font-bold text-[#4b675f]">Email address</span><input name="email" type="email" autoComplete="email" required className="h-12 w-full rounded-xl border border-[#d6e1dd] bg-white px-4 text-sm outline-none focus:border-[#65a994]" placeholder="you@example.com"/></label>
                  <label className="block"><span className="mb-2 block text-[10px] font-bold text-[#4b675f]">Password</span><input name="password" type="password" autoComplete="new-password" required minLength={8} className="h-12 w-full rounded-xl border border-[#d6e1dd] bg-white px-4 text-sm outline-none focus:border-[#65a994]" placeholder="At least 8 characters"/></label>
                  <label className="block"><span className="mb-2 block text-[10px] font-bold text-[#4b675f]">Confirm password</span><input name="confirmPassword" type="password" autoComplete="new-password" required minLength={8} className="h-12 w-full rounded-xl border border-[#d6e1dd] bg-white px-4 text-sm outline-none focus:border-[#65a994]" placeholder="Repeat your password"/></label>
                </>
              )}
              {authNotice && <p className="rounded-xl border border-[#cbe6dc] bg-[#edf8f4] px-4 py-3 text-[10px] font-semibold text-[#1f6b56]">{authNotice}</p>}
              {authError && <p role="alert" className="rounded-xl border border-[#efcfc5] bg-[#fff3ef] px-4 py-3 text-[10px] font-semibold text-[#a34e38]">{authError}</p>}
              <button type="submit" disabled={isPending} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0c765f] text-xs font-bold text-white shadow-[0_10px_28px_rgba(12,118,95,.18)] disabled:opacity-60">
                {isPending ? 'Please wait…' : authMode === 'login' ? (loginMethod === 'password' ? 'Log in securely' : loginMethod === 'forgot' ? 'Send reset link' : otpSent ? 'Verify & log in' : 'Send OTP') : 'Create account'} {!isPending && <Icon name="arrow" size={16}/>}
              </button>
            </form>

            <div className="my-5 flex items-center gap-3">
              <span className="h-px flex-1 bg-[#dce5e2]" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#879b95]">or</span>
              <span className="h-px flex-1 bg-[#dce5e2]" />
            </div>

            {googleClientId ? (
              <div className="w-full">
                <div ref={googleButtonRef} className={`flex w-full items-center justify-center ${googleReady ? 'min-h-[44px]' : 'h-0 overflow-hidden'}`} />
                {!googleReady && (
                  <button type="button" disabled className="flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-[#d6e1dd] bg-white text-xs font-bold text-[#2b4d44] opacity-70">
                    Loading Google Sign-In…
                  </button>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAuthError('Google sign-in is not configured yet. Add GOOGLE_CLIENT_ID in server/.env (or VITE_GOOGLE_CLIENT_ID).')}
                className="flex h-12 w-full items-center justify-center gap-2.5 rounded-xl border border-[#d6e1dd] bg-white text-xs font-bold text-[#173f35] transition hover:bg-[#f6faf8]"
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
            <p className="mt-5 text-center text-[9px] leading-4 text-[#83968f]"><Icon name="lock" size={12}/> Your patient login is separate from the MedZyra administrator system.</p>
          </div>
        </section>
      </main>
    )
  }

  if (screen === 'dashboard' && authUser) {
    const firstName = authUser.fullName.split(' ')[0]
    return (
      <main className="min-h-screen bg-[#f4f8f6] text-[#183e35]">
        <header className="flex h-20 items-center border-b border-[#dfe8e5] bg-white px-5 lg:px-10"><Brand/><span className="ml-4 hidden rounded-md bg-[#e5f3ee] px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-[#0c765f] sm:block">Patient dashboard</span><div className="ml-auto flex items-center gap-3"><div className="hidden text-right sm:block"><p className="text-[10px] font-bold">{authUser.fullName}</p><p className="text-[8px] text-[#82958f]">{authUser.email}</p></div><span className="grid h-9 w-9 place-items-center rounded-full bg-[#17483d] text-[10px] font-bold text-white">{authUser.fullName.split(' ').map(part => part[0]).slice(0,2).join('').toUpperCase()}</span><button type="button" disabled={isPending} onClick={signOut} className="text-[10px] font-bold text-[#758b84]">Log out</button></div></header>
        <div className="mx-auto max-w-6xl px-5 py-9 lg:px-8">
          <div><p className="text-[10px] font-bold uppercase tracking-[.14em] text-[#568172]">Your health workspace</p><h1 className="mt-2 text-3xl font-bold tracking-[-.04em]">Good to see you, {firstName}</h1><p className="mt-2 text-xs text-[#758b84]">Start a new doctor check-in or review your private health activity.</p></div>
          {(patientQueue || queueStatusLoading || queueStatusError) && <section className={`mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5 ${patientQueue?.isYourTurn ? 'border-[#86c7ac] bg-[#e8f7ef]' : patientQueue?.status === 'completed' ? 'border-[#dfe8e5] bg-white' : 'border-[#c9e2d8] bg-[#eff8f4]'}`} aria-live="polite"><div><p className="text-[9px] font-bold uppercase tracking-wider text-[#568172]">{patientQueue ? `Consultation queue · ${patientQueue.doctorName}` : 'Consultation queue'}</p><p className="mt-1 text-sm font-bold">{queueStatusError ? `Queue status unavailable: ${queueStatusError}` : queueStatusLoading && !patientQueue ? 'Loading your queue status…' : patientQueue?.isYourTurn ? 'It’s your turn. The doctor has started your consultation.' : patientQueue?.status === 'completed' ? 'Your consultation has ended.' : `You are #${patientQueue?.queueNumber} in the queue. We’ll update this when it’s your turn.`}</p></div>{patientQueue?.queueNumber && <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white text-xl font-bold text-[#0c765f]">#{patientQueue.queueNumber}</span>}</section>}
          <section className="mt-8 overflow-hidden rounded-[28px] bg-[#153f35] text-white shadow-[0_20px_55px_rgba(21,63,53,.15)]">
            <div className="grid items-center md:grid-cols-[1.25fr_.75fr]">
              <div className="p-7 sm:p-9"><span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-[9px] font-bold uppercase tracking-wider text-[#92d8c2]"><Icon name="scan" size={13}/> New consultation</span><h2 className="mt-5 text-3xl font-bold tracking-[-.04em]">Ready to check in<br/>with your doctor?</h2><p className="mt-3 max-w-lg text-xs leading-5 text-[#b5cec7]">Scan the doctor’s QR code to connect your visit and prepare your records.</p><button type="button" onClick={() => { setConnectedDoctor(null); setDoctorCode(''); setDoctorConnectError(''); setInterviewSession(null); setInterviewAssessment(null); setInterviewError(''); setAnswers([]); setFiles([]); setUploadedFileObjects([]); setOcrResults({}); setConsent(false); setShareNotice(''); setShareError(''); setScreen('scan') }} className="mt-6 inline-flex h-12 items-center gap-2 rounded-xl bg-white px-5 text-xs font-bold text-[#17483d]"><Icon name="scan" size={17}/> Scan doctor QR</button></div>
              <div className="relative hidden h-full min-h-72 place-items-center overflow-hidden bg-[#1c5144] md:grid"><div className="absolute h-60 w-60 rounded-full border border-white/10"/><div className="absolute h-40 w-40 rounded-full border border-white/15"/><span className="relative grid h-24 w-24 place-items-center rounded-[28px] border border-white/15 bg-white/10 text-[#85d5bc]"><Icon name="qr" size={42}/></span></div>
            </div>
          </section>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {[
              ['file', 'Medical records', `${timelineSummary?.documentCount || 0} documents`, 'Your uploaded records'],
              ['sparkles', 'Health interviews', `${timelineSummary?.interviewCount || 0} saved`, 'Your private responses'],
              ['shield', 'Latest activity', timelineSummary?.latestActivityAt ? new Date(timelineSummary.latestActivityAt).toLocaleDateString() : 'None yet', 'Account data only'],
            ].map(([icon,title,value,copy]) => <button type="button" key={title} className="rounded-2xl border border-[#dfe8e5] bg-white p-5 text-left"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[#e5f2ed] text-[#0c765f]"><Icon name={icon} size={18}/></span><p className="mt-4 text-xs font-bold">{title}</p><p className="mt-2 text-xl font-bold tracking-[-.03em]">{value}</p><p className="mt-1 text-[9px] text-[#82958f]">{copy}</p></button>)}
          </div>
          <section className="mt-6 rounded-2xl border border-[#dfe8e5] bg-white p-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-sm font-bold">Recent activity</h2><p className="mt-1 text-[9px] text-[#82958f]">Your saved interview and uploaded records</p></div><span className="inline-flex items-center gap-1.5 rounded-full bg-[#e8f4f0] px-3 py-1.5 text-[9px] font-bold text-[#277960]"><Icon name="shield" size={12}/> Private by default</span></div><div className="mt-5 space-y-2">{timelineEvents.slice(0, 5).map((item) => <div key={item.id} className="flex items-center gap-3 rounded-xl bg-[#f6f9f8] p-4"><Icon name={item.type === 'document' ? 'file' : 'sparkles'} size={17}/><div className="min-w-0 flex-1"><p className="truncate text-[10px] font-bold">{item.title}: {item.preview || item.status}</p><p className="mt-1 text-[9px] text-[#82958f]">{new Date(item.occurredAt).toLocaleString()}</p></div></div>)}{timelineEvents.length === 0 && <p className="rounded-xl bg-[#f6f9f8] p-4 text-xs text-[#82958f]">No account activity yet.</p>}</div></section>
        </div>
      </main>
    )
  }

  const previousScreen = {
    scan: 'dashboard', interview: 'scan', documents: 'interview', ocr: 'documents',
    recommendation: 'ocr', summary: 'recommendation', complete: 'landing',
  }

  return (
    <main className="min-h-screen bg-[#f6f9f7] text-[#183e35]">
      <FlowHeader current={screen} onBack={() => setScreen(previousScreen[screen] ?? 'role')}/>
      <div className="mx-auto max-w-4xl px-5 py-10 sm:py-14">
        {screen === 'scan' && (
          <section>
            <div className="text-center"><p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#4a836f]">Step 1 · Connect your visit</p><h1 className="mt-3 text-3xl font-bold tracking-[-.04em]">Scan your doctor’s QR code</h1><p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-[#748b84]">Every verified doctor has a unique code. Scanning it connects this intake directly to the right physician.</p></div>
            <div className="mx-auto mt-9 max-w-xl rounded-[26px] border border-[#dce7e3] bg-white p-6 shadow-[0_18px_50px_rgba(27,65,55,.07)]">
              {!connectedDoctor ? <>
                <input ref={qrImageInput} type="file" accept="image/*" className="hidden" onChange={readDoctorQrImage}/>
                <div className="relative overflow-hidden rounded-2xl bg-[#102f28]">
                  <video ref={scannerVideoRef} className="h-64 w-full object-cover" muted playsInline />
                  <div className="pointer-events-none absolute inset-6 rounded-[20px] border-2 border-white/50"/><div className="scan-corners"/>
                </div>
                <div className="mt-4 flex flex-wrap justify-center gap-3"><ActionButton disabled={doctorConnectBusy || qrImageBusy} onClick={() => { if (scannerActive) { scannerControlsRef.current?.stop(); scannerControlsRef.current = null; setScannerActive(false) } else startQrScanner() }}><Icon name="scan" size={17}/> {doctorConnectBusy ? 'Checking code…' : scannerActive ? 'Stop camera' : 'Scan with camera'}</ActionButton><ActionButton secondary disabled={doctorConnectBusy || qrImageBusy} onClick={() => qrImageInput.current?.click()}>{qrImageBusy ? 'Reading QR image…' : 'Upload QR image'}</ActionButton></div>
                {cameraError && <p role="alert" className="mt-3 rounded-xl bg-[#fff3ef] p-3 text-xs text-[#a34e38]">{cameraError}</p>}
                <div className="my-5 flex items-center gap-3"><span className="h-px flex-1 bg-[#e4eae8]"/><span className="text-[9px] font-bold text-[#9aaba6]">OR ENTER CODE</span><span className="h-px flex-1 bg-[#e4eae8]"/></div>
                <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); connectDoctorFromPayload(doctorCode) }}><input aria-label="Doctor code" value={doctorCode} onChange={(event) => setDoctorCode(event.target.value)} placeholder="Paste your doctor’s code" className="h-11 flex-1 rounded-xl border border-[#d9e4e0] px-4 text-xs outline-none focus:border-[#63a995]"/><button type="submit" disabled={doctorConnectBusy} className="rounded-xl border border-[#c8d9d4] px-4 text-xs font-bold text-[#196653] disabled:opacity-50">Connect</button></form>
                {doctorConnectError && <p role="alert" className="mt-3 text-xs text-[#a34e38]">{doctorConnectError}</p>}
              </> : <>
                <div className="py-4 text-center"><span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[#daf0e8] text-[#0c765f]"><Icon name="check" size={22}/></span><p className="mt-3 text-xs font-bold uppercase tracking-wider text-[#3b806d]">Doctor verified</p></div>
                <div className="flex items-center gap-4 rounded-2xl bg-[#f1f8f5] p-4"><span className="grid h-14 w-14 place-items-center rounded-full bg-[#16483c] text-sm font-bold text-white">{connectedDoctor.fullName.split(' ').map(part => part[0]).slice(0, 2).join('').toUpperCase()}</span><div className="flex-1"><p className="font-bold">{connectedDoctor.fullName}</p><p className="mt-1 text-xs text-[#708981]">{connectedDoctor.doctorProfile?.specialty || 'Doctor'}{connectedDoctor.doctorProfile?.clinicName ? ` · ${connectedDoctor.doctorProfile.clinicName}` : ''}</p><p className="mt-2 inline-flex items-center gap-1 text-[9px] font-bold text-[#298068]"><Icon name="shield" size={12}/> Code matches a registered doctor</p></div></div>
                <div className="mt-5 flex justify-between"><button type="button" onClick={() => setConnectedDoctor(null)} className="text-xs font-bold text-[#718880]">Change doctor</button><ActionButton onClick={() => { setInterviewSession(null); setInterviewAssessment(null); setAnswers([]); setScreen('interview') }}>Begin health interview <Icon name="arrow" size={17}/></ActionButton></div>
              </>}
              <p className="mt-5 flex items-start gap-2 text-[9px] leading-4 text-[#82968f]"><Icon name="lock" size={14}/>Scanning identifies the doctor only. No medical information is shared until you approve the summary.</p>
            </div>
          </section>
        )}

        {screen === 'interview' && (
          <section>
            <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#4a836f]">Step 2 · Guided interview</p><h1 className="mt-2 text-3xl font-bold tracking-[-.04em]">Tell us what’s going on</h1></div><span className="text-xs font-bold text-[#7b908a]">{answers.length} answers saved</span></div>
            <div className="mt-8 overflow-hidden rounded-[26px] border border-[#dce7e3] bg-white shadow-[0_18px_50px_rgba(27,65,55,.07)]">
              <div className="flex items-center gap-3 border-b border-[#e7eeeb] bg-[#f2f8f5] px-6 py-4"><span className="grid h-9 w-9 place-items-center rounded-xl bg-[#dbeee8] text-[#0c765f]"><Icon name="sparkles"/></span><div><p className="text-xs font-bold">MedZyra health assistant</p><p className="text-[9px] text-[#779088]">AI-assisted question · Not a diagnosis</p></div></div>
              <div className="p-6 sm:p-8">
                {interviewError && <p role="alert" className="mb-4 rounded-xl border border-[#efcfc5] bg-[#fff3ef] px-4 py-3 text-xs text-[#a34e38]">{interviewError}</p>}
                {interviewAssessment ? <><h2 className="text-xl font-bold">Interview complete</h2><p className="mt-3 text-sm leading-6 text-[#526e66]">{interviewAssessment.summary}</p></> : interviewSession?.question ? <>
                  <h2 className="text-xl font-bold">{interviewSession.question.text}</h2>
                  <p className="mt-2 text-xs text-[#7b908a]">Your answer is saved privately and used to prepare your visit summary.</p>
                  {interviewSession.question.options?.length > 0 && <div className="mt-6 flex flex-wrap gap-2">{interviewSession.question.options.map(option => <button type="button" key={option} onClick={() => setAnswer(option)} className={`rounded-full border px-4 py-2.5 text-xs font-semibold transition ${answer === option ? 'border-[#0c765f] bg-[#e8f5f1] text-[#0c765f]' : 'border-[#dce5e2] hover:border-[#84b8aa]'}`}>{option}</button>)}</div>}
                  <textarea value={answer} onChange={event => setAnswer(event.target.value)} placeholder="Type your answer…" className="mt-5 min-h-28 w-full resize-none rounded-2xl border border-[#dce5e2] bg-[#fbfcfc] p-4 text-sm outline-none focus:border-[#73ad9d]"/>
                  <div className="mt-5 flex justify-end"><ActionButton disabled={!answer.trim() || interviewBusy} onClick={submitAnswer}>{interviewBusy ? 'Saving answer…' : 'Send answer'} <Icon name="arrow" size={16}/></ActionButton></div>
                </> : <p className="py-8 text-center text-sm text-[#748b84]">Starting your private health interview…</p>}
              </div>
            </div>
            <p className="mx-auto mt-5 max-w-xl text-center text-[10px] leading-4 text-[#82968f]">If you are experiencing severe chest pain, difficulty breathing, or another emergency, seek immediate emergency assistance. This interview does not provide emergency care.</p>
          </section>
        )}

        {screen === 'documents' && (
          <section>
            <div className="text-center"><p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#4a836f]">Step 3 · Previous records</p><h1 className="mt-3 text-3xl font-bold tracking-[-.04em]">Add relevant medical records</h1><p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-[#748b84]">Upload prescriptions, lab reports, or discharge summaries. This is optional, and original files always remain available.</p></div>
            <div className="mt-8 rounded-[26px] border border-[#dce7e3] bg-white p-6 shadow-[0_18px_50px_rgba(27,65,55,.07)]">
              <button type="button" onClick={() => fileInput.current?.click()} className="flex w-full flex-col items-center rounded-2xl border border-dashed border-[#9cc9bc] bg-[#f5faf8] px-6 py-9">
                <span className="grid h-12 w-12 place-items-center rounded-xl bg-[#dfeee9] text-[#0c765f]"><Icon name="upload"/></span><span className="mt-3 text-sm font-bold">Choose record images</span><span className="mt-1 text-[10px] text-[#80958f]">JPG, PNG or WEBP · Up to 10 MB each</span>
              </button>
              <input ref={fileInput} className="hidden" type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={event => {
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
              {documentError && <p role="alert" className="mt-4 rounded-xl bg-[#fff3ef] p-3 text-xs text-[#a34e38]">{documentError}</p>}
              {savedDocuments.length > 0 && <div className="mt-6"><div><h2 className="text-sm font-bold text-[#31594f]">Saved documents</h2><p className="mt-1 text-xs leading-5 text-[#718880]">Saved files are included after you approve sharing. Remove duplicates here; you can upload a file again after removing it.</p></div><div className="mt-3 space-y-2">{savedDocuments.map((document) => <div key={document.id} className="rounded-xl border border-[#e4eae8] bg-[#fbfdfc] p-3 sm:p-4"><div className="flex min-w-0 flex-wrap items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#e8f2ef] text-[#377965]"><Icon name="file" size={17}/></span><div className="min-w-0 flex-1"><p className="break-words text-sm font-semibold">{document.file_name}</p><p className="mt-1 text-xs text-[#82958f]">{document.status} · {document.file_size ? `${(document.file_size / 1024).toFixed(0)} KB` : 'Saved to account'}</p></div><div className="ml-auto flex shrink-0 items-center gap-2"><span className="rounded-full bg-[#e5f3ee] px-2.5 py-1.5 text-[10px] font-bold text-[#277960]">Saved</span><button type="button" onClick={() => { setDocumentToDelete(document); setDocumentError('') }} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[#e8c9c0] px-3 text-xs font-bold text-[#a34e38] hover:bg-[#fff4ef]" aria-label={`Remove ${document.file_name}`}><Icon name="trash" size={15}/>Remove</button></div></div>{documentToDelete?.id === document.id && <div role="alertdialog" aria-label="Confirm document removal" className="mt-3 rounded-xl border border-[#efcfc5] bg-[#fff6f2] p-4"><p className="text-sm font-bold text-[#834433]">Remove this saved document?</p><p className="mt-1 text-xs leading-5 text-[#8d6257]">This permanently deletes the file from your account and removes it from doctors’ access to your records. You can upload it again afterward.</p><div className="mt-3 flex flex-wrap justify-end gap-2"><button type="button" disabled={documentDeleteBusy} onClick={() => setDocumentToDelete(null)} className="min-h-10 rounded-lg border border-[#e4d4cf] px-4 text-xs font-bold text-[#755f58]">Cancel</button><button type="button" disabled={documentDeleteBusy} onClick={confirmRemoveSavedDocument} className="min-h-10 rounded-lg bg-[#a34e38] px-4 text-xs font-bold text-white disabled:opacity-60">{documentDeleteBusy ? 'Removing…' : 'Delete permanently'}</button></div></div>}</div>)}</div></div>}
              {files.length > 0 && <div className="mt-6"><h2 className="text-xs font-bold text-[#4b675f]">Selected for this visit</h2><div className="mt-2 space-y-2">{files.map((file, index) => <div key={`${file}-${index}`} className="flex items-center gap-3 rounded-xl border border-[#e4eae8] p-3"><span className="grid h-9 w-9 place-items-center rounded-lg bg-[#e8f2ef] text-[#377965]"><Icon name="file" size={17}/></span><div className="min-w-0 flex-1"><p className="truncate text-xs font-bold">{file}</p><p className="mt-0.5 text-[9px] text-[#879a94]">Ready for secure upload and OCR</p></div></div>)}</div></div>}
              {files.length === 0 && savedDocuments.length === 0 && <p className="mt-5 text-center text-xs text-[#82958f]">No documents uploaded yet. Upload an image or skip this step.</p>}
              <div className="mt-6 flex flex-wrap justify-end gap-3"><ActionButton secondary onClick={() => { setFiles([]); setUploadedFileObjects([]); setOcrResults({}); setScreen('ocr') }}>Skip for now</ActionButton><ActionButton disabled={files.length === 0 || ocrLoading} onClick={processDocuments}>{ocrLoading ? 'Uploading and reading…' : `Process ${files.length} selected`} {!ocrLoading && <Icon name="arrow" size={16}/>}</ActionButton></div>
            </div>
          </section>
        )}

        {screen === 'ocr' && (
          <section>
            <div className="text-center"><p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#4a836f]">Step 4 · Document intelligence</p><h1 className="mt-3 text-3xl font-bold tracking-[-.04em]">Uploaded record review</h1><p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-[#748b84]">Only your selected uploads are shown here. Machine-extracted text may contain errors, so review it against the original.</p></div>
            <div className="mt-8 grid gap-5 lg:grid-cols-[.82fr_1.18fr]">
              <div className="rounded-[22px] border border-[#dfe8e5] bg-white p-5"><h2 className="text-xs font-bold uppercase tracking-wider text-[#6d857e]">Processed documents</h2><div className="mt-4 space-y-3">{files.map((file, index) => {
                const realOcr = ocrResults[file]
                const previewText = realOcr?.summary || realOcr?.extractedText || realOcr?.error
                return (
                  <div key={`${file}-ocr-${index}`} className="rounded-xl bg-[#f5f8f7] p-3"><div className="flex items-center gap-2"><Icon name="file" size={15}/><p className="min-w-0 flex-1 truncate text-[10px] font-bold">{file}</p><span className={`rounded px-2 py-1 text-[8px] font-bold ${realOcr?.error ? 'bg-[#fff0ed] text-[#a34e38]' : 'bg-[#daf0e8] text-[#277960]'}`}>{realOcr?.error ? 'Failed' : realOcr ? 'Processed' : 'Not processed'}</span></div><p className="mt-2 whitespace-pre-wrap break-words text-[9px] text-[#82958f]">{previewText || 'No OCR result is available for this file.'}</p></div>
                )
              })}{files.length === 0 && <p className="text-xs text-[#82958f]">No documents were uploaded for this visit.</p>}</div><p className="mt-4 flex gap-2 text-[9px] leading-4 text-[#8a9b96]"><Icon name="sparkles" size={14}/>Machine-extracted and unverified. Confirm all values against the original records.</p></div>
              <div className="rounded-[22px] border border-[#bcd8cf] bg-[#eef7f4] p-6"><div className="flex items-center gap-2 text-[#0c765f]"><Icon name="sparkles"/><h2 className="text-sm font-bold">Document summary</h2></div><div className="mt-5 whitespace-pre-wrap break-words text-xs leading-6 text-[#3b5f56]">{files.map((file) => ocrResults[file]?.summary || '').filter(Boolean).join('\n\n') || 'No AI document summary is available. Extracted text is shown with each uploaded record.'}</div><div className="mt-6 flex justify-end"><ActionButton onClick={() => setScreen('recommendation')}>See care guidance <Icon name="arrow" size={16}/></ActionButton></div></div>
            </div>
          </section>
        )}

        {screen === 'recommendation' && (
          <section>
            <div className="text-center"><p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#4a836f]">Step 5 · Care guidance</p><h1 className="mt-3 text-3xl font-bold tracking-[-.04em]">A specialist that may help</h1><p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-[#748b84]">This suggestion helps you find an appropriate professional. It is not a diagnosis or definitive referral.</p></div>
            <div className="mx-auto mt-9 max-w-2xl rounded-[28px] border border-[#bdd9d0] bg-white p-7 shadow-[0_18px_50px_rgba(27,65,55,.07)]">
              <div className="flex flex-wrap items-start gap-5"><span className="grid h-16 w-16 place-items-center rounded-2xl bg-[#dff0ea] text-[#0c765f]"><Icon name="doctor" size={30}/></span><div className="flex-1"><span className="rounded-md bg-[#e7f4ef] px-2 py-1 text-[8px] font-bold uppercase tracking-wider text-[#277960]">AI-assisted guidance</span><h2 className="mt-3 text-2xl font-bold">{interviewAssessment?.recommendedDoctor || 'General Physician'}</h2><p className="mt-2 text-xs leading-5 text-[#6f8780]">{interviewAssessment?.nextStep || 'Discuss your reported symptoms with a qualified healthcare professional.'}</p><p className="mt-2 text-[10px] text-[#82958f]">{interviewAssessment?.disclaimer || 'This summary is not a diagnosis.'}</p></div></div>
              <div className="my-6 h-px bg-[#e3ebe8]"/><div className="rounded-xl bg-[#f6f9f8] p-4"><p className="text-[9px] font-bold uppercase tracking-wider text-[#758b85]">Connected doctor</p><p className="mt-2 text-xs font-bold">{connectedDoctor?.fullName || 'No doctor selected'}</p><p className="mt-1 text-[9px] leading-4 text-[#82958f]">{connectedDoctor?.doctorProfile?.specialty || 'Scan or enter a registered doctor code to connect this visit.'}</p></div>
              <div className="mt-6 flex justify-end"><ActionButton onClick={() => setScreen('summary')}>Prepare final summary <Icon name="arrow" size={16}/></ActionButton></div>
            </div>
          </section>
        )}

        {screen === 'summary' && (
          <section>
            <div className="text-center"><p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#4a836f]">Step 6 · Review and consent</p><h1 className="mt-3 text-3xl font-bold tracking-[-.04em]">Your doctor-ready summary</h1><p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-[#748b84]">Review your saved interview and uploaded records. Nothing is shared until you approve.</p></div>
            <div className="mt-8 grid gap-5 lg:grid-cols-[1.25fr_.75fr]">
              <article className="rounded-[24px] border border-[#dce7e3] bg-white p-6">
                <div className="flex items-start justify-between gap-4 border-b border-[#e7ecea] pb-5"><div><p className="text-lg font-bold">Consultation brief</p><p className="mt-1 text-[10px] text-[#81958e]">{interviewAssessment?.created_at ? `Saved ${new Date(interviewAssessment.created_at).toLocaleString()}` : 'Prepared from this visit'}</p></div><span className="rounded-md bg-[#e8f3f0] px-2 py-1 text-[8px] font-bold text-[#277960]">PATIENT REVIEW</span></div>
                <div className="mt-5 space-y-5 text-xs leading-6 text-[#426159]">
                  <div><p className="summary-label">AI-assisted interview summary</p><p>{interviewAssessment?.summary || 'No completed interview summary is available.'}</p></div>
                  <div><p className="summary-label">Interview responses</p>{answers.length ? <ul className="list-inside list-disc">{answers.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul> : <p>No interview answers saved.</p>}</div>
                  <div><p className="summary-label">Uploaded record summaries</p><p className="whitespace-pre-wrap">{files.map((file) => `${file}: ${ocrResults[file]?.summary || ocrResults[file]?.extractedText || 'No OCR text available.'}`).join('\n\n') || 'No documents uploaded for this visit.'}</p></div>
                  <div className="rounded-xl bg-[#fff8e8] p-3 text-[10px] text-[#795b26]">Machine-extracted text and AI-generated summaries require clinician verification. This is not a diagnosis.</div>
                </div>
                <div className="mt-5 flex flex-wrap gap-2"><span className="source-tag">{answers.length} interview responses</span><span className="source-tag">{files.length} visit uploads</span></div>
              </article>
              <aside className="rounded-[24px] border border-[#bdd7cf] bg-[#eef7f4] p-6">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-white text-[#0c765f]"><Icon name="shield"/></span><h2 className="mt-5 text-lg font-bold">Share with {connectedDoctor?.fullName || 'your doctor'}?</h2><p className="mt-2 text-xs leading-5 text-[#6b837c]">If you approve, this doctor can view your interview summary and uploaded records for seven days.</p>
                <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-[#cee0da] bg-white p-4"><input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} className="mt-0.5 h-4 w-4 accent-[#0c765f]"/><span className="text-[10px] leading-5 text-[#4e6b63]"><strong className="block text-xs text-[#234b41]">I approve sharing this visit</strong>The connected doctor can view the interview summary and my uploaded records for seven days.</span></label>
                <div className="mt-4 space-y-2 text-[9px] text-[#718981]"><p className="flex gap-2"><Icon name="clock" size={13}/>Access expires automatically after 7 days</p><p className="flex gap-2"><Icon name="lock" size={13}/>Only {connectedDoctor?.fullName || 'the connected doctor'} can view this visit</p><p className="flex gap-2"><Icon name="file" size={13}/>Your uploaded records are included in this approval</p></div>
                {shareError && <p role="alert" className="mt-4 text-xs text-[#a34e38]">{shareError}</p>}
                <button type="button" disabled={!consent || !connectedDoctor || !interviewSession?.interviewId || isPending} onClick={grantAccess} className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0c765f] text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-40">{isPending ? 'Sharing securely…' : 'Grant access and check in'} <Icon name="arrow" size={16}/></button>
                {!connectedDoctor && <p className="mt-3 text-[10px] text-[#a34e38]">Connect to a registered doctor before sharing.</p>}
              </aside>
            </div>
          </section>
        )}

        {screen === 'complete' && (
          <section className="mx-auto max-w-2xl text-center">
            <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-[#dff1eb] text-[#0c765f] shadow-[0_0_0_12px_#edf7f4]"><Icon name="check" size={34}/></span>
            <p className="mt-8 text-[10px] font-bold uppercase tracking-[.15em] text-[#4a836f]">Visit shared</p><h1 className="mt-3 text-4xl font-bold tracking-[-.045em]">Your information is with {connectedDoctor?.fullName || 'your doctor'}</h1><p className="mx-auto mt-4 max-w-lg text-sm leading-6 text-[#748b84]">{shareNotice || 'Your approved visit information is available to this doctor for seven days.'}</p>
            {(patientQueue?.queueNumber || queueNumber) && <div className={`mx-auto mt-7 w-fit rounded-2xl border px-8 py-5 ${patientQueue?.isYourTurn ? 'border-[#86c7ac] bg-[#e8f7ef]' : 'border-[#c8dfd7] bg-white'}`} aria-live="polite"><p className="text-[10px] font-bold uppercase tracking-wider text-[#718981]">{patientQueue?.isYourTurn ? 'It’s your turn' : 'Your queue number'}</p><p className="mt-1 text-4xl font-bold text-[#0c765f]">#{patientQueue?.queueNumber || queueNumber}</p><p className="mt-2 text-[10px] text-[#718981]">{patientQueue?.isYourTurn ? 'The doctor has started your consultation.' : patientQueue?.status === 'completed' ? 'Consultation complete.' : `Waiting for ${patientQueue?.doctorName || connectedDoctor?.fullName || 'your doctor'}. This status refreshes automatically.`}</p></div>}
            <div className="mt-7 flex justify-center"><ActionButton onClick={() => { setTimelineSummary(null); setTimelineEvents([]); setScreen('dashboard') }}>Return to dashboard</ActionButton></div>
          </section>
        )}

      </div>
    </main>
  )
}
