import { useEffect, useMemo, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { endDoctorConsultation, fetchDoctorShares, startDoctorConsultation } from '@/services/api'

const formatDate = (value) => value ? new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '—'
const getInitials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'P'

function TabButton({ active, children, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`shrink-0 whitespace-nowrap border-b-2 px-3 py-4 text-xs font-semibold transition sm:px-4 btn-lifted-secondary ${active ? 'border-[#0D7A63] text-[#0D7A63]' : 'border-transparent text-[#5A7870] hover:text-[#1A3B34]'}`}
    >
      {children}
    </button>
  )
}

function EmptyPanel({ children }) {
  return <div className="rounded-2xl border border-dashed border-[#D5E4E0] bg-white p-8 text-sm leading-6 text-[#5A7870]">{children}</div>
}

export default function DoctorWorkspace({ user, onSignOut }) {
  const [visits, setVisits] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)
  const [consultationBusy, setConsultationBusy] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const [activeTab, setActiveTab] = useState('summary')

  const doctorCode = user?.id || ''
  const qrPayload = doctorCode ? `medzyra:doctor:${doctorCode}` : 'medzyra:doctor:unavailable'

  useEffect(() => {
    let active = true
    setError('')
    fetchDoctorShares()
      .then((result) => {
        if (!active) return
        const data = result.visits || []
        setVisits(data)
        setSelectedId((current) => data.some((visit) => visit.id === current) ? current : data[0]?.id || '')
      })
      .catch((reason) => active && setError(reason.message || 'Could not load visits shared with you.'))
      .finally(() => active && setLoading(false))
    return () => { active = false }
  }, [refreshKey])

  useEffect(() => {
    const timer = window.setInterval(() => setRefreshKey((key) => key + 1), 15000)
    return () => window.clearInterval(timer)
  }, [])

  const visibleVisits = useMemo(() => visits.filter((visit) =>
    visit.patientName.toLowerCase().includes(search.toLowerCase()) || String(visit.queueNumber).includes(search.trim())
  ), [visits, search])
  const selected = visibleVisits.find((visit) => visit.id === selectedId) || visibleVisits[0] || null
  const activeConsultation = visits.find((visit) => visit.queueStatus === 'in_consultation') || null
  const firstWaiting = visits.find((visit) => visit.queueStatus === 'waiting') || null
  const doctorName = user?.fullName || 'Doctor'

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(doctorCode)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setError('Could not copy the code. Select and copy it manually.')
    }
  }

  const toggleConsultation = async () => {
    if (!selected || consultationBusy) return
    setError('')
    setConsultationBusy(true)
    try {
      if (selected.queueStatus === 'in_consultation') await endDoctorConsultation(selected.id)
      else await startDoctorConsultation(selected.id)
      setRefreshKey((key) => key + 1)
    } catch (reason) {
      setError(reason.message || 'Could not update the consultation.')
    } finally {
      setConsultationBusy(false)
    }
  }

  return (
    <main className="min-h-screen overflow-x-clip bg-[#F8FAFA] text-[#1A3B34] lg:grid lg:grid-cols-[390px_minmax(0,1fr)]">
      <aside className="flex min-h-0 flex-col border-r border-[#E2EDEA] bg-white lg:min-h-screen">
        <div className="border-b border-[#EDF3F1] px-6 py-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xl font-bold tracking-[-0.03em] text-[#1A3B34]">Patient queue</p>
              <p className="mt-1 text-[11px] text-[#5A7870]">Patient-approved shared visits</p>
            </div>
            <span className="rounded-full bg-[#E8F5F1] px-3 py-1.5 text-[10px] font-bold text-[#0D7A63]">{visits.length} active</span>
          </div>
          <div className="relative mt-5">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#5A7870]">⌕</span>
            <input
              aria-label="Search name or queue number"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="h-11 w-full rounded-xl border border-[#D5E4E0] bg-[#F8FAFA] pl-10 pr-4 text-xs text-[#1A3B34] placeholder-[#8AAAA0] outline-none transition focus:border-[#0D7A63] focus:bg-white focus:ring-3 focus:ring-[#D3EEE7]"
              placeholder="Search name or queue number"
            />
          </div>
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto px-4 py-4">
          {error && <p role="alert" className="rounded-xl border border-[#EFC5C0] bg-[#FEF0EE] p-3 text-xs leading-5 text-[#9B2C2C]">{error}</p>}
          {loading ? <p className="px-3 py-5 text-xs text-[#5A7870]">Loading shared visits…</p> : visibleVisits.length ? visibleVisits.map((visit) => {
            const isSelected = selected?.id === visit.id
            const hasFlags = Array.isArray(visit.assessment?.red_flags) && visit.assessment.red_flags.length > 0
            return (
              <button type="button" key={visit.id} onClick={() => { setSelectedId(visit.id); setActiveTab('summary') }} className={`w-full rounded-[20px] border p-4 text-left card-lift ${isSelected ? 'border-[#0D7A63] bg-[#F2F9F7] shadow-xs' : 'border-transparent bg-white hover:border-[#E2EDEA] hover:bg-[#F8FAFA]'}`}>
                <div className="flex items-start gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#122E27] text-[11px] font-bold text-white">{getInitials(visit.patientName)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-bold text-[#1A3B34]">{visit.patientName}</span>
                      <span className={`rounded-full px-2.5 py-0.5 text-[9px] font-bold ${hasFlags ? 'bg-[#FEF0EE] text-[#9B2C2C]' : 'bg-[#EDF3F1] text-[#4A6E65]'}`}>{hasFlags ? 'Review flags' : `#${visit.queueNumber}`}</span>
                    </span>
                    <span className="mt-1 block text-[10px] text-[#7A9A92]">Queue #{visit.queueNumber} · Shared {new Date(visit.grantedAt).toLocaleDateString()}</span>
                    <span className="mt-2 line-clamp-2 block text-[11px] leading-5 text-[#5A7870]">{visit.assessment?.summary || visit.answers?.[0]?.answer || 'Visit shared; summary is not available.'}</span>
                    <span className="mt-2.5 flex flex-wrap gap-1.5">
                      {hasFlags && visit.assessment.red_flags.map((flag, index) => <span key={`${flag}-${index}`} className="rounded-md bg-[#FEF4E5] px-2 py-0.5 text-[9px] font-semibold text-[#8A5D19]">{typeof flag === 'string' ? flag : flag.label || flag.name || 'Review flag'}</span>)}
                      {visit.documents?.length > 0 && <span className="rounded-md bg-[#E8F5F1] px-2 py-0.5 text-[9px] font-semibold text-[#0D7A63]">{visit.documents.length} record{visit.documents.length === 1 ? '' : 's'}</span>}
                    </span>
                  </span>
                </div>
              </button>
            )
          }) : <div className="px-2 py-5 text-xs leading-5 text-[#5A7870]">{search ? 'No shared visit matches your search.' : 'No active visits. Patients appear here after they approve sharing.'}</div>}
        </div>

        <div className="border-t border-[#E2EDEA] p-4">
          <section className="rounded-2xl bg-[#122E27] p-4 text-white shadow-sm">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-white p-2"><QRCodeSVG value={qrPayload} size={116} level="H" /></div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold">Your check-in QR</p>
                <p className="mt-1 text-[10px] leading-4 text-[#B2CEC6]">Patients can scan this or enter your doctor code.</p>
                <p className="mt-2.5 break-all font-mono text-[9px] text-[#8EDEC8]">{doctorCode || 'Code unavailable'}</p>
              </div>
            </div>
            <button type="button" onClick={copyCode} disabled={!doctorCode} className="mt-3 h-9 w-full rounded-xl bg-white/10 text-[10px] font-bold hover:bg-white/15 transition btn-lifted disabled:opacity-50">{copied ? 'Copied!' : 'Copy doctor code'}</button>
          </section>
          <div className="mt-4 flex items-center justify-between px-1">
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-[#1A3B34]">{doctorName}</p>
              <p className="mt-0.5 text-[10px] text-[#7A9A92]">{user?.doctorProfile?.specialty || 'Doctor workspace'}</p>
            </div>
            <button type="button" onClick={onSignOut} className="rounded-lg px-3 py-2 text-[10px] font-bold text-[#5A7870] hover:bg-[#EDF5F2] hover:text-[#1A3B34] transition btn-lifted-secondary">Log out</button>
          </div>
        </div>
      </aside>

      <section className="min-w-0">
        {selected ? <>
          <header className="flex flex-wrap items-center gap-4 border-b border-[#E2EDEA] bg-white px-6 py-5 lg:px-9">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[#122E27] text-sm font-bold text-white">{getInitials(selected.patientName)}</span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl font-bold tracking-[-0.03em] text-[#1A3B34] sm:text-2xl">{selected.patientName}</h1>
                <span className="rounded-full bg-[#E0F4EC] px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[#156B4A]">Access granted</span>
              </div>
              <p className="mt-1 text-[11px] text-[#5A7870]">Queue #{selected.queueNumber} · Shared {formatDate(selected.grantedAt)}</p>
            </div>
            <span className="rounded-xl border border-[#E2EDEA] bg-[#F8FAFA] px-4 py-2 text-[10px] font-semibold text-[#4A6E65]">Expires {formatDate(selected.expiresAt)}</span>
          </header>

          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDF3F1] bg-white px-6 py-3 lg:px-9">
            <p className={`text-xs font-semibold ${selected.queueStatus === 'in_consultation' ? 'text-[#0D7A63]' : 'text-[#5A7870]'}`}>
              {selected.queueStatus === 'in_consultation' ? 'Consultation in progress' : `Queue #${selected.queueNumber} · Waiting`}
            </p>
            <button
              type="button"
              disabled={consultationBusy || (selected.queueStatus !== 'in_consultation' && (activeConsultation || firstWaiting?.id !== selected.id))}
              onClick={toggleConsultation}
              className={`rounded-xl px-5 py-2.5 text-xs font-bold text-white shadow-xs transition btn-lifted disabled:cursor-not-allowed disabled:opacity-45 ${selected.queueStatus === 'in_consultation' ? 'bg-[#C44D44] hover:bg-[#AA3F37] btn-lifted-danger' : 'bg-[#0D7A63] hover:bg-[#0A6250]'}`}
            >
              {consultationBusy ? 'Updating…' : selected.queueStatus === 'in_consultation' ? 'End consultation' : 'Start consultation'}
            </button>
          </div>

          <nav className="flex gap-1 overflow-x-auto border-b border-[#E2EDEA] bg-white px-3 sm:px-5 lg:px-9" aria-label="Patient visit details">
            <TabButton active={activeTab === 'summary'} onClick={() => setActiveTab('summary')}>AI Summary</TabButton>
            <TabButton active={activeTab === 'documents'} onClick={() => setActiveTab('documents')}>Source Documents ({selected.documents?.length || 0})</TabButton>
            <TabButton active={activeTab === 'history'} onClick={() => setActiveTab('history')}>Visit History</TabButton>
            <button type="button" onClick={() => { setLoading(true); setRefreshKey((key) => key + 1) }} className="ml-auto my-2 shrink-0 rounded-lg border border-[#D5E4E0] bg-[#F8FAFA] px-3 text-[10px] font-bold text-[#0D7A63] hover:bg-[#E8F5F1] transition btn-lifted-secondary">Refresh</button>
          </nav>

          <div className="mx-auto max-w-6xl space-y-5 p-5 sm:p-7 lg:p-9 fade-up">
            {activeTab === 'summary' && <>
              {selected.assessment?.red_flags?.length > 0 && (
                <section className="rounded-[20px] border border-[#EFC5C0] bg-[#FEF0EE] p-5">
                  <p className="text-[10px] font-bold uppercase tracking-[.14em] text-[#9B2C2C]">Flags requiring physician attention</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {selected.assessment.red_flags.map((flag, index) => (
                      <span key={`${flag}-${index}`} className="rounded-full border border-[#EFC5C0] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#872624]">
                        {typeof flag === 'string' ? flag : flag.label || flag.name || JSON.stringify(flag)}
                      </span>
                    ))}
                  </div>
                </section>
              )}
              <section className="rounded-[20px] border border-[#E2EDEA] bg-white p-6 shadow-xs">
                <p className="text-[10px] font-bold uppercase tracking-[.14em] text-[#0D7A63]">AI-assisted visit summary</p>
                {selected.assessment?.summary ? <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-[#1A3B34]">{selected.assessment.summary}</p> : <p className="mt-3 text-sm leading-6 text-[#5A7870]">No completed assessment was saved for this visit.</p>}
                {(selected.assessment?.recommended_doctor || selected.assessment?.next_step) && (
                  <div className="mt-5 grid gap-4 border-t border-[#EDF3F1] pt-4 sm:grid-cols-2">
                    {selected.assessment.recommended_doctor && <div><p className="text-[10px] font-bold uppercase tracking-wider text-[#7A9A92]">Suggested clinician</p><p className="mt-1.5 text-xs font-semibold text-[#1A3B34]">{selected.assessment.recommended_doctor}</p></div>}
                    {selected.assessment.next_step && <div><p className="text-[10px] font-bold uppercase tracking-wider text-[#7A9A92]">Next step</p><p className="mt-1.5 text-xs leading-5 text-[#4A6E65]">{selected.assessment.next_step}</p></div>}
                  </div>
                )}
              </section>
              <div className="grid gap-4 xl:grid-cols-2">
                <section className="rounded-[20px] border border-[#E2EDEA] bg-white p-6 shadow-xs">
                  <p className="text-[10px] font-bold uppercase tracking-[.14em] text-[#5A7870]">Interview responses</p>
                  {selected.answers?.length ? (
                    <div className="mt-4 space-y-4">
                      {selected.answers.map((item, index) => (
                        <div key={`${item.created_at}-${index}`} className="border-b border-[#EDF3F1] pb-3 last:border-0 last:pb-0">
                          <p className="text-[10px] font-semibold text-[#7A9A92]">{item.question_text}</p>
                          <p className="mt-1.5 text-xs leading-5 text-[#1A3B34]">{item.answer}</p>
                        </div>
                      ))}
                    </div>
                  ) : <p className="mt-3 text-xs text-[#7A9A92]">No interview answers were included in this shared visit.</p>}
                </section>
                <section className="rounded-[20px] border border-[#E2EDEA] bg-white p-6 shadow-xs">
                  <p className="text-[10px] font-bold uppercase tracking-[.14em] text-[#5A7870]">Record findings</p>
                  {selected.documents?.length ? (
                    <div className="mt-4 space-y-4">
                      {selected.documents.map((document) => (
                        <div key={document.id} className="border-b border-[#EDF3F1] pb-3 last:border-0 last:pb-0">
                          <p className="text-xs font-bold text-[#1A3B34]">{document.file_name}</p>
                          <p className="mt-1 text-[10px] text-[#7A9A92]">{document.status} · {formatDate(document.uploaded_at)}</p>
                          <p className="mt-2 text-xs leading-5 text-[#4A6E65]">{document.analysis?.summary || document.analysis?.overview || 'No extracted summary is available for this record.'}</p>
                        </div>
                      ))}
                    </div>
                  ) : <p className="mt-3 text-xs text-[#7A9A92]">No uploaded records were included in this shared visit.</p>}
                </section>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] bg-[#122E27] px-6 py-5 text-white">
                <div>
                  <p className="text-sm font-bold">Patient-approved information</p>
                  <p className="mt-1 text-[10px] text-[#B2CEC6]">Interview and record details are shared for clinician review.</p>
                </div>
                <span className="rounded-full bg-white/10 px-3.5 py-2 text-[10px] font-bold text-[#8EDEC8]">{selected.answers?.length || 0} responses · {selected.documents?.length || 0} records</span>
              </div>
            </>}

            {activeTab === 'documents' && (
              <section>
                <div className="mb-5">
                  <h2 className="text-lg font-bold text-[#1A3B34]">Source documents</h2>
                  <p className="mt-1 text-xs text-[#5A7870]">Uploaded records approved by the patient, with extracted text and analysis when available.</p>
                </div>
                {selected.documents?.length ? (
                  <div className="space-y-4">
                    {selected.documents.map((document) => (
                      <article key={document.id} className="rounded-[20px] border border-[#E2EDEA] bg-white p-5 sm:p-6 shadow-xs">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <h3 className="text-sm font-bold text-[#1A3B34]">{document.file_name}</h3>
                            <p className="mt-1 text-[10px] text-[#7A9A92]">{document.status} · Uploaded {formatDate(document.uploaded_at)}</p>
                          </div>
                          {document.signedUrl && <a href={document.signedUrl} target="_blank" rel="noreferrer" className="rounded-lg bg-[#E8F5F1] px-3 py-2 text-[10px] font-bold text-[#0D7A63] hover:bg-[#D3EEE7] transition">View original</a>}
                        </div>
                        {document.analysis?.summary && (
                          <div className="mt-5 rounded-xl bg-[#F4F9F7] p-4">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-[#5A7870]">Document summary</p>
                            <p className="mt-2 text-xs leading-6 text-[#1A3B34]">{document.analysis.summary}</p>
                          </div>
                        )}
                        {document.analysis?.extracted_text && (
                          <details className="mt-4 rounded-xl border border-[#E2EDEA] p-4">
                            <summary className="cursor-pointer text-xs font-bold text-[#4A6E65]">Show extracted text</summary>
                            <p className="mt-3 whitespace-pre-wrap font-mono text-[11px] leading-6 text-[#4A6E65]">{document.analysis.extracted_text}</p>
                          </details>
                        )}
                      </article>
                    ))}
                  </div>
                ) : <EmptyPanel>No uploaded records were included in this shared visit.</EmptyPanel>}
              </section>
            )}

            {activeTab === 'history' && (
              <section>
                <div className="mb-5">
                  <h2 className="text-lg font-bold text-[#1A3B34]">Visit history</h2>
                  <p className="mt-1 text-xs text-[#5A7870]">Activity and answers from this patient-approved visit.</p>
                </div>
                <div className="rounded-[20px] border border-[#E2EDEA] bg-white p-6 shadow-xs">
                  <div className="border-l-2 border-[#D3E8E1] pl-5">
                    <div className="relative pb-6">
                      <span className="absolute -left-[26px] top-1 h-3 w-3 rounded-full bg-[#0D7A63] ring-4 ring-[#E8F5F1]"/>
                      <p className="text-xs font-bold text-[#1A3B34]">Visit shared with you</p>
                      <p className="mt-1 text-[10px] text-[#7A9A92]">{formatDate(selected.grantedAt)} · Queue #{selected.queueNumber}</p>
                    </div>
                    <div className="relative">
                      <span className="absolute -left-[26px] top-1 h-3 w-3 rounded-full bg-[#9BB9AF] ring-4 ring-[#F0F4F3]"/>
                      <p className="text-xs font-bold text-[#1A3B34]">Access expiry</p>
                      <p className="mt-1 text-[10px] text-[#7A9A92]">{formatDate(selected.expiresAt)}</p>
                    </div>
                  </div>
                  {selected.answers?.length > 0 && (
                    <div className="mt-7 border-t border-[#EDF3F1] pt-5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#5A7870]">Interview transcript</p>
                      <div className="mt-4 space-y-3">
                        {selected.answers.map((item, index) => (
                          <div key={`${item.created_at}-${index}`} className="rounded-xl bg-[#F8FAFA] border border-[#EDF3F1] p-4">
                            <p className="text-[10px] font-semibold text-[#7A9A92]">{item.question_text}</p>
                            <p className="mt-2 text-xs leading-5 text-[#1A3B34]">{item.answer}</p>
                            <p className="mt-2 text-[9px] text-[#8AAAA0]">{formatDate(item.created_at)}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </section>
            )}
          </div>
        </> : (
          <div className="grid min-h-screen place-items-center p-6">
            <div className="max-w-md text-center">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#E8F5F1] text-2xl text-[#0D7A63]">⌕</span>
              <h1 className="mt-5 text-xl font-bold text-[#1A3B34]">{loading ? 'Loading your patient queue' : 'No shared patient selected'}</h1>
              <p className="mt-2 text-sm leading-6 text-[#5A7870]">{error || 'A patient’s visit details will appear here after they approve sharing with you.'}</p>
              {!loading && <button type="button" onClick={() => { setLoading(true); setRefreshKey((key) => key + 1) }} className="mt-5 rounded-xl bg-[#0D7A63] px-5 py-3 text-xs font-bold text-white hover:bg-[#0A6250] transition">Refresh queue</button>}
            </div>
          </div>
        )}
      </section>
    </main>
  )
}
