'use client'

import { useState, useTransition } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { DOSES, doseText } from '@/lib/patient'
import type { ActionState } from '@/lib/types'
import { FormMessage, selectClass } from '@/components/form-message'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { prescribe, type RxLine } from '../actions'

type Line = RxLine & { key: number }
const blank = (key: number): Line => ({ key, product_id: '', dose: '', days: '', instructions: '' })
const select = selectClass.replace('h-9', 'h-11')

export function PrescribeForm({ customerId, products }: { customerId: string; products: { id: string; label: string; line: string }[] }) {
  const [lines, setLines] = useState<Line[]>([blank(0)])
  const [next, setNext] = useState(1)
  const [note, setNote] = useState('')
  const [state, setState] = useState<ActionState>(null)
  const [pending, start] = useTransition()
  const set = (key: number, part: Partial<RxLine>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...part } : l)))
  const add = () => { setLines((ls) => [...ls, blank(next)]); setNext(next + 1) }
  const groups = [...new Set(products.map((p) => p.line))]

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    start(async () => {
      const r = await prescribe(customerId, lines.map(({ product_id, dose, days, instructions }) => ({ product_id, dose, days, instructions })), note)
      setState(r)
      if (r?.ok) { setLines([blank(next)]); setNext(next + 1); setNote('') }
    })
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <ul className="space-y-4">
        {lines.map((l, n) => (
          <li key={l.key} className="space-y-3 rounded-xl border p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">Medicine {n + 1}</p>
              {lines.length > 1 && (
                <button type="button" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} aria-label={`Remove medicine ${n + 1}`}
                        className="grid size-10 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"><Trash2 className="size-4" /></button>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-[2fr_1fr_6rem]">
              <div className="min-w-0 space-y-1.5">
                <Label htmlFor={`product-${l.key}`}>Product</Label>
                <select id={`product-${l.key}`} required value={l.product_id} onChange={(e) => set(l.key, { product_id: e.target.value })} className={select}>
                  <option value="" disabled>Choose a product…</option>
                  {groups.map((g) => <optgroup key={g} label={g}>{products.filter((p) => p.line === g).map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</optgroup>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`dose-${l.key}`}>Dose</Label>
                <select id={`dose-${l.key}`} required value={l.dose} onChange={(e) => set(l.key, { dose: e.target.value })} className={select}>
                  <option value="" disabled>Choose…</option>
                  {DOSES.map((d) => <option key={d} value={d}>{d.replace('x', ' × ')}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`days-${l.key}`}>Days</Label>
                <Input id={`days-${l.key}`} type="number" inputMode="numeric" min={1} max={365} value={l.days} onChange={(e) => set(l.key, { days: e.target.value })} className="h-11" />
              </div>
            </div>
            {l.dose && <p className="text-sm text-muted-foreground">The patient reads: {doseText(l.dose)}{l.days && `, for ${l.days} ${l.days === '1' ? 'day' : 'days'}`}.</p>}
            <div className="space-y-1.5">
              <Label htmlFor={`how-${l.key}`}>How to take it (optional)</Label>
              <Input id={`how-${l.key}`} maxLength={300} value={l.instructions} onChange={(e) => set(l.key, { instructions: e.target.value })} placeholder="e.g. one cup, after meals" className="h-11" />
            </div>
          </li>
        ))}
      </ul>
      <Button type="button" variant="outline" onClick={add} disabled={lines.length >= 20} className="h-10"><Plus className="size-4" /> Add another medicine</Button>
      <div className="space-y-1.5">
        <Label htmlFor="rx-note">Advice for the patient (optional)</Label>
        <Textarea id="rx-note" rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <FormMessage state={state} />
      <Button type="submit" disabled={pending} className="h-11 w-full px-6 sm:w-auto">{pending ? 'Sending…' : 'Send prescription'}</Button>
    </form>
  )
}
