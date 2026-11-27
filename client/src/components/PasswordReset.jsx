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
    <main className="grid min-h-screen place-items-center bg-[#f7faf8] px-5 py-12 text-[#173f35]">
      <section className="w-full max-w-md rounded-3xl border border-[#dfe8e5] bg-white p-7 shadow-sm sm:p-9">
        <a href="/" onClick={(event) => { event.preventDefault(); onGoHome() }} className="text-sm font-black tracking-tight text-[#0c765f]">MedZyra</a>
        <p className="mt-8 text-[10px] font-bold uppercase tracking-[.15em] text-[#4a836f]">Account recovery</p>
        <h1 className="mt-2 text-3xl font-bold tracking-[-.04em]">Choose a new password</h1>
        <p className="mt-2 text-sm leading-6 text-[#748b84]">Enter a new password for your MedZyra account.</p>

        {success ? (
          <div className="mt-6 space-y-5">
            <p role="status" className="rounded-xl border border-[#cbe6dc] bg-[#edf8f4] px-4 py-3 text-sm font-medium text-[#1f6b56]">{success}</p>
            <button type="button" onClick={onGoHome} className="h-12 w-full rounded-xl bg-[#0c765f] text-sm font-bold text-white">Return to sign in</button>
          </div>
        ) : !token ? (
          <div className="mt-6 space-y-5">
            <p role="alert" className="rounded-xl border border-[#efcfc5] bg-[#fff3ef] px-4 py-3 text-sm font-medium text-[#a34e38]">This reset link is missing its token. Request a new password reset email.</p>
            <button type="button" onClick={onGoHome} className="h-12 w-full rounded-xl bg-[#0c765f] text-sm font-bold text-white">Back to sign in</button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4">
            <label className="block">
              <span className="mb-2 block text-xs font-bold text-[#4b675f]">New password</span>
              <input name="password" type="password" autoComplete="new-password" minLength={8} required className="h-12 w-full rounded-xl border border-[#d6e1dd] bg-white px-4 text-sm outline-none focus:border-[#65a994]" placeholder="At least 8 characters" />
            </label>
            <label className="block">
              <span className="mb-2 block text-xs font-bold text-[#4b675f]">Confirm new password</span>
              <input name="confirmPassword" type="password" autoComplete="new-password" minLength={8} required className="h-12 w-full rounded-xl border border-[#d6e1dd] bg-white px-4 text-sm outline-none focus:border-[#65a994]" placeholder="Repeat your new password" />
            </label>
            {error && <p role="alert" className="rounded-xl border border-[#efcfc5] bg-[#fff3ef] px-4 py-3 text-xs font-semibold text-[#a34e38]">{error}</p>}
            <button type="submit" disabled={pending} className="h-12 w-full rounded-xl bg-[#0c765f] text-sm font-bold text-white disabled:opacity-60">{pending ? 'Updating password…' : 'Update password'}</button>
          </form>
        )}
      </section>
    </main>
  )
}
