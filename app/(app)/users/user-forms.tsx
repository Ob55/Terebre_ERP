'use client'

import { useActionState, useState } from 'react'
import { inviteUser, updateUser } from './actions'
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
  const [state, action, pending] = useActionState(inviteUser, null)
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5 items-end">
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

export function UserRow({ user, suppliers }: { user: Profile; suppliers: Supplier[] }) {
  const [state, action, pending] = useActionState(updateUser, null)
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={user.id} />
      <div className="w-36"><RoleFields compact suppliers={suppliers} role={user.role} supplierId={user.supplier_id} /></div>
      <label className="flex items-center gap-1.5 text-sm">
        <input type="checkbox" name="active" defaultChecked={user.active} /> Active
      </label>
      <Button type="submit" size="sm" variant="outline" disabled={pending}>{pending ? 'Saving…' : 'Save'}</Button>
      <FormMessage state={state} />
    </form>
  )
}
