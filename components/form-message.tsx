import type { ActionState } from '@/lib/types'

export function FormMessage({ state }: { state: ActionState }) {
  if (!state) return null
  if (state.error) return <p role="alert" className="text-sm text-destructive">{state.error}</p>
  if (state.ok) return <p role="status" className="text-sm text-green-700">{state.ok}</p>
  return null
}

export const selectClass =
  'h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50'
