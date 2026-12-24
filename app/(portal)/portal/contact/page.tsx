'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Loader2, MessageCircle, HelpCircle, AlertCircle, Star, ThumbsUp, MoreHorizontal } from 'lucide-react'
import { submitFeedback } from './actions'

const reasons = [
  { key: 'product', icon: HelpCircle, label: 'Product question' },
  { key: 'order', icon: AlertCircle, label: 'Order issue' },
  { key: 'compliment', icon: ThumbsUp, label: 'Compliment' },
  { key: 'suggestion', icon: Star, label: 'Suggestion' },
  { key: 'other', icon: MoreHorizontal, label: 'Other' },
] as const

export default function ContactPage() {
  const [reason, setReason] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [message, setMessage] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function send() {
    if (!reason || !message.trim()) return
    setLoading(true)
    setError(null)
    const result = await submitFeedback({ reason, name: name.trim(), phone: phone.trim(), message: message.trim() })
    setLoading(false)
    if (result.ok) {
      setSubmitted(true)
    } else {
      setError(result.error ?? 'Could not send your message. Please try again.')
    }
  }

  if (submitted) {
    return (
      <div className="space-y-6">
        <h1 className="text-xl font-semibold">Thank you!</h1>
        <div className="rounded-xl border bg-white p-6 text-center shadow-sm">
          <div className="mx-auto mb-4 grid size-14 place-items-center rounded-full bg-green-50">
            <MessageCircle className="size-6 text-green-700" />
          </div>
          <h2 className="text-lg font-semibold">We got your feedback</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Our team will review it and get back to you if needed. You can also reach us at{' '}
            <strong className="text-foreground">+254 726 535597</strong>
          </p>
          <Link
            href="/portal"
            className="mt-6 inline-flex h-10 items-center justify-center rounded-xl bg-sidebar px-6 text-sm font-medium text-white transition-colors hover:bg-sidebar/90"
          >
            Back to home
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Share your feedback</h1>
        <p className="mt-1 text-sm text-muted-foreground">We read every message and reply within one working day.</p>
      </div>

      <div>
        <p className="mb-3 text-sm font-medium">What is this about?</p>
        <div className="flex flex-wrap gap-2">
          {reasons.map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => setReason(r.key)}
              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm ring-1 transition-all ${
                reason === r.key
                  ? 'bg-primary/10 ring-primary font-medium'
                  : 'bg-white ring-black/[0.06] hover:bg-muted/50'
              }`}
            >
              <r.icon className="size-4 shrink-0 text-muted-foreground" />
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {reason && (
        <div className="space-y-4 rounded-xl border bg-white p-5 shadow-sm">
          <div>
            <label htmlFor="name" className="mb-1 block text-sm font-medium">Your name</label>
            <input id="name" type="text" value={name} onChange={(e) => setName(e.target.value)}
                   className="h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-primary/30" />
          </div>
          <div>
            <label htmlFor="phone" className="mb-1 block text-sm font-medium">Phone number (optional)</label>
            <input id="phone" type="tel" placeholder="07XX XXX XXX" value={phone} onChange={(e) => setPhone(e.target.value)}
                   className="h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-primary/30" />
          </div>
          <div>
            <label htmlFor="msg" className="mb-1 block text-sm font-medium">Your message</label>
            <textarea id="msg" rows={4} placeholder="Tell us about your experience or how we can help"
                      value={message} onChange={(e) => setMessage(e.target.value)}
                      className="w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30" />
          </div>
          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
          <button
            type="button"
            onClick={send}
            disabled={loading || !message.trim()}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-sidebar text-sm font-semibold text-white transition-colors hover:bg-sidebar/90 disabled:opacity-50"
          >
            {loading && <Loader2 className="size-4 animate-spin" />}
            {loading ? 'Sending...' : 'Send feedback'}
          </button>
        </div>
      )}
    </div>
  )
}
