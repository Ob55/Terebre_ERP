import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { InviteForm, UserNameFields, UserRow } from './user-forms'
import type { Profile } from '@/lib/types'
import { PagedBody } from '@/components/pager'

export default async function UsersPage() {
  await requireRole('admin')
  const supabase = await createClient()
  const [{ data: users }, { data: suppliers }, { data: auth }] = await Promise.all([
    supabase.from('profiles').select('id, full_name, email, phone, role, supplier_id, active').order('full_name'),
    supabase.from('suppliers').select('id, name, active').order('name'),
    createAdminClient().auth.admin.listUsers({ perPage: 1000 }),
  ])
  // Never signed in = still an open invite.
  const signedIn = new Set((auth?.users ?? []).filter((u) => u.last_sign_in_at).map((u) => u.id))
  const supplierName = new Map((suppliers ?? []).map((s) => [s.id, s.name]))
  const activeSuppliers = (suppliers ?? []).filter((s) => s.active)
  // A user linked to a deactivated supplier still needs that supplier in their own dropdown to be saved.
  const optionsFor = (u: Profile) => (suppliers ?? []).filter((s) => s.active || s.id === u.supplier_id)
    .map((s) => ({ id: s.id, name: s.active ? s.name : `${s.name} (inactive)` }))

  return (
    <div className="space-y-6">
      <PageHeader title="Users" description="Invite people by email and give each one a role." />
      <Card>
        <CardHeader><CardTitle>Invite a user</CardTitle></CardHeader>
        <CardContent><InviteForm suppliers={activeSuppliers} /></CardContent>
      </Card>
      <Card>
        <CardContent className="pt-4">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Supplier</TableHead>
                <TableHead>Role and access</TableHead>
              </TableRow>
            </TableHeader>
            <PagedBody>
              {(users as Profile[] | null ?? []).map((u) => (
                <TableRow key={u.id} className={u.active ? '' : 'opacity-60'}>
                  <TableCell className="min-w-44"><UserNameFields user={u} /></TableCell>
                  <TableCell>{u.email}</TableCell>
                  <TableCell>{u.supplier_id ? supplierName.get(u.supplier_id) : ''}</TableCell>
                  <TableCell><UserRow user={u} suppliers={optionsFor(u)} invited={!signedIn.has(u.id)} /></TableCell>
                </TableRow>
              ))}
            </PagedBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
