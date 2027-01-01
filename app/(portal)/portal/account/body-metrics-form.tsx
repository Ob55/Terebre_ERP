'use client'

import { useState } from 'react'
import { Loader2, Scale, Ruler, Target } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { updateBodyMetrics } from './actions'

function cmToFtIn(cm: number): { ft: number; inches: number } {
  const total = Math.round(cm / 2.54)   // whole inches first, so 182 cm is 6'0", never 5'0"
  return { ft: Math.floor(total / 12), inches: total % 12 }
}

function ftInToCm(ft: string, inches: string): number | null {
  const f = Number(ft), i = Number(inches)
  if (!f && !i) return null
  return Math.round(((f || 0) * 12 + (i || 0)) * 2.54 * 10) / 10
}

export function BodyMetricsForm({ weightKg, heightCm, weightTargetKg, bmi }: {
  weightKg: number | null; heightCm: number | null; weightTargetKg: number | null; bmi: number | null
}) {
  const init = heightCm ? cmToFtIn(heightCm) : { ft: 0, inches: 0 }
  const [ft, setFt] = useState(init.ft ? init.ft.toString() : '')
  const [inches, setInches] = useState(init.inches ? init.inches.toString() : '')
  const [weight, setWeight] = useState(weightKg?.toString() ?? '')
  const [target, setTarget] = useState(weightTargetKg?.toString() ?? '')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)

  const heightInCm = ftInToCm(ft, inches)
  const liveBmi = weight && heightInCm
    ? (Number(weight) / ((heightInCm / 100) ** 2)).toFixed(1)
    : bmi?.toFixed(1) ?? null

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setMessage(null)
    const result = await updateBodyMetrics({
      weight_kg: weight ? Number(weight) : null,
      height_cm: heightInCm,
      weight_target_kg: target ? Number(target) : null,
    })
    setMessage(result.ok ? { kind: 'ok', text: 'Body metrics updated.' } : { kind: 'error', text: result.error ?? 'Could not save.' })
    setLoading(false)
  }

  return (
    <form onSubmit={save} className="space-y-6 rounded-2xl border bg-card p-5 md:p-7">
      <h2 className="text-xl font-semibold tracking-tight">Body metrics</h2>
      <p className="!mt-1 text-base text-muted-foreground">Track your weight and height over time.</p>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Label>Height</Label>
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Ruler className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input type="number" min="1" max="8" step="1" aria-label="Feet" value={ft}
                onChange={(e) => setFt(e.target.value)} placeholder="5" className="h-12 rounded-xl pl-10 text-base" />
            </div>
            <span className="text-sm font-medium text-muted-foreground">ft</span>
            <div className="relative flex-1">
              <Input type="number" min="0" max="11" step="1" aria-label="Inches" value={inches}
                onChange={(e) => setInches(e.target.value)} placeholder="7" className="h-12 rounded-xl text-base" />
            </div>
            <span className="text-sm font-medium text-muted-foreground">in</span>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="weight_kg">Current weight (kg)</Label>
          <div className="relative">
            <Scale className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input id="weight_kg" type="number" min="20" max="300" step="0.1" value={weight}
              onChange={(e) => setWeight(e.target.value)} placeholder="e.g. 72" className="h-12 rounded-xl pl-10 text-base" />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="weight_target">Target weight (kg)</Label>
          <div className="relative">
            <Target className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input id="weight_target" type="number" min="20" max="300" step="0.1" value={target}
              onChange={(e) => setTarget(e.target.value)} placeholder="e.g. 68" className="h-12 rounded-xl pl-10 text-base" />
          </div>
        </div>
      </div>

      {liveBmi && (
        <div className="rounded-lg bg-[#7ED957]/10 px-4 py-3">
          <p className="text-sm font-medium text-[#3F7A22]">Your BMI: {liveBmi}</p>
        </div>
      )}

      {message && (
        <p className={`rounded-lg px-3 py-2 text-sm ${message.kind === 'ok' ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>
          {message.text}
        </p>
      )}

      <Button type="submit" disabled={loading} className="h-12 rounded-xl bg-sidebar px-6 text-base font-medium text-white hover:bg-sidebar/90">
        {loading && <Loader2 className="size-4 animate-spin" />}
        {loading ? 'Saving...' : 'Update metrics'}
      </Button>
    </form>
  )
}
