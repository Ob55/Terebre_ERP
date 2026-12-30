import { dateTime } from '@/lib/format'
import { doseText } from '@/lib/patient'

export const PRESCRIPTION_FIELDS = 'id, created_at, doctor_name, note, cancelled_at, prescription_items(id, position, product_id, product_name, dose, days, instructions)'
export type Prescription = {
  id: string; created_at: string; doctor_name: string; note: string | null; cancelled_at: string | null
  prescription_items: { id: string; position: number; product_id: string; product_name: string; dose: string; days: number | null; instructions: string | null }[]
}

export function PrescriptionCard({ p, children }: { p: Prescription; children?: React.ReactNode }) {
  return (
    <article className={`space-y-3 py-4 first:pt-0 last:pb-0 ${p.cancelled_at ? 'opacity-60' : ''}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{p.doctor_name} · {dateTime(p.created_at)}</p>
        {p.cancelled_at && <span className="rounded-full bg-red-50 px-2.5 py-1 text-xs font-medium text-red-800">Cancelled. Do not follow this one.</span>}
      </div>
      <ul className="space-y-2">
        {[...p.prescription_items].sort((a, b) => a.position - b.position).map((i) => (
          <li key={i.id} className="flex items-start justify-between gap-4 rounded-lg bg-muted/50 px-3 py-2.5 text-sm">
            <div className="min-w-0">
              <p className={`font-medium ${p.cancelled_at ? 'line-through' : ''}`}>{i.product_name}</p>
              <p className="text-muted-foreground">{doseText(i.dose)}{i.days && `, for ${i.days} ${i.days === 1 ? 'day' : 'days'}`}</p>
              {i.instructions && <p className="break-words text-muted-foreground">{i.instructions}</p>}
            </div>
            <span className="shrink-0 font-semibold tabular-nums">{i.dose.replace('x', ' × ')}</span>
          </li>
        ))}
      </ul>
      {p.note && <p className="whitespace-pre-wrap break-words text-sm">{p.note}</p>}
      {children}
    </article>
  )
}
