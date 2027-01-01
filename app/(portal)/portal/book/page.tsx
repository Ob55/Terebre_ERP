'use client'

import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { HelpPanel, PortalHead, Split, field, panel, primaryBtn } from '@/components/portal'
import { MapPin, Phone, Video, Building, UserCircle } from 'lucide-react'

const CONSULTANTS = [
  { key: 'dr-githae', name: 'Dr Githae', title: 'Herbal Medicine Specialist', fee: 2000 },
  { key: 'nutritionist', name: 'Nutritionist', title: 'Diet & Wellness Consultant', fee: 2000 },
] as const

export default function BookPage() {
  return (
    <Suspense>
      <BookForm />
    </Suspense>
  )
}

function BookForm() {
  const params = useSearchParams()
  const preselect = params.get('consultant')
  const [consultant, setConsultant] = useState<string | null>(
    CONSULTANTS.some((c) => c.key === preselect) ? preselect : null
  )
  const [mode, setMode] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)

  const selected = CONSULTANTS.find((c) => c.key === consultant)

  const modes = [
    { key: 'in_person_nyeri', icon: Building, label: 'In person (Nyeri)', sub: 'Visit SAMTECH in Nyeri' },
    { key: 'in_person_nairobi', icon: MapPin, label: 'In person (Nairobi)', sub: 'At Sharp Center, Muthaiga' },
    { key: 'phone', icon: Phone, label: 'Phone call', sub: '15\u201330 minute consultation' },
    { key: 'video', icon: Video, label: 'Video call', sub: 'Google Meet or WhatsApp' },
  ] as const

  if (submitted) {
    return (
      <div>
        <PortalHead title="Appointment requested" />
        <div className={`${panel} md:p-10`}>
          <h2 className="text-2xl font-semibold tracking-tight">Request sent</h2>
          <p className="mt-2 max-w-[60ch] text-base text-muted-foreground">
            We will confirm your appointment within one working day.
            We will contact you with the confirmed date and time.
          </p>
          {selected && (
            <p className="mt-3 text-base font-medium">
              Consultation fee: <span className="tabular-nums">Ksh {selected.fee.toLocaleString()}</span>
            </p>
          )}
          <Link
            href="/portal"
            className={`${primaryBtn} mt-6`}
          >
            Back to home
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div>
      <PortalHead title="Book a 1:1 appointment">Talk to a specialist in person, by phone or by video.</PortalHead>
      <Split>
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
          <p className="text-xl font-bold tabular-nums text-[#3F7A22]">Ksh {selected.fee.toLocaleString()}</p>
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
        <section className="grid gap-5 border-t pt-7 md:grid-cols-3">
          <div>
            <label htmlFor="name" className="mb-2 block text-base font-medium">Your name</label>
            <input id="name" type="text" placeholder="Full name"
              className={field} />
          </div>
          <div>
            <label htmlFor="phone" className="mb-2 block text-base font-medium">Phone number</label>
            <input id="phone" type="tel" placeholder="07XX XXX XXX"
              className={field} />
          </div>
          <div>
            <label htmlFor="date" className="mb-2 block text-base font-medium">Preferred date</label>
            <input id="date" type="date"
              className={field} />
          </div>
          <div className="md:col-span-3">
            <label htmlFor="purpose" className="mb-2 block text-base font-medium">What do you need help with?</label>
            <textarea id="purpose" rows={3} placeholder="Briefly describe your concern"
              className={`${field} h-auto py-3`} />
          </div>
          <div className="flex items-center justify-between gap-4 md:col-span-3">
            <button
              type="button"
              onClick={() => setSubmitted(true)}
              className={primaryBtn}
            >
              Request appointment &middot; Ksh {selected?.fee.toLocaleString()}
            </button>
            <p className="text-xs text-muted-foreground">Fee is shown before payment. M-Pesa accepted.</p>
          </div>
        </section>
      )}

        </div>
        <aside className="space-y-6">
          <p className="rounded-2xl bg-accent p-6 text-base leading-relaxed text-accent-foreground">Keep taking the medicines your doctor prescribed. Talk to your doctor before changing anything.</p>
          <HelpPanel />
        </aside>
      </Split>
    </div>
  )
}
