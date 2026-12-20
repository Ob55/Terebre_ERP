'use client'

import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { useFormAction } from '@/lib/use-form-action'
import { FormMessage } from '@/components/form-message'
import { recordWellnessScore } from '../actions'

function ScoreRing({ score, size = 100 }: { score: number; size?: number }) {
  const r = (size - 10) / 2
  const c = 2 * Math.PI * r
  const pct = Math.min(score, 100) / 100
  const color = score >= 70 ? '#22c55e' : score >= 40 ? '#eab308' : '#ef4444'
  return (
    <svg width={size} height={size} className="block">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth={6} className="text-muted/20" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={6}
        strokeDasharray={`${pct * c} ${c}`} strokeLinecap="round" transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" className="text-2xl font-bold" fill="currentColor">
        {score}
      </text>
    </svg>
  )
}

export function WellnessCard({ customerId, currentScore, canEdit }: {
  customerId: string; currentScore: number | null; canEdit: boolean
}) {
  const [state, action, pending] = useFormAction(recordWellnessScore)
  return (
    <div className="rounded-2xl border border-black/[0.06] bg-card p-5 shadow-[0_1px_2px_rgba(17,23,20,0.04)]">
      <h2 className="text-base font-semibold mb-3">Wellness Score</h2>
      <div className="flex items-center gap-6">
        <ScoreRing score={currentScore ?? 0} />
        <div className="text-sm space-y-1">
          <p className="text-muted-foreground">{currentScore == null ? 'No score recorded yet' : `Current score: ${currentScore}/100`}</p>
          <p className="text-xs text-muted-foreground">
            {currentScore != null && currentScore >= 70 && 'Good wellness level'}
            {currentScore != null && currentScore >= 40 && currentScore < 70 && 'Moderate, improvement needed'}
            {currentScore != null && currentScore < 40 && 'Needs attention'}
          </p>
        </div>
      </div>
      {canEdit && (
        <form onSubmit={action} className="mt-4 flex items-end gap-3">
          <input type="hidden" name="customer_id" value={customerId} />
          <div className="space-y-1.5 flex-1">
            <Label htmlFor="score">Record new score (0-100)</Label>
            <Input id="score" name="score" type="number" min="0" max="100" required placeholder="e.g. 65" />
          </div>
          <Button type="submit" disabled={pending} variant="outline" size="sm">
            {pending ? 'Saving...' : 'Record'}
          </Button>
          <FormMessage state={state} />
        </form>
      )}
    </div>
  )
}
