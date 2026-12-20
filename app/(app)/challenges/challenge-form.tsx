'use client'

import { createChallenge, updateChallenge } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { FormMessage, selectClass } from '@/components/form-message'

type Challenge = {
  id: string; name: string; description: string | null; points_reward: number
  start_date: string; end_date: string; goal_type: string; goal_value: number; active: boolean
}

export function ChallengeForm({ challenge, canEdit = true }: { challenge?: Challenge; canEdit?: boolean }) {
  const [state, action, pending] = useFormAction(challenge ? updateChallenge : createChallenge)
  const c = challenge
  return (
    <form onSubmit={action} className="space-y-4">
      {c && <input type="hidden" name="id" value={c.id} />}
      <fieldset disabled={!canEdit} className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5"><Label htmlFor="name">Challenge name</Label><Input id="name" name="name" defaultValue={c?.name} required autoFocus={!c} /></div>
        <div className="space-y-1.5">
          <Label htmlFor="goal_type">Goal type</Label>
          <select id="goal_type" name="goal_type" defaultValue={c?.goal_type ?? 'checkin_streak'} className={selectClass}>
            <option value="checkin_streak">Check-in streak</option>
            <option value="steps">Steps</option>
            <option value="meals">Meals logged</option>
            <option value="plants">Plant count</option>
            <option value="custom">Custom</option>
          </select>
        </div>
        <div className="space-y-1.5"><Label htmlFor="goal_value">Goal value</Label><Input id="goal_value" name="goal_value" type="number" defaultValue={c?.goal_value ?? 7} required /></div>
        <div className="space-y-1.5"><Label htmlFor="points_reward">Points reward</Label><Input id="points_reward" name="points_reward" type="number" defaultValue={c?.points_reward ?? 100} required /></div>
        <div className="space-y-1.5"><Label htmlFor="start_date">Start date</Label><Input id="start_date" name="start_date" type="date" defaultValue={c?.start_date} required /></div>
        <div className="space-y-1.5"><Label htmlFor="end_date">End date</Label><Input id="end_date" name="end_date" type="date" defaultValue={c?.end_date} required /></div>
        <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="description">Description</Label><Textarea id="description" name="description" rows={2} defaultValue={c?.description ?? ''} /></div>
        {c && <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" name="active" defaultChecked={c.active} /> Active</label>}
      </fieldset>
      {canEdit && (
        <div className="flex items-center gap-4">
          <Button type="submit" disabled={pending}>{pending ? 'Saving...' : c ? 'Save changes' : 'Create challenge'}</Button>
          <FormMessage state={state} />
        </div>
      )}
    </form>
  )
}
