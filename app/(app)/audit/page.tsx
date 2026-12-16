import Link from 'next/link'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { dateTime } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

const PAGE = 100

type Row = {
  id: number; created_at: string; table_name: string; record_id: string | null; action: string
  before: Record<string, unknown> | null; after: Record<string, unknown> | null; user_id: string | null
}

// Fields that changed on an UPDATE (ignores bookkeeping columns).
function changes(r: Row) {
  if (r.action !== 'UPDATE' || !r.before || !r.after) return []
  return Object.keys(r.after)
    .filter((k) => k !== 'updated_at' && JSON.stringify(r.before![k]) !== JSON.stringify(r.after![k]))
    .map((k) => ({ k, from: r.before![k], to: r.after![k] }))
}

const show = (v: unknown) => (v === null || v === undefined ? '∅' : typeof v === 'object' ? JSON.stringify(v) : String(v))

export default async function AuditPage(props: PageProps<'/audit'>) {
  await requireRole('admin', 'lead')
  const sp = await props.searchParams
  const table = typeof sp.table === 'string' ? sp.table : ''
  const record = typeof sp.record === 'string' ? sp.record : ''
  const page = Math.max(0, Number(sp.page ?? 0) || 0)

  const supabase = await createClient()
  let q = supabase.from('audit_log').select('*').order('id', { ascending: false }).range(page * PAGE, page * PAGE + PAGE - 1)
  if (table) q = q.eq('table_name', table)
  if (record) q = q.eq('record_id', record)
  const [{ data: rows, error }, { data: people }] = await Promise.all([
    q,
    supabase.from('profiles').select('id, full_name, email'),
  ])
  const who = new Map((people ?? []).map((p) => [p.id, p.full_name || p.email]))

  const qs = (p: number) => `?${new URLSearchParams({ ...(table && { table }), ...(record && { record }), page: String(p) })}`

  return (
    <div>
      <PageHeader title="Audit log" description="Every create, edit, status change and void, with who did it." />
      <form className="mb-4 flex flex-wrap gap-2">
        <Input name="table" placeholder="Table, e.g. invoices" defaultValue={table} className="w-48" />
        <Input name="record" placeholder="Record id" defaultValue={record} className="w-80" />
        <Button type="submit" variant="outline">Filter</Button>
        {(table || record) && <Link href="/audit" className="self-center text-sm underline">Clear</Link>}
      </form>
      {error && <p className="text-sm text-destructive">{error.message}</p>}
      <Card>
        <CardContent className="pt-4">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-44">When</TableHead>
                <TableHead>Who</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Record</TableHead>
                <TableHead>Changes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {((rows ?? []) as Row[]).map((r) => {
                const diff = changes(r)
                const snap = r.after ?? r.before ?? {}
                const label = ['invoice_no', 'so_no', 'po_no', 'customer_no', 'grn_no', 'inv_no', 'cn_no', 'sku', 'mpesa_trans_id', 'name', 'full_name']
                  .map((k) => snap[k]).find(Boolean)
                return (
                  <TableRow key={r.id} className="align-top">
                    <TableCell className="whitespace-nowrap text-xs">{dateTime(r.created_at)}</TableCell>
                    <TableCell className="text-sm">{r.user_id ? who.get(r.user_id) ?? 'Unknown' : 'System'}</TableCell>
                    <TableCell>
                      <Badge variant={r.action === 'DELETE' ? 'destructive' : r.action === 'INSERT' ? 'default' : 'secondary'}>
                        {r.action.toLowerCase()}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm">
                      <Link href={`/audit?table=${r.table_name}&record=${r.record_id}`} className="hover:underline">
                        {r.table_name}{label ? ` · ${String(label)}` : ''}
                      </Link>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-xl whitespace-normal break-words">
                      {diff.length > 0
                        ? diff.map((d) => <div key={d.k}><span className="font-medium text-foreground">{d.k}</span>: {show(d.from)} → {show(d.to)}</div>)
                        : r.action === 'UPDATE' ? '' : r.action === 'INSERT' ? 'created' : 'deleted'}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <div className="mt-4 flex gap-4 text-sm">
        {page > 0 && <Link href={qs(page - 1)} className="underline">Newer</Link>}
        {(rows?.length ?? 0) === PAGE && <Link href={qs(page + 1)} className="underline">Older</Link>}
      </div>
    </div>
  )
}
