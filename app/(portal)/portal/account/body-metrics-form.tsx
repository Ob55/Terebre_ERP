'use client'

import { useState } from 'react'
import { Loader2, Scale, Ruler, Target } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { updateBodyMetrics } from './actions'

export function BodyMetricsForm({ weightKg, heightCm, weightTargetKg, bmi }: {
  weightKg: number | null; heightCm: number | null; weightTargetKg: number | null; bmi: number | null
}) {
  const [weight, setWeight] = useState(weightKg?.toString() ?? '')
  const [height, setHeight] = useState(heightCm?.toString() ?? '')
  const [target, setTarget] = useState(weightTargetKg?.toString() ?? '')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)

  const liveBmi = weight && height
    ? (Number(weight) / ((Number(height) / 100) ** 2)).toFixed(1)
    : bmi?.toFixed(1) ?? null

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setMessage(null)
    const result = await updateBodyMetrics({
      weight_kg: weight ? Number(weight) : null,
      height_cm: height ? Number(height) : null,
      weight_target_kg: target ? Number(target) : null,
    })
    setMessage(result.ok ? { kind: 'ok', text: 'Body metrics updated.' } : { kind: 'error', text: result.error ?? 'Could not save.' })
    setLoading(false)
  }

  return (
    <form onSubmit={save} className="space-y-4 rounded-xl border bg-white p-5 shadow-sm">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Body metrics</h2>
      <p className="text-sm text-muted-foreground">Track your weight and height over time.</p>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="height_cm">Height (cm)</Label>
          <div className="relative">
            <Ruler className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input id="height_cm" type="number" min="50" max="250" step="0.1" value={height}
              onChange={(e) => setHeight(e.target.value)} placeholder="e.g. 170" className="h-11 rounded-lg pl-10 text-sm" />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="weight_kg">Current weight (kg)</Label>
          <div className="relative">
            <Scale className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input id="weight_kg" type="number" min="20" max="300" step="0.1" value={weight}
              onChange={(e) => setWeight(e.target.value)} placeholder="e.g. 72" className="h-11 rounded-lg pl-10 text-sm" />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="weight_target">Target weight (kg)</Label>
          <div className="relative">
            <Target className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input id="weight_target" type="number" min="20" max="300" step="0.1" value={target}
              onChange={(e) => setTarget(e.target.value)} placeholder="e.g. 68" className="h-11 rounded-lg pl-10 text-sm" />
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

      <Button type="submit" disabled={loading} className="h-10 rounded-lg bg-sidebar text-sm font-medium text-white hover:bg-sidebar/90">
        {loading && <Loader2 className="size-4 animate-spin" />}
        {loading ? 'Saving...' : 'Update metrics'}
      </Button>
    </form>
  )
}
