'use client'

import { useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Building, Loader2, MapPin, Phone, UserCircle, Video } from 'lucide-react'
import { field, panel, primaryBtn } from '@/components/portal'
import { CONSULTANTS, MODES, TIMES } from '@/lib/appointments'
import { bookAppointment } from './actions'

const ICONS = { in_person_nyeri: Building, in_person_nairobi: MapPin, phone: Phone, video: Video }
const modes = MODES.map((m) => ({ ...m, icon: ICONS[m.key] }))

export function BookForm({ fee, preselect, minDate }: { fee: number; preselect: string | null; minDate: string }) {
  const router = useRouter()
  const [consultant, setConsultant] = useState<string | null>(CONSULTANTS.some((c) => c.key === preselect) ? preselect : null)
  const [mode, setMode] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const key = useRef<string | null>(null)                  // one booking, however many times the button is pressed
  const selected = CONSULTANTS.find((c) => c.key === consultant)

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    start(async () => {
      setError(null)
      key.current ??= crypto.randomUUID()
      const r = await bookAppointment({ key: key.current, consultant: consultant!, mode: mode!, date: String(f.get('date')), time: String(f.get('time')), purpose: String(f.get('purpose')) })
        .catch(() => ({ error: 'No connection. Check your internet and try again.' }))
      if ('error' in r) return setError(r.error)
      router.push(`/portal/pay/${r.invoiceId}`)
    })
  }

  return (
    <div className={`${panel} space-y-8`}>
      {/* Consultant selection */}
      <section>
        <p className="mb-4 text-xl font-semibold tracking-tight">Who would you like to see?</p>
        <div className="grid gap-3 md:grid-cols-2">
          {CONSULTANTS.map((c) => (
            <button
              key={c.key}
              type="button"
              aria-pressed={consultant === c.key}
              onClick={() => setConsultant(c.key)}
              className={`flex items-center gap-3 rounded-xl p-5 text-left ring-1 transition-colors ${
                consultant === c.key
                  ? 'bg-accent ring-2 ring-[#4A8C2A]'
                  : 'bg-card ring-border hover:bg-muted/50'
              }`}
            >
              <span className={`grid size-10 shrink-0 place-items-center rounded-full ${
                consultant === c.key ? 'bg-[#7ED957]/20 text-[#3F7A22]' : 'bg-muted text-muted-foreground'
              }`}>
                <UserCircle className="size-5" />
              </span>
              <div>
                <p className="text-base font-semibold">{c.name}</p>
                <p className="text-sm text-muted-foreground">{c.title}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Fee notice */}
      {selected && (
        <div className="flex items-center gap-3 rounded-xl border border-[#7ED957]/30 bg-[#7ED957]/5 px-5 py-4">
          <div className="flex-1">
            <p className="text-sm font-semibold">Initial consultation fee</p>
            <p className="text-xs text-muted-foreground">Your first appointment with {selected.name} includes a full wellness assessment.</p>
          </div>
          <p className="text-xl font-bold tabular-nums text-[#3F7A22]">Ksh {fee.toLocaleString()}</p>
        </div>
      )}

      {/* Mode selection */}
      {consultant && (
        <section>
          <p className="mb-4 text-xl font-semibold tracking-tight">How would you like to meet?</p>
          <div className="grid gap-3 md:grid-cols-2">
            {modes.map((m) => (
              <button
                key={m.key}
                type="button"
                aria-pressed={mode === m.key}
                onClick={() => setMode(m.key)}
                className={`flex items-center gap-3 rounded-xl p-5 text-left ring-1 transition-colors ${
                  mode === m.key
                    ? 'bg-accent ring-2 ring-[#4A8C2A]'
                    : 'bg-card ring-border hover:bg-muted/50'
                }`}
              >
                <span className={`grid size-10 shrink-0 place-items-center rounded-lg ${
                  mode === m.key ? 'bg-[#7ED957]/20 text-[#3F7A22]' : 'bg-muted text-muted-foreground'
                }`}>
                  <m.icon className="size-5" />
                </span>
                <div>
                  <p className="text-base font-semibold">{m.label}</p>
                  <p className="text-sm text-muted-foreground">{m.sub}</p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Booking form */}
      {consultant && mode && (
        <form onSubmit={submit} className="grid gap-5 border-t pt-7 md:grid-cols-2">
          <div>
            <label htmlFor="date" className="mb-2 block text-base font-medium">Day you prefer</label>
            <input id="date" name="date" type="date" required min={minDate} className={field} />
          </div>
          <div>
            <label htmlFor="time" className="mb-2 block text-base font-medium">Time you prefer</label>
            <select id="time" name="time" required defaultValue="" className={field}>
              <option value="" disabled>Select</option>
              {TIMES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div className="md:col-span-2">
            <label htmlFor="purpose" className="mb-2 block text-base font-medium">What do you need help with?</label>
            <textarea id="purpose" name="purpose" rows={3} maxLength={1000} placeholder="Briefly describe your concern"
              className={`${field} h-auto py-3`} />
          </div>
          {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-base text-red-800 md:col-span-2">{error}</p>}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 md:col-span-2">
            <button type="submit" disabled={pending} className={primaryBtn}>
              {pending && <Loader2 className="size-5 animate-spin" />}{pending ? 'Saving' : `Continue to pay Ksh ${fee.toLocaleString()}`}
            </button>
            <p className="text-base text-muted-foreground">You pay with M-Pesa on the next page.</p>
          </div>
        </form>
      )}
    </div>
  )
}
