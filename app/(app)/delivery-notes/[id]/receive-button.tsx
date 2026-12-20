'use client'

import { useActionState, useState } from 'react'
import { PackageCheck } from 'lucide-react'
import { markReceived } from '../actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { FormMessage } from '@/components/form-message'

export function ReceiveButton({ dnId }: { dnId: string }) {
  const [state, action, pending] = useActionState(markReceived, null)
  const [name, setName] = useState('')
  return (
    <form action={action} className="space-y-2 mt-2">
      <input type="hidden" name="dn_id" value={dnId} />
      <Input name="received_by_name" placeholder="Received by (name)" value={name} onChange={(e) => setName(e.target.value)} />
      <Button type="submit" disabled={pending} size="sm"
              onClick={(e) => { if (!confirm('Confirm goods received?')) e.preventDefault() }}>
        <PackageCheck /> {pending ? 'Saving…' : 'Mark received'}
      </Button>
      <FormMessage state={state} />
    </form>
  )
}
