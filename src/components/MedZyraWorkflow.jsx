import { useEffect, useRef, useState } from 'react'
import {
  createPatientAccount,
  getGoogleClientId,
  loginPatient,
  loginWithGoogle,
  logoutPatient,
  requestPasswordReset,
  sendPatientOtp,
  verifyPatientOtp,
} from '@/lib/auth-actions'
import {
  fetchPatientTimeline,
  startBackendInterview,
  submitBackendInterviewAnswer,
  uploadAndAnalyzeDocument,
} from '@/lib/api'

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

const qrPattern = [
  1,1,1,1,1,1,1,0,1,0,0,1,1,1,1,1,1,1,
  1,0,0,0,0,0,1,0,0,1,0,1,0,0,0,0,0,1,
  1,0,1,1,1,0,1,1,1,0,1,1,0,1,1,1,0,1,
  1,0,1,1,1,0,1,0,1,1,0,1,0,1,1,1,0,1,
  1,0,1,1,1,0,1,1,0,1,1,1,0,1,1,1,0,1,
  1,0,0,0,0,0,1,0,1,0,0,1,0,0,0,0,0,1,
  1,1,1,1,1,1,1,0,1,0,1,0,1,1,1,1,1,1,
  0,0,0,0,0,0,0,0,1,1,0,1,0,0,0,0,0,0,
  1,0,1,1,0,1,1,1,0,0,1,1,1,0,1,1,0,1,
  0,1,1,0,1,0,0,1,1,1,0,0,1,1,0,0,1,0,
  1,1,0,1,1,1,1,0,0,1,1,0,1,0,1,1,1,1,
  0,0,1,0,0,1,0,1,1,0,1,1,0,1,0,0,1,0,
  1,1,1,1,1,1,1,0,1,1,0,1,1,0,1,1,0,1,
  1,0,0,0,0,0,1,1,0,0,1,0,0,1,0,1,1,0,
  1,0,1,1,1,0,1,0,1,1,1,1,1,0,1,0,1,1,
  1,0,1,1,1,0,1,1,0,0,0,1,0,1,1,1,0,0,
  1,0,0,0,0,0,1,0,1,1,0,0,1,0,0,1,1,1,
  1,1,1,1,1,1,1,1,0,0,1,1,0,1,1,0,1,0,
]

