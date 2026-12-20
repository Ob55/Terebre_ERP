'use client'

import { useState } from 'react'
import { upsertLabPartner } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormMessage } from '@/components/form-message'

type Lab = { id: string; name: string; location: string | null; phone: string | null; email: string | null; home_collection: boolean; active: boolean }

export function LabPartnerList({ labs }: { labs: Lab[] }) {
  const [editing, setEditing] = useState<string | null>(null)
  const [showNew, setShowNew] = useState(false)

  return (
    <div className="space-y-4">
      <ul className="divide-y rounded-xl border">
        {labs.map((lab) => (
          <li key={lab.id} className="p-4">
            {editing === lab.id ? (
              <LabForm lab={lab} onDone={() => setEditing(null)} />
            ) : (
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">{lab.name}</p>
                  <p className="text-sm text-muted-foreground">{[lab.location, lab.phone].filter(Boolean).join(' · ')}{lab.home_collection ? ' · Home collection' : ''}</p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setEditing(lab.id)}>Edit</Button>
              </div>
            )}
          </li>
        ))}
        {labs.length === 0 && <li className="p-4 text-sm text-muted-foreground">No lab partners yet.</li>}
      </ul>
      {showNew ? (
        <LabForm onDone={() => setShowNew(false)} />
      ) : (
        <Button variant="outline" onClick={() => setShowNew(true)}>Add lab partner</Button>
      )}
    </div>
  )
}

function LabForm({ lab, onDone }: { lab?: Lab; onDone: () => void }) {
  const [state, action, pending] = useFormAction(upsertLabPartner)
  if (state?.ok) onDone()
  return (
    <form onSubmit={action} className="space-y-3">
      {lab && <input type="hidden" name="id" value={lab.id} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1"><Label>Name</Label><Input name="name" defaultValue={lab?.name} required /></div>
        <div className="space-y-1"><Label>Location</Label><Input name="location" defaultValue={lab?.location ?? ''} /></div>
        <div className="space-y-1"><Label>Phone</Label><Input name="phone" defaultValue={lab?.phone ?? ''} /></div>
        <div className="space-y-1"><Label>Email</Label><Input name="email" type="email" defaultValue={lab?.email ?? ''} /></div>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="home_collection" defaultChecked={lab?.home_collection} /> Home sample collection</label>
      <div className="flex items-center gap-3">
        <Button type="submit" size="sm" disabled={pending}>{pending ? 'Saving...' : 'Save'}</Button>
        <Button type="button" variant="ghost" size="sm" onClick={onDone}>Cancel</Button>
        <FormMessage state={state} />
      </div>
    </form>
  )
}
