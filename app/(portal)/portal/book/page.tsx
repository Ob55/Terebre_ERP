'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Calendar, MapPin, Phone, Video, Building } from 'lucide-react'

export default function BookPage() {
  const [mode, setMode] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)

  const modes = [
    { key: 'in_person_nyeri', icon: Building, label: 'In person (Nyeri)', sub: 'Visit SAMTECH in Nyeri' },
    { key: 'in_person_nairobi', icon: MapPin, label: 'In person (Nairobi)', sub: 'At Sharp Center, Muthaiga' },
    { key: 'phone', icon: Phone, label: 'Phone call', sub: '15-30 minute consultation' },
    { key: 'video', icon: Video, label: 'Video call', sub: 'Google Meet or WhatsApp' },
  ] as const

  if (submitted) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Link href="/portal" className="grid size-8 place-items-center rounded-lg hover:bg-muted">
            <ArrowLeft className="size-4" />
          </Link>
          <h1 className="text-xl font-semibold">Appointment Requested</h1>
        </div>
        <div className="rounded-2xl bg-white p-6 text-center shadow-sm ring-1 ring-black/[0.06]">
          <div className="mx-auto mb-4 grid size-14 place-items-center rounded-full bg-[#7ED957]/15">
            <Calendar className="size-6 text-[#3F7A22]" />
          </div>
          <h2 className="text-lg font-semibold">Request sent</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            We will confirm your appointment within one working day.
            You will receive an SMS with the confirmed date and time.
          </p>
          <Link
            href="/portal"
            className="mt-6 inline-flex h-10 items-center justify-center rounded-xl bg-[#7ED957] px-6 text-sm font-medium text-white transition-colors hover:bg-[#6BC448]"
          >
            Back to home
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/portal" className="grid size-8 place-items-center rounded-lg hover:bg-muted">
          <ArrowLeft className="size-4" />
        </Link>
        <div>
          <h1 className="text-xl font-semibold">Book Dr Githae</h1>
          <p className="text-sm text-muted-foreground">Schedule a consultation</p>
        </div>
      </div>

      {/* Mode selection */}
      <section>
        <p className="mb-3 text-sm font-medium">How would you like to meet?</p>
        <div className="grid gap-2">
          {modes.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => setMode(m.key)}
              className={`flex items-center gap-3 rounded-xl p-3.5 text-left ring-1 transition-all ${
                mode === m.key
                  ? 'bg-[#7ED957]/10 ring-[#7ED957] shadow-sm'
                  : 'bg-white ring-black/[0.06] hover:bg-muted/50'
              }`}
            >
              <span className={`grid size-10 shrink-0 place-items-center rounded-lg ${
                mode === m.key ? 'bg-[#7ED957]/20 text-[#3F7A22]' : 'bg-muted text-muted-foreground'
              }`}>
                <m.icon className="size-5" />
              </span>
              <div>
                <p className="text-sm font-medium">{m.label}</p>
                <p className="text-xs text-muted-foreground">{m.sub}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Booking form */}
      {mode && (
        <section className="space-y-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/[0.06]">
          <div>
            <label htmlFor="name" className="mb-1 block text-sm font-medium">Your name</label>
            <input id="name" type="text" placeholder="Full name"
              className="h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-[#7ED957]/50" />
          </div>
          <div>
            <label htmlFor="phone" className="mb-1 block text-sm font-medium">Phone number</label>
            <input id="phone" type="tel" placeholder="07XX XXX XXX"
              className="h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-[#7ED957]/50" />
          </div>
          <div>
            <label htmlFor="date" className="mb-1 block text-sm font-medium">Preferred date</label>
            <input id="date" type="date"
              className="h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-[#7ED957]/50" />
          </div>
          <div>
            <label htmlFor="purpose" className="mb-1 block text-sm font-medium">What do you need help with?</label>
            <textarea id="purpose" rows={3} placeholder="Briefly describe your concern"
              className="w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#7ED957]/50" />
          </div>
          <button
            type="button"
            onClick={() => setSubmitted(true)}
            className="h-11 w-full rounded-xl bg-[#7ED957] text-sm font-semibold text-white transition-colors hover:bg-[#6BC448]"
          >
            Request appointment
          </button>
        </section>
      )}

      <p className="text-center text-xs text-muted-foreground">
        Keep taking the medicines your doctor prescribed. Talk to your doctor before changing anything.
      </p>
    </div>
  )
}
