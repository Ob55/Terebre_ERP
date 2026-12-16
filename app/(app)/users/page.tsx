import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { InviteForm, UserRow } from './user-forms'
import type { Profile } from '@/lib/types'

export default async function UsersPage() {
  await requireRole('admin')
  const supabase = await createClient()
  const [{ data: users }, { data: suppliers }] = await Promise.all([
    supabase.from('profiles').select('id, full_name, email, role, supplier_id, active').order('full_name'),
    supabase.from('suppliers').select('id, name').eq('active', true).order('name'),
  ])
  const supplierName = new Map((suppliers ?? []).map((s) => [s.id, s.name]))

  return (
    <div className="space-y-6">
      <PageHeader title="Users" description="Invite people by email and give each one a role." />
      <Card>
        <CardHeader><CardTitle>Invite a user</CardTitle></CardHeader>
        <CardContent><InviteForm suppliers={suppliers ?? []} /></CardContent>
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
            <TableBody>
              {(users as Profile[] | null ?? []).map((u) => (
                <TableRow key={u.id} className={u.active ? '' : 'opacity-60'}>
                  <TableCell className="font-medium">{u.full_name || '—'}</TableCell>
                  <TableCell>{u.email}</TableCell>
                  <TableCell>{u.supplier_id ? supplierName.get(u.supplier_id) : ''}</TableCell>
                  <TableCell><UserRow user={u} suppliers={suppliers ?? []} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
