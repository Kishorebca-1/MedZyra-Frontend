export default function NotFound({ onGoHome }) {
  return (
    <main className="mx-auto flex min-h-[50vh] max-w-2xl flex-col items-center justify-center px-8 py-16 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">Page Not Found</h1>
      <p className="mt-4 text-zinc-600">
        The page you&apos;re looking for doesn&apos;t exist or has been moved.
      </p>
      <a
        className="mt-6 font-medium text-blue-600 underline-offset-4 hover:underline"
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
    </main>
  )
}
