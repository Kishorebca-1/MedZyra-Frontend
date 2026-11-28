export default function NotFound({ onGoHome }) {
  return (
    <main className="grid min-h-screen place-items-center bg-[#F8FAFA] px-6 py-16 text-center text-[#1A3B34]">
      <div className="max-w-md rounded-3xl border border-[#E2EDEA] bg-white p-8 shadow-[0_14px_40px_rgba(26,59,52,.06)] fade-up">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#E8F5F1] text-lg font-bold text-[#0D7A63]">404</span>
        <h1 className="mt-5 text-2xl font-bold tracking-[-0.03em]">Page not found</h1>
        <p className="mt-2.5 text-sm leading-6 text-[#5A7870]">
          The page you&apos;re looking for doesn&apos;t exist or has been moved.
        </p>
        <a
          className="mt-6 inline-flex h-11 items-center justify-center rounded-xl bg-[#0D7A63] px-6 text-xs font-bold text-white shadow-[0_4px_14px_rgba(13,122,99,.2)] hover:bg-[#0A6250] transition"
          href="/"
          onClick={(event) => {
            if (onGoHome) {
              event.preventDefault()
              onGoHome()
            }
          }}
        >
          &larr; Back to Home
        </a>
      </div>
    </main>
  )
}
