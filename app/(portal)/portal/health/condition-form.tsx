'use client'

import { useState, useTransition } from 'react'
import { Loader2 } from 'lucide-react'
import { sendHealth } from './actions'
import { NO_HEALTH } from '@/lib/patient'
import type { ActionState } from '@/lib/types'
import { FormMessage } from '@/components/form-message'
import { HealthFields } from '@/components/health-fields'
import { Button } from '@/components/ui/button'

export function ConditionForm({ phone }: { phone: string }) {
  const [health, setHealth] = useState(NO_HEALTH)
  const [consent, setConsent] = useState(false)
  const [state, setState] = useState<ActionState>(null)
  const [pending, start] = useTransition()

  const send = (e: React.FormEvent) => {
    e.preventDefault()
    start(async () => {
      const result = await sendHealth(health, consent)
      setState(result)
      if (result?.ok) { setHealth(NO_HEALTH); setConsent(false) }
    })
  }

  return (
    <form onSubmit={send} className="space-y-6 rounded-2xl border bg-card p-5 md:p-7">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Tell the doctor</h2>
        <p className="mt-1 text-base text-muted-foreground">The doctor will call you on <strong className="text-foreground">{phone}</strong>.</p>
      </div>
      <HealthFields value={health} onChange={setHealth} />
      <label className="flex items-start gap-3 text-sm text-muted-foreground">
        <input type="checkbox" name="consent" required checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[#3F7A22]" />
        I agree that the Terebra care team may read this and call me about it.
      </label>
      <FormMessage state={state} />
      <Button type="submit" disabled={pending} className="h-12 w-full rounded-xl bg-sidebar px-6 text-base font-medium text-white hover:bg-sidebar/90 sm:w-auto">
        {pending && <Loader2 className="size-4 animate-spin" />}
        {pending ? 'Sending...' : 'Send to the doctor'}
      </Button>
    </form>
  )
}
