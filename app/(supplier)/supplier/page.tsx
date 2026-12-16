import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { date, money } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

// Milestone 1: read-only list. Accept/reject, production status and invoicing arrive in Milestone 4.
export default async function SupplierHome() {
  await requireRole('supplier')
  const supabase = await createClient()
  const { data: pos } = await supabase
    .from('purchase_orders')
    .select('id, po_no, status, required_date, total, created_at')
    .order('created_at', { ascending: false })

  return (
    <div>
      <PageHeader title="My purchase orders" description="Orders Terebra has sent you." />
      <Card>
        <CardContent className="pt-4">
          {(pos ?? []).length === 0 ? <p className="text-sm text-muted-foreground">No purchase orders yet.</p> : (
            <Table>
              <TableHeader>
                <TableRow><TableHead>PO</TableHead><TableHead>Status</TableHead><TableHead>Required by</TableHead><TableHead className="text-right">Total</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {(pos ?? []).map((po) => (
                  <TableRow key={po.id}>
                    <TableCell className="font-medium">{po.po_no}</TableCell>
                    <TableCell><Badge variant="secondary" className="capitalize">{po.status.replace('_', ' ')}</Badge></TableCell>
                    <TableCell>{date(po.required_date)}</TableCell>
                    <TableCell className="text-right tabular-nums">{money(po.total)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
