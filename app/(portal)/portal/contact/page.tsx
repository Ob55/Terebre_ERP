'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, MessageCircle, HelpCircle, AlertCircle, Handshake, MoreHorizontal } from 'lucide-react'

const reasons = [
  { key: 'product', icon: HelpCircle, label: 'Product question' },
  { key: 'order', icon: AlertCircle, label: 'Order issue' },
  { key: 'partnership', icon: Handshake, label: 'Partnership' },
  { key: 'other', icon: MoreHorizontal, label: 'Other' },
] as const

export default function ContactPage() {
  const [reason, setReason] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)

  if (submitted) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Link href="/portal" className="grid size-8 place-items-center rounded-lg hover:bg-muted">
            <ArrowLeft className="size-4" />
          </Link>
          <h1 className="text-xl font-semibold">Message Sent</h1>
        </div>
        <div className="rounded-2xl bg-white p-6 text-center shadow-sm ring-1 ring-black/[0.06]">
          <div className="mx-auto mb-4 grid size-14 place-items-center rounded-full bg-sky-50">
            <MessageCircle className="size-6 text-sky-700" />
          </div>
          <h2 className="text-lg font-semibold">We got your message</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Our team will reply within one working day. You can also reach us at{' '}
            <strong className="text-foreground">+254 726 535597</strong> or{' '}
            <strong className="text-foreground">accounts@terebra.africa</strong>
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
          <h1 className="text-xl font-semibold">Talk to Us</h1>
          <p className="text-sm text-muted-foreground">We reply within one working day</p>
        </div>
      </div>

      {/* Reason chips */}
      <div>
        <p className="mb-3 text-sm font-medium">What is this about?</p>
        <div className="grid grid-cols-2 gap-2">
          {reasons.map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => setReason(r.key)}
              className={`flex items-center gap-2 rounded-xl p-3 text-left text-sm ring-1 transition-all ${
                reason === r.key
                  ? 'bg-sky-50 ring-sky-300 shadow-sm'
                  : 'bg-white ring-black/[0.06] hover:bg-muted/50'
              }`}
            >
              <r.icon className="size-4 shrink-0 text-muted-foreground" />
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* Message form */}
      {reason && (
        <div className="space-y-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/[0.06]">
          <div>
            <label htmlFor="name" className="mb-1 block text-sm font-medium">Your name</label>
            <input id="name" type="text" className="h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-[#7ED957]/50" />
          </div>
          <div>
            <label htmlFor="phone" className="mb-1 block text-sm font-medium">Phone number</label>
            <input id="phone" type="tel" placeholder="07XX XXX XXX" className="h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-[#7ED957]/50" />
          </div>
          <div>
            <label htmlFor="message" className="mb-1 block text-sm font-medium">Your message</label>
            <textarea id="message" rows={4} placeholder="Tell us how we can help" className="w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#7ED957]/50" />
          </div>
          <button
            type="button"
            onClick={() => setSubmitted(true)}
            className="h-11 w-full rounded-xl bg-[#7ED957] text-sm font-semibold text-white transition-colors hover:bg-[#6BC448]"
          >
            Send message
          </button>
        </div>
      )}
    </div>
  )
}
