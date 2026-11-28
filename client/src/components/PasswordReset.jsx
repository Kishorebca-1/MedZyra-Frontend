import { useState } from 'react'
import { resetPatientPassword } from '@/services/auth-actions'

export default function PasswordReset({ onGoHome }) {
  const token = new URLSearchParams(window.location.search).get('token') || ''
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setSuccess('')
    const formData = new FormData(event.currentTarget)
    const password = String(formData.get('password') || '').trim()
    const confirmPassword = String(formData.get('confirmPassword') || '').trim()

    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setPending(true)
    try {
      const result = await resetPatientPassword(token, password)
      if (!result.ok) {
        setError(result.error)
        return
      }
      setSuccess(result.message)
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#F8FAFA] px-5 py-12 text-[#1A3B34]">
      <section className="w-full max-w-md rounded-3xl border border-[#E2EDEA] bg-white p-7 shadow-[0_14px_40px_rgba(26,59,52,.06)] sm:p-9 fade-up">
        <a href="/" onClick={(event) => { event.preventDefault(); onGoHome() }} className="text-lg font-bold tracking-[-0.04em] text-[#1A3B34]">
          med<span className="text-[#0D7A63]">zyra</span>
        </a>
        <p className="mt-8 text-[10px] font-bold uppercase tracking-[.16em] text-[#0D7A63]">Account recovery</p>
        <h1 className="mt-2 text-3xl font-bold tracking-[-0.04em] text-[#1A3B34]">Choose a new password</h1>
        <p className="mt-2 text-sm leading-6 text-[#5A7870]">Enter a new password for your private MedZyra account.</p>

        {success ? (
          <div className="mt-6 space-y-5">
            <p role="status" className="rounded-xl border border-[#B8DED2] bg-[#E8F5F1] px-4 py-3 text-sm font-medium text-[#16614A]">{success}</p>
            <button type="button" onClick={onGoHome} className="h-12 w-full rounded-xl bg-[#0D7A63] text-sm font-bold text-white shadow-[0_4px_14px_rgba(13,122,99,.2)] hover:bg-[#0A6250] transition">Return to sign in</button>
          </div>
        ) : !token ? (
          <div className="mt-6 space-y-5">
            <p role="alert" className="rounded-xl border border-[#EFC5C0] bg-[#FEF0EE] px-4 py-3 text-sm font-medium text-[#872624]">This reset link is missing its token. Request a new password reset email.</p>
            <button type="button" onClick={onGoHome} className="h-12 w-full rounded-xl bg-[#0D7A63] text-sm font-bold text-white shadow-[0_4px_14px_rgba(13,122,99,.2)] hover:bg-[#0A6250] transition">Back to sign in</button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-[#4A6E65]">New password</span>
              <input name="password" type="password" autoComplete="new-password" minLength={8} required className="h-12 w-full rounded-xl border border-[#D5E4E0] bg-white px-4 text-sm text-[#1A3B34] placeholder-[#A0B4AE] outline-none transition focus:border-[#0D7A63] focus:ring-3 focus:ring-[#D3EEE7]" placeholder="At least 8 characters" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-[#4A6E65]">Confirm new password</span>
              <input name="confirmPassword" type="password" autoComplete="new-password" minLength={8} required className="h-12 w-full rounded-xl border border-[#D5E4E0] bg-white px-4 text-sm text-[#1A3B34] placeholder-[#A0B4AE] outline-none transition focus:border-[#0D7A63] focus:ring-3 focus:ring-[#D3EEE7]" placeholder="Repeat your new password" />
            </label>
            {error && <p role="alert" className="rounded-xl border border-[#EFC5C0] bg-[#FEF0EE] px-4 py-3 text-xs font-semibold text-[#872624]">{error}</p>}
            <button type="submit" disabled={pending} className="h-12 w-full rounded-xl bg-[#0D7A63] text-sm font-bold text-white shadow-[0_4px_14px_rgba(13,122,99,.2)] hover:bg-[#0A6250] transition disabled:opacity-60">{pending ? 'Updating password…' : 'Update password'}</button>
          </form>
        )}
      </section>
    </main>
  )
}
