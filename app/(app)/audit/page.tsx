import Link from 'next/link'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { dateTime } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent } from '@/components/ui/card'
import { describe, DETAIL_TABLES, type AuditRow } from '@/lib/audit-describe'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Pager } from '@/components/pager'
import { PAGE_SIZE } from '@/lib/paging'


type Row = AuditRow

// Fields that changed on an UPDATE (ignores bookkeeping columns).
function changes(r: Row) {
  if (r.action !== 'UPDATE' || !r.before || !r.after) return []
  return Object.keys(r.after)
    .filter((k) => k !== 'updated_at' && !/_(id|by)$/.test(k) && k !== 'raw' && JSON.stringify(r.before![k]) !== JSON.stringify(r.after![k]))
    .map((k) => ({ k, from: r.before![k], to: r.after![k] }))
}

const show = (v: unknown) => (v === null || v === undefined ? '∅' : typeof v === 'object' ? JSON.stringify(v) : String(v))

export default async function AuditPage(props: PageProps<'/audit'>) {
  await requireRole('admin', 'lead')
  const sp = await props.searchParams
  const table = typeof sp.table === 'string' ? sp.table : ''
  const record = typeof sp.record === 'string' ? sp.record : ''
  const page = Math.max(1, Math.floor(Number(sp.page)) || 1)
  const details = sp.details === '1' || !!table   // order lines, reservations, outbox… only on request

  const supabase = await createClient()
  let q = supabase.from('audit_log').select('id, created_at, user_id, table_name, record_id, action, before, after').order('id', { ascending: false }).range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1)
  // Only the number of rows, past the per-row access check (4 s on 13,000 rows); the role is checked above.
  let n = createAdminClient().from('audit_log').select('id', { count: 'exact', head: true })
  if (table) { q = q.eq('table_name', table); n = n.eq('table_name', table) }
  if (record) { q = q.eq('record_id', record); n = n.eq('record_id', record) }
  if (!details) { const hide = `(${DETAIL_TABLES.join(',')})`; q = q.not('table_name', 'in', hide); n = n.not('table_name', 'in', hide) }
  const [{ data: rows, error }, { count }, { data: people }, { data: prods }] = await Promise.all([
    q,
    n,
    supabase.from('profiles').select('id, full_name, email'),
    supabase.from('products').select('id, name, pack_size'),
  ])
  const who = new Map((people ?? []).map((p) => [p.id, p.full_name || p.email]))
  const lookups = { products: new Map((prods ?? []).map((p) => [p.id, p.pack_size ? `${p.name} (${p.pack_size})` : p.name])) }

  const base = `/audit?${new URLSearchParams({ ...(table && { table }), ...(record && { record }), ...(sp.details === '1' && { details: '1' }) })}`

  return (
    <div>
      <PageHeader title="Audit log" description="What happened in the system, who did it and when: sales, payments, stock, prices, users and settings." />
      <form className="mb-4 flex flex-wrap gap-2">
        <Input name="table" placeholder="Table, e.g. invoices" defaultValue={table} className="w-48" />
        <Input name="record" placeholder="Record id" defaultValue={record} className="w-80" />
        <Button type="submit" variant="outline">Filter</Button>
        {(table || record) && <Link href="/audit" className="self-center text-sm underline">Clear</Link>}
        {!table && <Link href={details ? '/audit' : '/audit?details=1'} className="self-center text-sm underline">{details ? 'Hide line details' : 'Show line details'}</Link>}
      </form>
      {error && <p className="text-sm text-destructive">{error.message}</p>}
      <Card>
        <CardContent className="pt-4">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-44">When</TableHead>
                <TableHead>Who</TableHead>
                <TableHead>What happened</TableHead>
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
                    <TableCell className="text-sm">
                      <p>{describe(r, lookups)}</p>
                      <Link href={`/audit?table=${r.table_name}&record=${r.record_id}`} className="text-xs text-muted-foreground hover:underline">
                        History of this {r.table_name.replace(/_/g, ' ').replace(/s$/, '')}{label ? ` · ${String(label)}` : ''}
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
        <Pager page={page} total={count ?? 0} hrefBase={`${base}${base.endsWith('?') ? '' : '&'}page=`} />
      </Card>
    </div>
  )
}
