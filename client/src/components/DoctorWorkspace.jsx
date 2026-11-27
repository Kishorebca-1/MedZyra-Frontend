import { useEffect, useMemo, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { endDoctorConsultation, fetchDoctorShares, startDoctorConsultation } from '@/services/api'

const formatDate = (value) => value ? new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '—'
const getInitials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'P'

function TabButton({ active, children, onClick }) {
  return <button type="button" onClick={onClick} className={`shrink-0 whitespace-nowrap border-b-2 px-3 py-4 text-xs font-semibold transition sm:px-4 ${active ? 'border-[#08775f] text-[#08775f]' : 'border-transparent text-[#69817a] hover:text-[#17483d]'}`}>{children}</button>
}

function EmptyPanel({ children }) {
  return <div className="rounded-2xl border border-dashed border-[#d6e3de] bg-white p-8 text-sm leading-6 text-[#718880]">{children}</div>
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
    <main className="min-h-screen overflow-x-clip bg-[#f3f7f5] text-[#173f35] lg:grid lg:grid-cols-[390px_minmax(0,1fr)]">
      <aside className="flex min-h-0 flex-col border-r border-[#dfe8e4] bg-white lg:min-h-screen">
        <div className="border-b border-[#e3ebe8] px-6 py-6">
          <div className="flex items-start justify-between gap-4">
            <div><p className="text-xl font-bold tracking-[-.03em]">Patient queue</p><p className="mt-2 text-[11px] text-[#789088]">Patient-approved shared visits</p></div>
            <span className="rounded-full bg-[#e8f4f0] px-3 py-1.5 text-[10px] font-bold text-[#277960]">{visits.length} active</span>
          </div>
          <div className="relative mt-5"><span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#58776d]">⌕</span><input aria-label="Search name or queue number" value={search} onChange={(event) => setSearch(event.target.value)} className="h-12 w-full rounded-2xl border border-[#dce7e2] bg-[#f8faf9] pl-10 pr-4 text-xs outline-none focus:border-[#75b49f]" placeholder="Search name or queue number" /></div>
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto px-4 py-4">
          {error && <p role="alert" className="rounded-xl border border-[#f1d3c8] bg-[#fff4ef] p-3 text-xs leading-5 text-[#a34e38]">{error}</p>}
          {loading ? <p className="px-3 py-5 text-xs text-[#789088]">Loading shared visits…</p> : visibleVisits.length ? visibleVisits.map((visit) => {
            const isSelected = selected?.id === visit.id
              const hasFlags = Array.isArray(visit.assessment?.red_flags) && visit.assessment.red_flags.length > 0
            return <button type="button" key={visit.id} onClick={() => { setSelectedId(visit.id); setActiveTab('summary') }} className={`w-full rounded-[20px] border p-4 text-left transition ${isSelected ? 'border-[#71b69f] bg-[#eff8f4]' : 'border-transparent bg-white hover:border-[#e0eae5] hover:bg-[#f9fbfa]'}`}>
              <div className="flex items-start gap-3"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#17483d] text-[11px] font-bold text-white">{getInitials(visit.patientName)}</span><span className="min-w-0 flex-1"><span className="flex items-center justify-between gap-2"><span className="truncate text-sm font-bold">{visit.patientName}</span><span className={`rounded-full px-2.5 py-1 text-[9px] font-bold ${hasFlags ? 'bg-[#fff0eb] text-[#b55237]' : 'bg-[#edf3f1] text-[#617b72]'}`}>{hasFlags ? 'Review flags' : `#${visit.queueNumber}`}</span></span><span className="mt-1 block text-[10px] text-[#789088]">Queue #{visit.queueNumber} · Shared {new Date(visit.grantedAt).toLocaleDateString()}</span><span className="mt-2 line-clamp-2 block text-[11px] leading-5 text-[#668078]">{visit.assessment?.summary || visit.answers?.[0]?.answer || 'Visit shared; summary is not available.'}</span><span className="mt-3 flex flex-wrap gap-1.5">{hasFlags && visit.assessment.red_flags.map((flag, index) => <span key={`${flag}-${index}`} className="rounded-md bg-[#fff2dc] px-2 py-1 text-[8px] font-semibold text-[#956325]">{typeof flag === 'string' ? flag : flag.label || flag.name || 'Review flag'}</span>)}{visit.documents?.length > 0 && <span className="rounded-md bg-[#edf4f2] px-2 py-1 text-[8px] font-semibold text-[#55746b]">{visit.documents.length} record{visit.documents.length === 1 ? '' : 's'}</span>}</span></span></div>
            </button>
          }) : <div className="px-2 py-5 text-xs leading-5 text-[#789088]">{search ? 'No shared visit matches your search.' : 'No active visits. Patients appear here after they approve sharing.'}</div>}
        </div>

        <div className="border-t border-[#e3ebe8] p-4">
          <section className="rounded-2xl bg-[#16483d] p-4 text-white">
            <div className="flex items-center gap-3"><div className="rounded-xl bg-white p-2"><QRCodeSVG value={qrPayload} size={122} level="H" /></div><div className="min-w-0 flex-1"><p className="text-xs font-bold">Your check-in QR</p><p className="mt-1 text-[9px] leading-4 text-white/65">Patients can scan this or enter your doctor code.</p><p className="mt-3 break-all font-mono text-[9px] text-[#91ddc4]">{doctorCode || 'Code unavailable'}</p></div></div>
            <button type="button" onClick={copyCode} disabled={!doctorCode} className="mt-3 h-9 w-full rounded-xl bg-white/10 text-[10px] font-bold hover:bg-white/15 disabled:opacity-50">{copied ? 'Copied' : 'Copy doctor code'}</button>
          </section>
          <div className="mt-4 flex items-center justify-between px-1"><div className="min-w-0"><p className="truncate text-xs font-bold">{doctorName}</p><p className="mt-1 text-[9px] text-[#789088]">{user?.doctorProfile?.specialty || 'Doctor workspace'}</p></div><button type="button" onClick={onSignOut} className="rounded-lg px-3 py-2 text-[10px] font-bold text-[#617b72] hover:bg-[#f3f7f5]">Log out</button></div>
        </div>
      </aside>

      <section className="min-w-0">
        {selected ? <>
          <header className="flex flex-wrap items-center gap-4 border-b border-[#e1e9e5] bg-white px-6 py-5 lg:px-9">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[#17483d] text-sm font-bold text-white">{getInitials(selected.patientName)}</span>
            <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h1 className="text-xl font-bold tracking-[-.03em] sm:text-2xl">{selected.patientName}</h1><span className="rounded-md bg-[#e2f1ec] px-2.5 py-1 text-[8px] font-bold uppercase tracking-wide text-[#277960]">Access granted</span></div><p className="mt-1 text-[11px] text-[#789088]">Queue #{selected.queueNumber} · Shared {formatDate(selected.grantedAt)}</p></div>
            <span className="rounded-xl bg-[#f1f7f4] px-4 py-2.5 text-[10px] font-semibold text-[#55746b]">Access expires {formatDate(selected.expiresAt)}</span>
          </header>

          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e4ece8] bg-white px-6 py-3 lg:px-9">
            <p className={`text-xs font-semibold ${selected.queueStatus === 'in_consultation' ? 'text-[#17694f]' : 'text-[#69817a]'}`}>
              {selected.queueStatus === 'in_consultation' ? 'Consultation in progress' : `Queue #${selected.queueNumber} · Waiting`}
            </p>
            <button
              type="button"
              disabled={consultationBusy || (selected.queueStatus !== 'in_consultation' && (activeConsultation || firstWaiting?.id !== selected.id))}
              onClick={toggleConsultation}
              className={`rounded-xl px-5 py-3 text-[10px] font-bold text-white disabled:cursor-not-allowed disabled:opacity-45 ${selected.queueStatus === 'in_consultation' ? 'bg-[#a54f3c] hover:bg-[#913f2e]' : 'bg-[#08775f] hover:bg-[#06644f]'}`}
            >
              {consultationBusy ? 'Updating…' : selected.queueStatus === 'in_consultation' ? 'End consultation' : 'Start consultation'}
            </button>
          </div>

          <nav className="flex gap-1 overflow-x-auto border-b border-[#e1e9e5] bg-white px-3 sm:px-5 lg:px-9" aria-label="Patient visit details">
            <TabButton active={activeTab === 'summary'} onClick={() => setActiveTab('summary')}>AI Summary</TabButton>
            <TabButton active={activeTab === 'documents'} onClick={() => setActiveTab('documents')}>Source Documents ({selected.documents?.length || 0})</TabButton>
            <TabButton active={activeTab === 'history'} onClick={() => setActiveTab('history')}>Visit History</TabButton>
            <button type="button" onClick={() => { setLoading(true); setRefreshKey((key) => key + 1) }} className="ml-auto my-2 shrink-0 rounded-lg border border-[#dce7e2] px-3 text-[10px] font-bold text-[#277960]">Refresh</button>
          </nav>

          <div className="mx-auto max-w-6xl space-y-5 p-5 sm:p-7 lg:p-9">
            {activeTab === 'summary' && <>
              {selected.assessment?.red_flags?.length > 0 && <section className="rounded-[20px] border border-[#f0cbb9] bg-[#fff7f2] p-5"><p className="text-[9px] font-bold uppercase tracking-[.13em] text-[#ad563c]">Flags requiring physician attention</p><div className="mt-3 flex flex-wrap gap-2">{selected.assessment.red_flags.map((flag, index) => <span key={`${flag}-${index}`} className="rounded-full bg-white px-3 py-2 text-[10px] font-semibold text-[#8e4e37]">{typeof flag === 'string' ? flag : flag.label || flag.name || JSON.stringify(flag)}</span>)}</div></section>}
              <section className="rounded-[20px] border border-[#dce7e2] bg-white p-6"><p className="text-[9px] font-bold uppercase tracking-[.13em] text-[#64847a]">AI-assisted visit summary</p>{selected.assessment?.summary ? <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-[#31594f]">{selected.assessment.summary}</p> : <p className="mt-3 text-sm leading-6 text-[#789088]">No completed assessment was saved for this visit.</p>}{(selected.assessment?.recommended_doctor || selected.assessment?.next_step) && <div className="mt-5 grid gap-4 border-t border-[#e9efec] pt-4 sm:grid-cols-2">{selected.assessment.recommended_doctor && <div><p className="text-[9px] font-bold uppercase tracking-wider text-[#789088]">Suggested clinician</p><p className="mt-2 text-xs text-[#31594f]">{selected.assessment.recommended_doctor}</p></div>}{selected.assessment.next_step && <div><p className="text-[9px] font-bold uppercase tracking-wider text-[#789088]">Next step</p><p className="mt-2 text-xs leading-5 text-[#31594f]">{selected.assessment.next_step}</p></div>}</div>}</section>
              <div className="grid gap-4 xl:grid-cols-2">
                <section className="rounded-[20px] border border-[#dce7e2] bg-white p-6"><p className="text-[9px] font-bold uppercase tracking-[.13em] text-[#64847a]">Interview responses</p>{selected.answers?.length ? <div className="mt-4 space-y-4">{selected.answers.map((item, index) => <div key={`${item.created_at}-${index}`} className="border-b border-[#edf1ef] pb-3 last:border-0 last:pb-0"><p className="text-[9px] font-semibold text-[#789088]">{item.question_text}</p><p className="mt-1.5 text-xs leading-5 text-[#31594f]">{item.answer}</p></div>)}</div> : <p className="mt-3 text-xs text-[#789088]">No interview answers were included in this shared visit.</p>}</section>
                <section className="rounded-[20px] border border-[#dce7e2] bg-white p-6"><p className="text-[9px] font-bold uppercase tracking-[.13em] text-[#64847a]">Record findings</p>{selected.documents?.length ? <div className="mt-4 space-y-4">{selected.documents.map((document) => <div key={document.id} className="border-b border-[#edf1ef] pb-3 last:border-0 last:pb-0"><p className="text-xs font-bold text-[#31594f]">{document.file_name}</p><p className="mt-1 text-[9px] text-[#789088]">{document.status} · {formatDate(document.uploaded_at)}</p><p className="mt-2 text-xs leading-5 text-[#55746b]">{document.analysis?.summary || document.analysis?.overview || 'No extracted summary is available for this record.'}</p></div>)}</div> : <p className="mt-3 text-xs text-[#789088]">No uploaded records were included in this shared visit.</p>}</section>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] bg-[#16483d] px-6 py-5 text-white"><div><p className="text-sm font-bold">Patient-approved information</p><p className="mt-1 text-[10px] text-white/65">Interview and record details are shared for clinician review.</p></div><span className="rounded-full bg-white/10 px-3 py-2 text-[9px] font-bold">{selected.answers?.length || 0} responses · {selected.documents?.length || 0} records</span></div>
            </>}

            {activeTab === 'documents' && <section><div className="mb-5"><h2 className="text-lg font-bold">Source documents</h2><p className="mt-1 text-xs text-[#789088]">Uploaded records approved by the patient, with extracted text and analysis when available.</p></div>{selected.documents?.length ? <div className="space-y-4">{selected.documents.map((document) => <article key={document.id} className="rounded-[20px] border border-[#dce7e2] bg-white p-5 sm:p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-sm font-bold">{document.file_name}</h3><p className="mt-1 text-[10px] text-[#789088]">{document.status} · Uploaded {formatDate(document.uploaded_at)}</p></div>{document.signedUrl && <a href={document.signedUrl} target="_blank" rel="noreferrer" className="rounded-lg bg-[#e9f4f0] px-3 py-2 text-[10px] font-bold text-[#277960]">View original</a>}</div>{document.analysis?.summary && <div className="mt-5 rounded-xl bg-[#f3f8f5] p-4"><p className="text-[9px] font-bold uppercase tracking-wider text-[#64847a]">Document summary</p><p className="mt-2 text-xs leading-6 text-[#31594f]">{document.analysis.summary}</p></div>}{document.analysis?.extracted_text && <details className="mt-4 rounded-xl border border-[#e6eeea] p-4"><summary className="cursor-pointer text-xs font-bold text-[#55746b]">Show extracted text</summary><p className="mt-3 whitespace-pre-wrap text-[11px] leading-6 text-[#55746b]">{document.analysis.extracted_text}</p></details>}</article>)}</div> : <EmptyPanel>No uploaded records were included in this shared visit.</EmptyPanel>}</section>}

            {activeTab === 'history' && <section><div className="mb-5"><h2 className="text-lg font-bold">Visit history</h2><p className="mt-1 text-xs text-[#789088]">Activity and answers from this patient-approved visit.</p></div><div className="rounded-[20px] border border-[#dce7e2] bg-white p-6"><div className="border-l-2 border-[#cfe3dc] pl-5"><div className="relative pb-6"><span className="absolute -left-[26px] top-1 h-3 w-3 rounded-full bg-[#0c765f] ring-4 ring-[#e7f3ef]"/><p className="text-xs font-bold">Visit shared with you</p><p className="mt-1 text-[10px] text-[#789088]">{formatDate(selected.grantedAt)} · Queue #{selected.queueNumber}</p></div><div className="relative"><span className="absolute -left-[26px] top-1 h-3 w-3 rounded-full bg-[#9bb9af] ring-4 ring-[#eef4f1]"/><p className="text-xs font-bold">Access expiry</p><p className="mt-1 text-[10px] text-[#789088]">{formatDate(selected.expiresAt)}</p></div></div>{selected.answers?.length > 0 && <div className="mt-7 border-t border-[#e9efec] pt-5"><p className="text-[9px] font-bold uppercase tracking-wider text-[#64847a]">Interview transcript</p><div className="mt-4 space-y-4">{selected.answers.map((item, index) => <div key={`${item.created_at}-${index}`} className="rounded-xl bg-[#f6f9f7] p-4"><p className="text-[9px] font-semibold text-[#789088]">{item.question_text}</p><p className="mt-2 text-xs leading-5 text-[#31594f]">{item.answer}</p><p className="mt-2 text-[9px] text-[#94a59f]">{formatDate(item.created_at)}</p></div>)}</div></div>}</div></section>}
          </div>
        </> : <div className="grid min-h-screen place-items-center p-6"><div className="max-w-md text-center"><span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#e4f1ec] text-2xl text-[#277960]">⌕</span><h1 className="mt-5 text-xl font-bold">{loading ? 'Loading your patient queue' : 'No shared patient selected'}</h1><p className="mt-2 text-sm leading-6 text-[#789088]">{error || 'A patient’s visit details will appear here after they approve sharing with you.'}</p>{!loading && <button type="button" onClick={() => { setLoading(true); setRefreshKey((key) => key + 1) }} className="mt-5 rounded-xl bg-[#0c765f] px-5 py-3 text-xs font-bold text-white">Refresh queue</button>}</div></div>}
      </section>
    </main>
  )
}
