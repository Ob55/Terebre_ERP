// Shown instantly while a page's data loads, so navigation never feels stuck.
export default function Loading() {
  return (
    <div className="animate-pulse space-y-6" aria-busy="true" aria-label="Loading">
      <div className="space-y-2">
        <div className="h-7 w-48 rounded-md bg-muted" />
        <div className="h-4 w-80 rounded-md bg-muted" />
      </div>
      <div className="h-9 w-72 rounded-md bg-muted" />
      <div className="space-y-2 rounded-lg border p-4">
        {Array.from({ length: 8 }, (_, i) => <div key={i} className="h-8 rounded bg-muted/70" />)}
      </div>
    </div>
  )
}
