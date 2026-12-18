'use client'

import { useState } from 'react'
import { inviteUser, resendInvite, updateUser } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormMessage, selectClass } from '@/components/form-message'
import { ROLE_LABEL, type Profile, type Role } from '@/lib/types'

type Supplier = { id: string; name: string }

function RoleFields({ suppliers, role: initialRole, supplierId, compact }: {
  suppliers: Supplier[]; role?: Role; supplierId?: string | null; compact?: boolean
}) {
  const [role, setRole] = useState<Role>(initialRole ?? 'lead')
  return (
    <>
      <div className={compact ? '' : 'space-y-1.5'}>
        {!compact && <Label htmlFor="role">Role</Label>}
        <select id={compact ? undefined : 'role'} name="role" aria-label="Role" value={role}
                onChange={(e) => setRole(e.target.value as Role)} className={selectClass}>
          {(Object.keys(ROLE_LABEL) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
        </select>
      </div>
      {role === 'supplier' && (
        <div className={compact ? '' : 'space-y-1.5'}>
          {!compact && <Label htmlFor="supplier_id">Supplier</Label>}
          <select id={compact ? undefined : 'supplier_id'} name="supplier_id" aria-label="Supplier"
                  defaultValue={supplierId ?? ''} className={selectClass} required>
            <option value="" disabled>Choose…</option>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
      )}
    </>
  )
}

export function InviteForm({ suppliers }: { suppliers: Supplier[] }) {
  const [state, action, pending] = useFormAction(inviteUser, { resetOnOk: true })
  return (
    <form onSubmit={action} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5 items-end">
      <div className="space-y-1.5">
        <Label htmlFor="full_name">Full name</Label>
        <Input id="full_name" name="full_name" required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" required />
      </div>
      <RoleFields suppliers={suppliers} />
      <Button type="submit" disabled={pending}>{pending ? 'Sending…' : 'Send invite'}</Button>
      <div className="sm:col-span-2 lg:col-span-5"><FormMessage state={state} /></div>
    </form>
  )
}

// Name and phone sit in the Name column but belong to the row's form (HTML form attribute).
export function UserNameFields({ user }: { user: Profile & { phone?: string | null } }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Input form={`user-${user.id}`} name="full_name" aria-label="Full name" defaultValue={user.full_name} required className="h-8" />
      <Input form={`user-${user.id}`} name="phone" aria-label="Phone" type="tel" placeholder="Phone" defaultValue={user.phone ?? ''} className="h-8" />
    </div>
  )
}

export function UserRow({ user, suppliers, invited }: { user: Profile; suppliers: Supplier[]; invited: boolean }) {
  const [state, action, pending] = useFormAction(updateUser)
  const [rState, rAction, rPending] = useFormAction(resendInvite)
  return (
    <div className="space-y-1">
      <form id={`user-${user.id}`} onSubmit={action} className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="id" value={user.id} />
        <div className="w-36"><RoleFields compact suppliers={suppliers} role={user.role} supplierId={user.supplier_id} /></div>
        <label className="flex items-center gap-1.5 text-sm">
          <input type="checkbox" name="active" defaultChecked={user.active} /> Active
        </label>
        <Button type="submit" size="sm" variant="outline" disabled={pending}>{pending ? 'Saving…' : 'Save'}</Button>
      </form>
      <form onSubmit={rAction}>
        <input type="hidden" name="id" value={user.id} />
        <Button type="submit" size="sm" variant="link" className="h-auto px-0" disabled={rPending}>
          {rPending ? 'Sending…' : invited ? 'Resend invite' : 'Send password link'}
        </Button>
      </form>
      <FormMessage state={state} />
      <FormMessage state={rState} />
    </div>
  )
}
