'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Loader2, HelpCircle, AlertCircle, Star, ThumbsUp, MoreHorizontal } from 'lucide-react'
import { HelpPanel, PortalHead, Split, darkBtn, field, panel } from '@/components/portal'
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
      <div>
        <PortalHead title="Thank you" />
        <div className={`${panel} md:p-10`}>
          <h2 className="text-2xl font-semibold tracking-tight">We got your feedback</h2>
          <p className="mt-2 max-w-[60ch] text-base text-muted-foreground">
            Our team will review it and get back to you if needed. You can also reach us at{' '}
            <strong className="text-foreground">+254 726 535597</strong>
          </p>
          <Link
            href="/portal"
            className={`${darkBtn} mt-6`}
          >
            Back to home
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div>
      <PortalHead title="Share your feedback">We read every message and reply within one working day.</PortalHead>
      <Split>
      <div className={`${panel} space-y-7`}>
      <div>
        <p className="mb-4 text-xl font-semibold tracking-tight">What is this about?</p>
        <div className="flex flex-wrap gap-2">
          {reasons.map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => setReason(r.key)}
              className={`flex min-h-12 items-center gap-2.5 rounded-xl px-4 text-base ring-1 transition-all ${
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
        <div className="grid gap-5 border-t pt-6 md:grid-cols-2">
          <div>
            <label htmlFor="name" className="mb-2 block text-base font-medium">Your name</label>
            <input id="name" type="text" value={name} onChange={(e) => setName(e.target.value)}
                   className={field} />
          </div>
          <div>
            <label htmlFor="phone" className="mb-2 block text-base font-medium">Phone number (optional)</label>
            <input id="phone" type="tel" placeholder="07XX XXX XXX" value={phone} onChange={(e) => setPhone(e.target.value)}
                   className={field} />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="msg" className="mb-2 block text-base font-medium">Your message</label>
            <textarea id="msg" rows={6} placeholder="Tell us about your experience or how we can help"
                      value={message} onChange={(e) => setMessage(e.target.value)}
                      className={`${field} h-auto py-3`} />
          </div>
          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-base text-red-800 md:col-span-2">{error}</p>}
          <button
            type="button"
            onClick={send}
            disabled={loading || !message.trim()}
            className={`${darkBtn} w-full md:w-auto md:justify-self-start`}
          >
            {loading && <Loader2 className="size-4 animate-spin" />}
            {loading ? 'Sending...' : 'Send feedback'}
          </button>
        </div>
      )}
      </div>
      <HelpPanel />
      </Split>
    </div>
  )
}