function QRCode({ compact = false }) {
  return (
    <div className={`grid grid-cols-[repeat(18,1fr)] gap-px rounded-xl bg-white p-3 shadow-sm ${compact ? 'h-32 w-32' : 'h-48 w-48'}`} aria-label="Doctor check-in QR code">
      {qrPattern.map((cell, index) => <span key={index} className={cell ? 'bg-[#103c34]' : 'bg-white'} />)}
    </div>
  )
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

const queuePatients = [
  { id: 'aarav', initials: 'AR', name: 'Aarav Rahman', age: 31, token: 'A-047', status: 'priority', wait: '8 min', concern: 'Persistent headache with fatigue for 3 days', consent: true, flags: ['Low Hb flagged', 'OCR uncertainty'] },
  { id: 'ramesh', initials: 'RP', name: 'Ramesh Patel', age: 65, token: 'A-048', status: 'waiting', wait: '22 min', concern: 'Breathlessness on exertion for 2 weeks', consent: true, flags: ['Previous BP 158/96'] },
  { id: 'sana', initials: 'SP', name: 'Sana Patel', age: 28, token: 'A-049', status: 'intake', wait: '—', concern: 'Intake in progress', consent: false, flags: [] },
  { id: 'arjun', initials: 'AM', name: 'Arjun Mehta', age: 57, token: 'A-046', status: 'in-room', wait: 'Now', concern: 'Follow-up: diabetes management', consent: true, flags: ['HbA1c review'] },
]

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
  const [interviewSession, setInterviewSession] = useState(null)
  const [doctorFound, setDoctorFound] = useState(false)
  const [answer, setAnswer] = useState('')
  const [question, setQuestion] = useState(0)
  const [answers, setAnswers] = useState([])
  const [files, setFiles] = useState(['Blood_Test_October.pdf', 'Previous_Prescription.jpg'])
  const [uploadedFileObjects, setUploadedFileObjects] = useState([])
  const [ocrResults, setOcrResults] = useState({})
  const [ocrLoading, setOcrLoading] = useState(false)
  const [consent, setConsent] = useState(false)
  const [selectedPatient, setSelectedPatient] = useState(queuePatients[0])
  const [doctorTab, setDoctorTab] = useState('summary')
  const [queueSearch, setQueueSearch] = useState('')
  const fileInput = useRef(null)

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
        })
        .catch(() => {
          // Keep default dashboard metrics if backend timeline is unavailable
        })
    }
  }, [screen, authUser])

  useEffect(() => {
    if (screen === 'interview' && authUser && !interviewSession) {
      startBackendInterview('en')
        .then((res) => {
          if (res?.data) setInterviewSession(res.data)
        })
        .catch(() => {
          // Non-blocking fallback to guided local questions
        })
    }
  }, [screen, authUser, interviewSession])

  const questions = [
    { id: 'chief_complaint', title: 'What brings you in today?', hint: 'Describe your main concern in your own words.', options: ['Persistent headache', 'Fever or chills', 'Stomach discomfort'] },
    { id: 'duration', title: 'How long have you noticed this?', hint: 'An estimate is completely fine.', options: ['Today', '2–3 days', 'About a week', 'More than a month'] },
    { id: 'severity', title: 'How would you describe the severity?', hint: 'Choose the closest option.', options: ['Mild', 'Moderate', 'Severe'] },
    { id: 'notes', title: 'Anything else your doctor should know?', hint: 'Include allergies, current medicines, or relevant history.', options: ['No known allergies', 'Currently taking medication', 'Previous similar episode'] },
  ]

  const submitAnswer = () => {
    if (!answer.trim()) return
    const trimmed = answer.trim()
    const currentQ = questions[question]
    const nextAnswers = [...answers, trimmed]
    setAnswers(nextAnswers)
    setAnswer('')

    if (interviewSession?.interviewId) {
      submitBackendInterviewAnswer({
        interviewId: interviewSession.interviewId,
        questionId: interviewSession.questionId || currentQ.id,
        questionText: interviewSession.questionText || currentQ.title,
        answer: trimmed,
        language: 'en',
      })
        .then((res) => {
          if (res?.data) setInterviewSession((prev) => ({ ...prev, ...res.data }))
        })
        .catch(() => {})
    }

    if (question === questions.length - 1) setScreen('documents')
    else setQuestion(question + 1)
  }

  const processDocuments = async () => {
    if (uploadedFileObjects.length > 0) {
      setOcrLoading(true)
      const nextResults = { ...ocrResults }
      await Promise.all(
        uploadedFileObjects.map(async (file) => {
          try {
            const res = await uploadAndAnalyzeDocument(file)
            nextResults[file.name] = res
          } catch {
            // Keep graceful fallback text if file type or backend OCR fails
          }
        })
      )
      setOcrResults(nextResults)
      setOcrLoading(false)
    }
    setScreen('ocr')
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
            <h1 className="max-w-2xl text-[48px] font-semibold leading-[1.04] tracking-[-.055em] text-[#143f35] sm:text-[64px]">Less paperwork.<br/><span className="font-serif font-normal italic text-[#0c765f]">More meaningful care.</span></h1>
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
                ? 'Sign in to display your verified check-in QR, manage your morning OPD queue, and review patient-approved summaries.'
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
                  <label className="block"><span className="mb-2 block text-[10px] font-bold text-[#4b675f]">Full name</span><input name="fullName" autoComplete="name" required minLength={2} className="h-12 w-full rounded-xl border border-[#d6e1dd] bg-white px-4 text-sm outline-none focus:border-[#65a994]" placeholder={isDoctorAuth ? 'Dr. Nadia Ahmed' : 'Your full name'}/></label>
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
                onClick={() => setAuthError('Google sign-in is not configured yet. Add GOOGLE_CLIENT_ID in backend/.env (or VITE_GOOGLE_CLIENT_ID).')}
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
          <section className="mt-8 overflow-hidden rounded-[28px] bg-[#153f35] text-white shadow-[0_20px_55px_rgba(21,63,53,.15)]">
            <div className="grid items-center md:grid-cols-[1.25fr_.75fr]">
              <div className="p-7 sm:p-9"><span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-[9px] font-bold uppercase tracking-wider text-[#92d8c2]"><Icon name="scan" size={13}/> New consultation</span><h2 className="mt-5 text-3xl font-bold tracking-[-.04em]">Ready to check in<br/>with your doctor?</h2><p className="mt-3 max-w-lg text-xs leading-5 text-[#b5cec7]">Scan the verified doctor’s QR code to begin the guided interview and prepare your records for this visit.</p><button type="button" onClick={() => { setDoctorFound(false); setScreen('scan') }} className="mt-6 inline-flex h-12 items-center gap-2 rounded-xl bg-white px-5 text-xs font-bold text-[#17483d]"><Icon name="scan" size={17}/> Scan doctor QR</button></div>
              <div className="relative hidden h-full min-h-72 place-items-center overflow-hidden bg-[#1c5144] md:grid"><div className="absolute h-60 w-60 rounded-full border border-white/10"/><div className="absolute h-40 w-40 rounded-full border border-white/15"/><span className="relative grid h-24 w-24 place-items-center rounded-[28px] border border-white/15 bg-white/10 text-[#85d5bc]"><Icon name="qr" size={42}/></span></div>
            </div>
          </section>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {[
              ['file', 'Medical records', `${timelineSummary ? timelineSummary.documentCount : 2} documents`, 'Private and encrypted'],
              ['sparkles', 'Health interviews', `${timelineSummary ? timelineSummary.interviewCount : 1} completed`, 'Patient approved'],
              ['shield', 'Doctor access', '1 active grant', 'Expires in 6 days'],
            ].map(([icon,title,value,copy]) => <button type="button" key={title} className="rounded-2xl border border-[#dfe8e5] bg-white p-5 text-left"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[#e5f2ed] text-[#0c765f]"><Icon name={icon} size={18}/></span><p className="mt-4 text-xs font-bold">{title}</p><p className="mt-2 text-xl font-bold tracking-[-.03em]">{value}</p><p className="mt-1 text-[9px] text-[#82958f]">{copy}</p></button>)}
          </div>
          <section className="mt-6 rounded-2xl border border-[#dfe8e5] bg-white p-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-sm font-bold">Recent activity</h2><p className="mt-1 text-[9px] text-[#82958f]">Access and consultation events on your account</p></div><span className="inline-flex items-center gap-1.5 rounded-full bg-[#e8f4f0] px-3 py-1.5 text-[9px] font-bold text-[#277960]"><Icon name="shield" size={12}/> All activity protected</span></div><div className="mt-5 flex items-center gap-4 rounded-xl bg-[#f6f9f8] p-4"><span className="grid h-10 w-10 place-items-center rounded-full bg-[#17483d] text-[9px] font-bold text-white">NA</span><div className="flex-1"><p className="text-[10px] font-bold">Summary shared with Dr. Nadia Ahmed</p><p className="mt-1 text-[9px] text-[#82958f]">General Physician · Access expires in 6 days</p></div><button type="button" className="text-[9px] font-bold text-[#0c765f]">Manage access</button></div></section>
        </div>
      </main>
    )
  }

  if (screen === 'doctor') {
    const doctorName = authUser?.role === 'doctor' ? authUser.fullName : 'Dr. Nadia Ahmed'
    const doctorSpecialty = authUser?.doctorProfile?.specialty || 'General Medicine'
    const doctorRoom = authUser?.doctorProfile?.roomNumber || 'Room 4'
    const doctorInitials = doctorName.replace(/^Dr\.\s*/i, '').split(' ').map(part => part[0]).slice(0, 2).join('').toUpperCase() || 'DR'
    const visibleQueue = queuePatients.filter(patient => patient.name.toLowerCase().includes(queueSearch.toLowerCase()) || patient.token.toLowerCase().includes(queueSearch.toLowerCase()))
    const statusStyles = {
      priority: 'bg-[#fff0ed] text-[#c45a42]',
      waiting: 'bg-[#fff7df] text-[#9c7425]',
      'in-room': 'bg-[#e7f0fa] text-[#3e6c9d]',
      intake: 'bg-[#eef2f1] text-[#758983]',
    }
    return (
      <main className="flex min-h-screen flex-col bg-[#f4f7f6] text-[#183e35]">
        <header className="flex h-20 shrink-0 items-center bg-[#123e34] px-5 text-white lg:px-8"><Brand dark/><span className="ml-4 hidden text-xs text-white/55 sm:block">Doctor workspace</span><div className="ml-auto flex items-center gap-3"><div className="hidden text-right sm:block"><p className="text-xs font-bold">{doctorName}</p><p className="text-[9px] text-[#8ed8c0]">{doctorSpecialty} · {doctorRoom}</p></div><span className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-[10px] font-bold">{doctorInitials}</span><button type="button" disabled={isPending} onClick={signOut} className="ml-2 text-[10px] font-bold text-white/70 hover:text-white">Log out</button></div></header>
        <div className="flex flex-1 flex-col overflow-hidden lg:h-[calc(100vh-5rem)] lg:flex-row">
          <aside className="flex w-full shrink-0 flex-col border-r border-[#dfe7e4] bg-white lg:w-[330px]">
            <div className="border-b border-[#e5ece9] p-5">
              <div className="flex items-center justify-between"><div><h1 className="text-base font-bold">Patient queue</h1><p className="mt-1 text-[9px] text-[#81958f]">25 November · Morning OPD</p></div><span className="rounded-full bg-[#e8f4f0] px-2.5 py-1 text-[9px] font-bold text-[#277960]">3 active</span></div>
              <div className="mt-4 flex h-10 items-center gap-2 rounded-xl border border-[#dfe7e4] bg-[#f8faf9] px-3"><Icon name="eye" size={14}/><input aria-label="Search patient queue" value={queueSearch} onChange={event => setQueueSearch(event.target.value)} className="min-w-0 flex-1 bg-transparent text-[10px] outline-none" placeholder="Search name or token"/></div>
            </div>
            <div className="flex gap-3 overflow-x-auto p-3 lg:flex-1 lg:flex-col lg:overflow-y-auto">
              {visibleQueue.map(patient => (
                <button type="button" key={patient.id} onClick={() => { setSelectedPatient(patient); setDoctorTab('summary') }} className={`min-w-[270px] rounded-2xl border p-4 text-left transition lg:min-w-0 ${selectedPatient.id === patient.id ? 'border-[#6aaf9b] bg-[#f0f8f5]' : 'border-transparent hover:border-[#e0e8e5] hover:bg-[#f8faf9]'}`}>
                  <div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#17483d] text-[10px] font-bold text-white">{patient.initials}</span><div className="min-w-0 flex-1"><div className="flex items-start justify-between gap-2"><div><p className="truncate text-xs font-bold">{patient.name}</p><p className="mt-0.5 text-[9px] text-[#82958f]">{patient.age} yrs · {patient.token}</p></div><span className={`whitespace-nowrap rounded-full px-2 py-1 text-[8px] font-bold ${statusStyles[patient.status]}`}>{patient.status === 'in-room' ? 'In room' : patient.status}</span></div><p className="mt-2 truncate text-[9px] text-[#667f77]">{patient.consent ? patient.concern : 'Intake in progress — details locked'}</p>{patient.flags.length > 0 && <div className="mt-2 flex flex-wrap gap-1">{patient.flags.map(flag => <span key={flag} className="rounded bg-[#fff4df] px-1.5 py-1 text-[7px] font-bold text-[#9b6c1f]">{flag}</span>)}</div>}</div></div>
                </button>
              ))}
            </div>
            <div className="border-t border-[#e5ece9] p-4">
              <button type="button" className="flex w-full items-center gap-3 rounded-xl bg-[#153f35] p-3 text-left text-white"><QRCode compact/><span className="min-w-0"><span className="block text-[10px] font-bold">Your check-in QR</span><span className="mt-1 block text-[8px] text-[#9ec4b9]">DR-MED-2048</span></span><Icon name="qr" size={16}/></button>
            </div>
          </aside>

          <section className="flex min-w-0 flex-1 flex-col overflow-hidden">
            <div className="flex flex-wrap items-center gap-4 border-b border-[#e1e8e6] bg-white px-5 py-4 lg:px-7">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#17483d] text-sm font-bold text-white">{selectedPatient.initials}</span>
              <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h2 className="text-xl font-bold tracking-[-.03em]">{selectedPatient.name}</h2>{selectedPatient.consent ? <span className="rounded bg-[#dff0ea] px-2 py-1 text-[8px] font-bold text-[#24745e]">ACCESS GRANTED</span> : <span className="rounded bg-[#edf1f0] px-2 py-1 text-[8px] font-bold text-[#71857f]">NOT SHARED</span>}</div><p className="mt-1 text-[10px] text-[#788e87]">{selectedPatient.age} years · Token {selectedPatient.token} · Waiting {selectedPatient.wait}</p></div>
              {selectedPatient.consent && <button type="button" className="rounded-xl bg-[#0c765f] px-4 py-3 text-[10px] font-bold text-white">Start consultation</button>}
            </div>

            {!selectedPatient.consent ? (
              <div className="grid flex-1 place-items-center p-6"><div className="max-w-sm text-center"><span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#e7eeec] text-[#71857f]"><Icon name="lock" size={26}/></span><h3 className="mt-5 text-lg font-bold">Patient information is private</h3><p className="mt-2 text-xs leading-5 text-[#748b84]">Sana is still completing the intake. Health information will appear only after the patient reviews the summary and grants access to you.</p></div></div>
            ) : <>
              <div className="flex border-b border-[#e1e8e6] bg-white px-5 lg:px-7">
                {['summary','documents','history'].map(tab => <button type="button" key={tab} onClick={() => setDoctorTab(tab)} className={`border-b-2 px-4 py-3 text-[10px] font-bold capitalize ${doctorTab === tab ? 'border-[#0c765f] text-[#0c765f]' : 'border-transparent text-[#7c908a]'}`}>{tab === 'summary' ? 'AI summary' : tab === 'documents' ? 'Source documents' : 'Visit history'}</button>)}
              </div>
              <div className="flex-1 overflow-y-auto p-5 lg:p-7">
                {doctorTab === 'summary' && <div className="mx-auto max-w-4xl">
                  {selectedPatient.flags.length > 0 && <div className="mb-4 rounded-2xl border border-[#f1d5c4] bg-[#fff7f2] p-4"><p className="text-[9px] font-bold uppercase tracking-wider text-[#a75b3e]">Flags requiring physician attention</p><div className="mt-2 flex flex-wrap gap-2">{selectedPatient.flags.map(flag => <span key={flag} className="rounded-full bg-white px-2.5 py-1 text-[9px] font-semibold text-[#8f5a42]">{flag}</span>)}</div></div>}
                  <div className="grid gap-4 md:grid-cols-2">
                    {[['Chief complaint',selectedPatient.concern],['History of present illness','Bifrontal, dull headache. No vomiting, photophobia, or neck stiffness reported. Symptoms are more noticeable in the afternoon.'],['Current medicines','Previous record lists paracetamol as needed. No long-term medication confirmed during this intake.'],['Allergies','No known drug allergies reported by patient.'],['Record findings','CBC extraction suggests haemoglobin below the displayed reference range. Verify against original source.'],['Suggested care','General Physician as first point of care. Neurology may be considered if symptoms persist or neurological signs appear.']].map(([label,copy]) => <div key={label} className="rounded-2xl border border-[#e0e8e5] bg-white p-5"><p className="text-[8px] font-bold uppercase tracking-[.12em] text-[#81948e]">{label}</p><p className="mt-2 text-xs leading-5 text-[#38594f]">{copy}</p></div>)}
                  </div>
                  <div className="mt-4 flex items-center gap-4 rounded-2xl bg-[#153f35] p-5 text-white"><span className="grid h-10 w-10 place-items-center rounded-xl bg-white/10 text-[#80d4b9]"><Icon name="sparkles"/></span><div><p className="text-xs font-bold">AI-organized summary</p><p className="mt-1 text-[9px] text-[#a8c8bf]">Patient approved · 2 source records · Physician verification required</p></div><div className="ml-auto text-right"><p className="text-xl font-bold text-[#80d4b9]">87%</p><p className="text-[8px] text-white/50">complete</p></div></div>
                </div>}
                {doctorTab === 'documents' && <div className="mx-auto max-w-3xl space-y-3">
                  {[['Blood_Test_October.pdf','Lab report','Haemoglobin value flagged for review'],['Previous_Prescription.jpg','Prescription','One handwritten dosage has low OCR confidence']].map(([name,type,note]) => <div key={name} className="flex flex-wrap items-center gap-4 rounded-2xl border border-[#e0e8e5] bg-white p-5"><span className="grid h-11 w-11 place-items-center rounded-xl bg-[#e7f3ef] text-[#0c765f]"><Icon name="file"/></span><div className="min-w-0 flex-1"><p className="truncate text-xs font-bold">{name}</p><p className="mt-1 text-[9px] text-[#83968f]">{type} · OCR complete</p><p className="mt-2 text-[9px] text-[#8b6732]">{note}</p></div><button type="button" className="rounded-lg border border-[#cfe0db] px-3 py-2 text-[9px] font-bold text-[#176653]">View original</button></div>)}
                  <div className="rounded-xl bg-[#fff8e8] p-4 text-[9px] leading-5 text-[#795c28]"><strong>Machine-extracted and unverified.</strong> Confirm all clinical values against the original documents before recording them.</div>
                </div>}
                {doctorTab === 'history' && <div className="mx-auto max-w-3xl space-y-3">
                  {[['Today','Current visit — headache and fatigue','Intake complete'],['18 Oct 2026','CBC and blood glucose workup','Lab'],['04 Mar 2026','Prescription issued for fever and pain','OPD'],['22 Nov 2025','Annual general health review','OPD']].map(([date,event,type], index) => <div key={event} className="flex gap-4"><div className="flex flex-col items-center"><span className={`h-3 w-3 rounded-full ${index === 0 ? 'bg-[#0c765f]' : 'bg-[#b8cbc5]'}`}/>{index < 3 && <span className="h-full w-px bg-[#dce5e2]"/>}</div><div className="mb-2 flex-1 rounded-2xl border border-[#e0e8e5] bg-white p-4"><div className="flex items-center gap-2"><span className="text-[9px] font-bold text-[#0c765f]">{date}</span><span className="rounded bg-[#f0f4f3] px-2 py-1 text-[8px] font-bold text-[#788d86]">{type}</span></div><p className="mt-2 text-xs font-semibold">{event}</p></div></div>)}
                </div>}
              </div>
              <div className="flex items-center gap-2 border-t border-[#e1e8e6] bg-white px-5 py-3 text-[8px] text-[#718981] lg:px-7"><Icon name="clock" size={12}/>Patient-approved access expires in 6 days. Access is removed immediately if the patient revokes consent.</div>
            </>}
          </section>
          </div>
      </main>
    )
  }

  const previousScreen = {
    scan: 'dashboard', interview: 'scan', documents: 'interview', ocr: 'documents',
    recommendation: 'ocr', summary: 'recommendation', complete: 'landing', queue: 'complete',
  }

  return (
    <main className="min-h-screen bg-[#f6f9f7] text-[#183e35]">
      <FlowHeader current={screen} onBack={() => setScreen(previousScreen[screen] ?? 'role')}/>
      <div className="mx-auto max-w-4xl px-5 py-10 sm:py-14">
        {screen === 'scan' && (
          <section>
            <div className="text-center"><p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#4a836f]">Step 1 · Connect your visit</p><h1 className="mt-3 text-3xl font-bold tracking-[-.04em]">Scan your doctor’s QR code</h1><p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-[#748b84]">Every verified doctor has a unique code. Scanning it connects this intake directly to the right physician.</p></div>
            <div className="mx-auto mt-9 max-w-xl rounded-[26px] border border-[#dce7e3] bg-white p-6 shadow-[0_18px_50px_rgba(27,65,55,.07)]">
              {!doctorFound ? <>
                <div className="relative grid h-64 place-items-center overflow-hidden rounded-2xl bg-[#102f28] text-white">
                  <div className="absolute inset-6 rounded-[20px] border border-white/15"/><div className="scan-corners"/><div className="scan-line"/>
                  <div className="text-center text-[#8dd8c1]"><Icon name="scan" size={38}/><p className="mt-3 text-[10px] font-semibold text-white/70">Align the QR code inside the frame</p></div>
                </div>
                <ActionButton onClick={() => setDoctorFound(true)}><Icon name="scan" size={17}/> Simulate QR scan</ActionButton>
                <div className="my-5 flex items-center gap-3"><span className="h-px flex-1 bg-[#e4eae8]"/><span className="text-[9px] font-bold text-[#9aaba6]">OR ENTER CODE</span><span className="h-px flex-1 bg-[#e4eae8]"/></div>
                <div className="flex gap-2"><input aria-label="Doctor code" placeholder="e.g. DR-MED-2048" className="h-11 flex-1 rounded-xl border border-[#d9e4e0] px-4 text-xs outline-none focus:border-[#63a995]"/><button type="button" onClick={() => setDoctorFound(true)} className="rounded-xl border border-[#c8d9d4] px-4 text-xs font-bold text-[#196653]">Connect</button></div>
              </> : <>
                <div className="py-4 text-center"><span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[#daf0e8] text-[#0c765f]"><Icon name="check" size={22}/></span><p className="mt-3 text-xs font-bold uppercase tracking-wider text-[#3b806d]">Verified doctor found</p></div>
                <div className="flex items-center gap-4 rounded-2xl bg-[#f1f8f5] p-4"><span className="grid h-14 w-14 place-items-center rounded-full bg-[#16483c] text-sm font-bold text-white">NA</span><div className="flex-1"><p className="font-bold">Dr. Nadia Ahmed</p><p className="mt-1 text-xs text-[#708981]">General Physician · MedCare Hospital</p><p className="mt-2 inline-flex items-center gap-1 text-[9px] font-bold text-[#298068]"><Icon name="shield" size={12}/> Identity verified</p></div></div>
                <div className="mt-5 flex justify-end"><ActionButton onClick={() => setScreen('interview')}>Begin health interview <Icon name="arrow" size={17}/></ActionButton></div>
              </>}
              <p className="mt-5 flex items-start gap-2 text-[9px] leading-4 text-[#82968f]"><Icon name="lock" size={14}/>Scanning identifies the doctor only. No medical information is shared at this step.</p>
            </div>
          </section>
        )}

        {screen === 'interview' && (
          <section>
            <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#4a836f]">Step 2 · Guided interview</p><h1 className="mt-2 text-3xl font-bold tracking-[-.04em]">Tell us what’s going on</h1></div><span className="text-xs font-bold text-[#7b908a]">{question + 1} of {questions.length}</span></div>
            <div className="mt-8 overflow-hidden rounded-[26px] border border-[#dce7e3] bg-white shadow-[0_18px_50px_rgba(27,65,55,.07)]">
              <div className="flex items-center gap-3 border-b border-[#e7eeeb] bg-[#f2f8f5] px-6 py-4"><span className="grid h-9 w-9 place-items-center rounded-xl bg-[#dbeee8] text-[#0c765f]"><Icon name="sparkles"/></span><div><p className="text-xs font-bold">MedZyra health assistant</p><p className="text-[9px] text-[#779088]">AI-assisted question · Not a diagnosis</p></div></div>
              <div className="p-6 sm:p-8"><h2 className="text-xl font-bold">{questions[question].title}</h2><p className="mt-2 text-xs text-[#7b908a]">{questions[question].hint}</p>
                <div className="mt-6 flex flex-wrap gap-2">{questions[question].options.map(option => <button type="button" key={option} onClick={() => setAnswer(option)} className={`rounded-full border px-4 py-2.5 text-xs font-semibold transition ${answer === option ? 'border-[#0c765f] bg-[#e8f5f1] text-[#0c765f]' : 'border-[#dce5e2] hover:border-[#84b8aa]'}`}>{option}</button>)}</div>
                <textarea value={answer} onChange={event => setAnswer(event.target.value)} placeholder="Or type your answer here…" className="mt-5 min-h-28 w-full resize-none rounded-2xl border border-[#dce5e2] bg-[#fbfcfc] p-4 text-sm outline-none focus:border-[#73ad9d]"/>
                <div className="mt-5 flex justify-between"><button type="button" onClick={() => { if (question > 0) { setQuestion(question - 1); setAnswer(answers[question - 1] ?? ''); setAnswers(answers.slice(0, -1)) }}} className="text-xs font-bold text-[#789089] disabled:opacity-30" disabled={question === 0}>Previous</button><ActionButton disabled={!answer.trim()} onClick={submitAnswer}>{question === questions.length - 1 ? 'Continue to records' : 'Next question'} <Icon name="arrow" size={16}/></ActionButton></div>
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
                <span className="grid h-12 w-12 place-items-center rounded-xl bg-[#dfeee9] text-[#0c765f]"><Icon name="upload"/></span><span className="mt-3 text-sm font-bold">Choose files to upload</span><span className="mt-1 text-[10px] text-[#80958f]">PDF, JPG or PNG · Up to 20 MB each</span>
              </button>
              <input ref={fileInput} className="hidden" type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={event => {
                const chosen = Array.from(event.target.files ?? [])
                const selectedNames = chosen.map(file => file.name)
                if (selectedNames.length) {
                  setFiles([...files, ...selectedNames])
                  setUploadedFileObjects([...uploadedFileObjects, ...chosen])
                }
              }}/>
              <div className="mt-5 space-y-2">{files.map((file, index) => <div key={`${file}-${index}`} className="flex items-center gap-3 rounded-xl border border-[#e4eae8] p-3"><span className="grid h-9 w-9 place-items-center rounded-lg bg-[#e8f2ef] text-[#377965]"><Icon name="file" size={17}/></span><div className="min-w-0 flex-1"><p className="truncate text-xs font-bold">{file}</p><p className="mt-0.5 text-[9px] text-[#879a94]">Ready for secure OCR</p></div><span className="text-[#3a9a7d]"><Icon name="check" size={16}/></span></div>)}</div>
              <div className="mt-6 flex flex-wrap justify-end gap-3"><ActionButton secondary onClick={() => setScreen('ocr')}>Skip for now</ActionButton><ActionButton disabled={files.length === 0 || ocrLoading} onClick={processDocuments}>{ocrLoading ? 'Running OCR…' : `Process ${files.length} records`} {!ocrLoading && <Icon name="arrow" size={16}/>}</ActionButton></div>
            </div>
          </section>
        )}

        {screen === 'ocr' && (
          <section>
            <div className="text-center"><p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#4a836f]">Step 4 · Document intelligence</p><h1 className="mt-3 text-3xl font-bold tracking-[-.04em]">Your records are organized</h1><p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-[#748b84]">OCR extracted text from the files and prepared a combined record summary. Review the sources before continuing.</p></div>
            <div className="mt-8 grid gap-5 lg:grid-cols-[.82fr_1.18fr]">
              <div className="rounded-[22px] border border-[#dfe8e5] bg-white p-5"><h2 className="text-xs font-bold uppercase tracking-wider text-[#6d857e]">Processed documents</h2><div className="mt-4 space-y-3">{files.map((file, index) => {
                const realOcr = ocrResults[file]
                const previewText = realOcr?.summary || realOcr?.extractedText
                return (
                  <div key={`${file}-ocr-${index}`} className="rounded-xl bg-[#f5f8f7] p-3"><div className="flex items-center gap-2"><Icon name="file" size={15}/><p className="min-w-0 flex-1 truncate text-[10px] font-bold">{file}</p><span className="rounded bg-[#daf0e8] px-2 py-1 text-[8px] font-bold text-[#277960]">OCR complete</span></div><p className="mt-2 line-clamp-3 text-[9px] text-[#82958f]">{previewText || (index === 0 ? 'Blood count, glucose values and test date extracted.' : 'Medicine names and dosage schedule detected.')}</p></div>
                )
              })}</div><p className="mt-4 flex gap-2 text-[9px] leading-4 text-[#8a9b96]"><Icon name="sparkles" size={14}/>Machine-extracted and unverified. Your doctor should confirm values against the original documents.</p></div>
              <div className="rounded-[22px] border border-[#bcd8cf] bg-[#eef7f4] p-6"><div className="flex items-center gap-2 text-[#0c765f]"><Icon name="sparkles"/><h2 className="text-sm font-bold">Combined document summary</h2></div><div className="mt-5 space-y-4 text-xs leading-6 text-[#3b5f56]"><div><p className="text-[9px] font-bold uppercase tracking-wider text-[#6d8c83]">Previous prescription</p><p>Paracetamol 500 mg noted for fever and pain; frequency shown as needed. No long-term prescription confirmed.</p></div><div className="h-px bg-[#d7e8e2]"/><div><p className="text-[9px] font-bold uppercase tracking-wider text-[#6d8c83]">Laboratory report</p><p>CBC dated 18 October: haemoglobin appears below the listed reference range. Other displayed counts appear within range.</p></div><div className="rounded-xl bg-[#fff8e8] p-3 text-[10px] leading-5 text-[#815e23]"><strong>Needs physician review:</strong> OCR confidence is lower for one dosage and the handwritten signature.</div></div><div className="mt-6 flex justify-end"><ActionButton onClick={() => setScreen('recommendation')}>See care guidance <Icon name="arrow" size={16}/></ActionButton></div></div>
            </div>
          </section>
        )}

        {screen === 'recommendation' && (
          <section>
            <div className="text-center"><p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#4a836f]">Step 5 · Care guidance</p><h1 className="mt-3 text-3xl font-bold tracking-[-.04em]">A specialist that may help</h1><p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-[#748b84]">This suggestion helps you find an appropriate professional. It is not a diagnosis or definitive referral.</p></div>
            <div className="mx-auto mt-9 max-w-2xl rounded-[28px] border border-[#bdd9d0] bg-white p-7 shadow-[0_18px_50px_rgba(27,65,55,.07)]">
              <div className="flex flex-wrap items-start gap-5"><span className="grid h-16 w-16 place-items-center rounded-2xl bg-[#dff0ea] text-[#0c765f]"><Icon name="doctor" size={30}/></span><div className="flex-1"><span className="rounded-md bg-[#e7f4ef] px-2 py-1 text-[8px] font-bold uppercase tracking-wider text-[#277960]">Primary suggestion</span><h2 className="mt-3 text-2xl font-bold">General Physician</h2><p className="mt-2 text-xs leading-5 text-[#6f8780]">A general physician is the right first point of care for a new headache with fatigue and can review your extracted lab values before deciding whether specialist care is needed.</p></div></div>
              <div className="my-6 h-px bg-[#e3ebe8]"/><div className="grid gap-3 sm:grid-cols-2"><div className="rounded-xl bg-[#f6f9f8] p-4"><p className="text-[9px] font-bold uppercase tracking-wider text-[#758b85]">Also consider</p><p className="mt-2 text-xs font-bold">Neurologist</p><p className="mt-1 text-[9px] leading-4 text-[#82958f]">If headaches persist, recur, or include neurological symptoms.</p></div><div className="rounded-xl bg-[#f6f9f8] p-4"><p className="text-[9px] font-bold uppercase tracking-wider text-[#758b85]">Connected doctor</p><p className="mt-2 text-xs font-bold">Dr. Nadia Ahmed</p><p className="mt-1 text-[9px] leading-4 text-[#82958f]">General Physician · Verified</p></div></div>
              <div className="mt-6 flex justify-end"><ActionButton onClick={() => setScreen('summary')}>Prepare final summary <Icon name="arrow" size={16}/></ActionButton></div>
            </div>
          </section>
        )}

        {screen === 'summary' && (
          <section>
            <div className="text-center"><p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#4a836f]">Step 6 · Review and consent</p><h1 className="mt-3 text-3xl font-bold tracking-[-.04em]">Your doctor-ready summary</h1><p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-[#748b84]">Review this AI-organized summary. Nothing is visible to Dr. Nadia until you grant access.</p></div>
            <div className="mt-8 grid gap-5 lg:grid-cols-[1.25fr_.75fr]">
              <article className="rounded-[24px] border border-[#dce7e3] bg-white p-6">
                <div className="flex items-start justify-between gap-4 border-b border-[#e7ecea] pb-5"><div><p className="text-lg font-bold">Consultation brief</p><p className="mt-1 text-[10px] text-[#81958e]">Generated 25 November · Visit MZ-A047</p></div><span className="rounded-md bg-[#e8f3f0] px-2 py-1 text-[8px] font-bold text-[#277960]">AI-GENERATED</span></div>
                <div className="mt-5 space-y-5 text-xs leading-6 text-[#426159]">
                  <div><p className="summary-label">Patient-reported concern</p><p>{answers[0] || 'Persistent headache'} for {answers[1] || '2–3 days'}, described as {answers[2]?.toLowerCase() || 'moderate'}. {answers[3] || 'No known allergies'}.</p></div>
                  <div><p className="summary-label">Document-derived information</p><p>Previous prescription lists paracetamol for pain or fever. CBC shows a potentially low haemoglobin value requiring confirmation against the original report.</p></div>
                  <div><p className="summary-label">Care guidance</p><p>General Physician suggested as the appropriate first point of contact. Neurology may be considered if symptoms persist or neurological signs appear.</p></div>
                  <div className="rounded-xl bg-[#fff8e8] p-3 text-[10px] text-[#795b26]"><strong>Uncertainties:</strong> One handwritten dosage had low OCR confidence. No complete family history was collected.</div>
                </div>
                <div className="mt-5 flex flex-wrap gap-2"><span className="source-tag">Patient answers</span><span className="source-tag">2 OCR records</span><span className="source-tag">AI organization</span></div>
              </article>
              <aside className="rounded-[24px] border border-[#bdd7cf] bg-[#eef7f4] p-6">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-white text-[#0c765f]"><Icon name="shield"/></span><h2 className="mt-5 text-lg font-bold">Share with Dr. Nadia?</h2><p className="mt-2 text-xs leading-5 text-[#6b837c]">Granting access lets this doctor view the approved summary and selected source records for exactly seven days.</p>
                <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-[#cee0da] bg-white p-4"><input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} className="mt-0.5 h-4 w-4 accent-[#0c765f]"/><span className="text-[10px] leading-5 text-[#4e6b63]"><strong className="block text-xs text-[#234b41]">I approve this summary</strong>I understand I can revoke access immediately from my privacy settings.</span></label>
                <div className="mt-4 space-y-2 text-[9px] text-[#718981]"><p className="flex gap-2"><Icon name="clock" size={13}/>Access expires automatically after 7 days</p><p className="flex gap-2"><Icon name="lock" size={13}/>Only Dr. Nadia can view this visit</p><p className="flex gap-2"><Icon name="file" size={13}/>Original records are never modified</p></div>
                <button type="button" disabled={!consent} onClick={() => setScreen('complete')} className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0c765f] text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-40">Grant access and check in <Icon name="arrow" size={16}/></button>
              </aside>
            </div>
          </section>
        )}

        {screen === 'complete' && (
          <section className="mx-auto max-w-2xl text-center">
            <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-[#dff1eb] text-[#0c765f] shadow-[0_0_0_12px_#edf7f4]"><Icon name="check" size={34}/></span>
            <p className="mt-8 text-[10px] font-bold uppercase tracking-[.15em] text-[#4a836f]">Check-in complete</p><h1 className="mt-3 text-4xl font-bold tracking-[-.045em]">You’re ready to see Dr. Nadia</h1><p className="mx-auto mt-4 max-w-lg text-sm leading-6 text-[#748b84]">Your approved summary is now available in the doctor’s queue. The doctor can review it before your consultation.</p>
            <div className="mt-8 rounded-[24px] border border-[#dce7e3] bg-white p-6 text-left">
              <div className="flex flex-wrap items-center gap-4"><div className="grid h-14 w-14 place-items-center rounded-full bg-[#16483c] text-sm font-bold text-white">NA</div><div className="flex-1"><p className="font-bold">Dr. Nadia Ahmed</p><p className="mt-1 text-xs text-[#748b84]">General Physician · MedCare Hospital</p></div><div className="rounded-xl bg-[#163f35] px-4 py-3 text-center text-white"><p className="text-[8px] uppercase tracking-wider text-[#a8c9c0]">Queue</p><p className="mt-1 text-lg font-bold">A-047</p></div></div>
              <div className="mt-5 grid gap-3 border-t border-[#e7ecea] pt-5 sm:grid-cols-3">{[['Access','Granted'],['Expires','7 days'],['Records','2 shared']].map(([label,value]) => <div key={label} className="rounded-xl bg-[#f5f8f7] p-3"><p className="text-[8px] font-bold uppercase tracking-wider text-[#879992]">{label}</p><p className="mt-1 text-xs font-bold">{value}</p></div>)}</div>
            </div>
            <div className="mt-7 flex flex-wrap justify-center gap-3"><ActionButton secondary onClick={() => setScreen(authUser ? 'dashboard' : 'landing')}>Return to dashboard</ActionButton><ActionButton onClick={() => setScreen('queue')}>View your queue <Icon name="arrow" size={16}/></ActionButton></div>
          </section>
        )}

        {screen === 'queue' && (
          <section className="mx-auto max-w-2xl">
            <div className="text-center">
              <p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#4a836f]">Live clinic queue</p>
              <h1 className="mt-3 text-3xl font-bold tracking-[-.04em]">Your place in Dr. Nadia’s queue</h1>
              <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-[#748b84]">Track your token in real time. Other patients’ details remain private.</p>
            </div>

            <div className="mt-8 rounded-[26px] border border-[#bcd8cf] bg-[#153f35] p-6 text-white shadow-[0_20px_55px_rgba(21,63,53,.15)]">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[9px] font-bold uppercase tracking-wider text-[#8ce0c4]">Next in line</span>
                  <h2 className="mt-3 text-2xl font-bold tracking-[-.03em]">{authUser?.fullName || 'Your visit'}</h2>
                  <p className="mt-1 text-xs text-[#b5cec7]">Dr. Nadia Ahmed · General Medicine · Room 4</p>
                </div>
                <div className="rounded-2xl bg-white/10 px-5 py-3 text-center">
                  <p className="text-[8px] font-bold uppercase tracking-wider text-[#9ec4b9]">Your token</p>
                  <p className="mt-1 text-2xl font-bold text-[#8ce0c4]">A-047</p>
                </div>
              </div>
              <div className="mt-5 grid gap-3 border-t border-white/10 pt-4 sm:grid-cols-3">
                <div className="rounded-xl bg-white/5 p-3">
                  <p className="text-[8px] font-bold uppercase tracking-wider text-[#9ec4b9]">Estimated wait</p>
                  <p className="mt-1 text-xs font-bold">~8 min</p>
                </div>
                <div className="rounded-xl bg-white/5 p-3">
                  <p className="text-[8px] font-bold uppercase tracking-wider text-[#9ec4b9]">Position</p>
                  <p className="mt-1 text-xs font-bold">1st waiting</p>
                </div>
                <div className="rounded-xl bg-white/5 p-3">
                  <p className="text-[8px] font-bold uppercase tracking-wider text-[#9ec4b9]">Summary access</p>
                  <p className="mt-1 text-xs font-bold">Shared (7 days)</p>
                </div>
              </div>
            </div>

            <div className="mt-6 rounded-[24px] border border-[#dce7e3] bg-white p-6">
              <div className="flex items-center justify-between border-b border-[#e7ecea] pb-4">
                <h2 className="text-sm font-bold">Morning OPD queue</h2>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e8f4f0] px-2.5 py-1 text-[9px] font-bold text-[#277960]"><Icon name="clock" size={12}/> Live status</span>
              </div>
              <div className="mt-4 space-y-2.5">
                {[
                  { token: 'A-046', label: 'In consultation', status: 'In room', isYou: false, badge: 'bg-[#e7f0fa] text-[#3e6c9d]' },
                  { token: 'A-047', label: `${authUser?.fullName || 'You'} (Your token)`, status: 'Up next · ~8 min', isYou: true, badge: 'bg-[#dff0ea] text-[#0c765f]' },
                  { token: 'A-048', label: 'Waiting patient', status: 'Waiting', isYou: false, badge: 'bg-[#fff7df] text-[#9c7425]' },
                  { token: 'A-049', label: 'Waiting patient', status: 'Check-in', isYou: false, badge: 'bg-[#eef2f1] text-[#758983]' },
                ].map((item) => (
                  <div key={item.token} className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 ${item.isYou ? 'border-[#6aaf9b] bg-[#f0f8f5]' : 'border-[#e7ecea] bg-[#fafcfb]'}`}>
                    <div className="flex items-center gap-3">
                      <span className={`grid h-9 w-14 place-items-center rounded-lg text-xs font-bold ${item.isYou ? 'bg-[#0c765f] text-white' : 'bg-[#eef3f1] text-[#48665e]'}`}>{item.token}</span>
                      <p className={`text-xs ${item.isYou ? 'font-bold text-[#173f35]' : 'font-medium text-[#647d75]'}`}>{item.label}</p>
                    </div>
                    <span className={`rounded-full px-2.5 py-1 text-[9px] font-bold ${item.badge}`}>{item.status}</span>
                  </div>
                ))}
              </div>
              <p className="mt-4 flex items-center gap-2 text-[9px] text-[#82958f]"><Icon name="shield" size={13}/> Only anonymized token numbers are shown for other patients.</p>
            </div>

            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <ActionButton secondary onClick={() => setScreen('complete')}>Back to confirmation</ActionButton>
              <ActionButton onClick={() => setScreen(authUser ? 'dashboard' : 'landing')}>Return to dashboard</ActionButton>
            </div>
          </section>
        )}
      </div>
    </main>
  )
}
