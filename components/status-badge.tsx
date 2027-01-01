import { cn } from '@/lib/utils'

const TONE: Record<string, string> = {
  paid: 'bg-green-100 text-green-800',
  delivered: 'bg-green-100 text-green-800',
  matched: 'bg-green-100 text-green-800',
  active: 'bg-green-100 text-green-800',
  part_paid: 'bg-amber-100 text-amber-800',
  credit: 'bg-sky-100 text-sky-800',
  awaiting_payment: 'bg-amber-100 text-amber-800',
  booked: 'bg-green-100 text-green-800',
  unpaid: 'bg-slate-100 text-slate-700',
  open: 'bg-slate-100 text-slate-700',
  overdue: 'bg-red-100 text-red-700',
  unmatched: 'bg-red-100 text-red-700',
  void: 'bg-zinc-200 text-zinc-500 line-through',
  cancelled: 'bg-zinc-200 text-zinc-500',
  inactive: 'bg-zinc-200 text-zinc-500',
  sent: 'bg-green-100 text-green-800',
  logged: 'bg-sky-100 text-sky-800',
  failed: 'bg-red-100 text-red-700',
  success: 'bg-green-100 text-green-800',
  sent_prompt: 'bg-slate-100 text-slate-700',
  low_stock: 'bg-red-100 text-red-700',
  made_to_order: 'bg-violet-100 text-violet-800',
  draft: 'bg-slate-100 text-slate-700',
  submitted: 'bg-sky-100 text-sky-800',
  accepted: 'bg-indigo-100 text-indigo-800',
  in_production: 'bg-violet-100 text-violet-800',
  ready: 'bg-amber-100 text-amber-800',
  received: 'bg-green-100 text-green-800',
  closed: 'bg-zinc-200 text-zinc-600',
  rejected: 'bg-red-100 text-red-700',
  approved: 'bg-indigo-100 text-indigo-800',
  disputed: 'bg-red-100 text-red-700',
  grn: 'bg-green-100 text-green-800',
  delivery: 'bg-slate-100 text-slate-700',
  adjustment: 'bg-amber-100 text-amber-800',
  opening: 'bg-sky-100 text-sky-800',
  reversal: 'bg-zinc-200 text-zinc-600',
}

export const statusLabel = (s: string) => s.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase())

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <span className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap', TONE[status] ?? 'bg-slate-100 text-slate-700', className)}>
      {statusLabel(status)}
    </span>
  )
}
