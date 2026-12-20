'use client'

import { toggleAutomation, updateAutomation } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { FormMessage } from '@/components/form-message'

type Automation = {
  id: string; name: string; trigger: string; description: string | null
  kind: string; delay_days: number; active: boolean; template_id: string | null
  runs_count: number; last_run_at: string | null
}
type Template = { id: string; event_type: string; channel: string; active: boolean }

const KIND_COLORS: Record<string, string> = {
  service: 'bg-sky-50 text-sky-700',
  marketing: 'bg-purple-50 text-purple-700',
}

export function AutomationList({ automations, templates }: { automations: Automation[]; templates: Template[] }) {
  return (
    <div className="space-y-3">
      {automations.map((a) => (
        <AutomationRow key={a.id} automation={a} templates={templates} />
      ))}
      {automations.length === 0 && (
        <p className="text-sm text-muted-foreground">No automations configured. Apply the campaigns migration first.</p>
      )}
    </div>
  )
}

function AutomationRow({ automation: a, templates }: { automation: Automation; templates: Template[] }) {
  const [toggleState, toggleAction, togglePending] = useFormAction(toggleAutomation)
  const [updateState, updateAction, updatePending] = useFormAction(updateAutomation)

  return (
    <div className="rounded-lg border p-4 space-y-3">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <p className="font-medium">{a.name}</p>
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${KIND_COLORS[a.kind] ?? ''}`}>{a.kind}</span>
          </div>
          {a.description && <p className="mt-0.5 text-sm text-muted-foreground">{a.description}</p>}
          <p className="mt-1 text-xs text-muted-foreground">
            Trigger: {a.trigger} · Delay: {a.delay_days} days · Runs: {a.runs_count}
            {a.last_run_at && ` · Last: ${new Date(a.last_run_at).toLocaleDateString()}`}
          </p>
        </div>
        <form onSubmit={toggleAction}>
          <input type="hidden" name="id" value={a.id} />
          <input type="hidden" name="active" value={String(!a.active)} />
          <Button type="submit" variant={a.active ? 'destructive' : 'default'} size="sm" disabled={togglePending}>
            {a.active ? 'Disable' : 'Enable'}
          </Button>
        </form>
      </div>

      <form onSubmit={updateAction} className="flex items-end gap-3">
        <input type="hidden" name="id" value={a.id} />
        <div className="flex-1 space-y-1">
          <label className="text-xs font-medium text-muted-foreground">Message template</label>
          <select name="template_id" defaultValue={a.template_id ?? ''}
            className="flex h-9 w-full rounded-md border bg-background px-3 text-sm">
            <option value="">None selected</option>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>{t.event_type} ({t.channel})</option>
            ))}
          </select>
        </div>
        <Button type="submit" variant="outline" size="sm" disabled={updatePending}>Link</Button>
      </form>
      <FormMessage state={toggleState} />
      <FormMessage state={updateState} />
    </div>
  )
}
