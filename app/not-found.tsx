import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 font-sans">
      <h1 className="text-5xl font-bold text-foreground">404</h1>
      <p className="text-muted-foreground">Page not found</p>
      <Link href="/dashboard" className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90">
        Go to Dashboard
      </Link>
    </div>
  )
}
