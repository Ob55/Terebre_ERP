import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { money, date } from '@/lib/format'
import { Card, CardContent } from '@/components/ui/card'
import { StatusBadge } from '@/components/status-badge'

export async function FinanceDashboard() {
  const supabase = await createClient()

  const [
    { data: receivables },
    { data: payables },
    { data: recentInvoices },
    { data: recentExpenses },
    { data: budgetActual },
    { data: pendingPayments },
  ] = await Promise.all([
    supabase.from('v_receivables_ageing').select('bucket, total'),
    supabase.from('v_payables_ageing').select('bucket, total'),
    supabase.from('invoices').select('id, invoice_no, customer_id, customers(full_name), total, status, txn_date')
      .order('txn_date', { ascending: false }).limit(10),
    supabase.from('expenses').select('id, description, amount, status, expense_date')
      .order('expense_date', { ascending: false }).limit(10),
    supabase.from('v_budget_vs_actual').select('*').limit(10),
    supabase.from('supplier_payments').select('id, supplier_id, suppliers(company_name), amount, status, payment_date')
      .eq('status', 'pending').order('payment_date').limit(10),
  ])

  const totalReceivable = (receivables ?? []).reduce((s, r) => s + Number(r.total ?? 0), 0)
  const totalPayable = (payables ?? []).reduce((s, r) => s + Number(r.total ?? 0), 0)
  const overdueReceivable = (receivables ?? []).filter(r => r.bucket !== 'current').reduce((s, r) => s + Number(r.total ?? 0), 0)

  const card = 'rounded-2xl border border-black/[0.06] bg-card p-5 shadow-[0_1px_2px_rgba(17,23,20,0.04)]'

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold">Finance Dashboard</h1>

      <div className="grid gap-3 sm:grid-cols-4">
        <Card><CardContent className="pt-5">
          <p className="text-xs text-muted-foreground">Total receivables</p>
          <p className="text-2xl font-semibold tabular-nums">{money(totalReceivable)}</p>
        </CardContent></Card>
        <Card><CardContent className="pt-5">
          <p className="text-xs text-muted-foreground">Overdue receivables</p>
          <p className={`text-2xl font-semibold tabular-nums ${overdueReceivable > 0 ? 'text-red-600' : ''}`}>{money(overdueReceivable)}</p>
        </CardContent></Card>
        <Card><CardContent className="pt-5">
          <p className="text-xs text-muted-foreground">Total payables</p>
          <p className="text-2xl font-semibold tabular-nums">{money(totalPayable)}</p>
        </CardContent></Card>
        <Card><CardContent className="pt-5">
          <p className="text-xs text-muted-foreground">Pending supplier payments</p>
          <p className="text-2xl font-semibold tabular-nums">{(pendingPayments ?? []).length}</p>
        </CardContent></Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className={card}>
          <h2 className="text-base font-semibold mb-3">Receivables Ageing</h2>
          {(receivables ?? []).length > 0 ? (
            <ul className="divide-y text-sm">
              {(receivables ?? []).map(r => (
                <li key={r.bucket} className="flex items-center justify-between py-2">
                  <span className="capitalize">{(r.bucket as string).replace(/_/g, ' ')}</span>
                  <span className="tabular-nums font-medium">{money(r.total)}</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">No receivables data.</p>}
        </section>

        <section className={card}>
          <h2 className="text-base font-semibold mb-3">Payables Ageing</h2>
          {(payables ?? []).length > 0 ? (
            <ul className="divide-y text-sm">
              {(payables ?? []).map(r => (
                <li key={r.bucket} className="flex items-center justify-between py-2">
                  <span className="capitalize">{(r.bucket as string).replace(/_/g, ' ')}</span>
                  <span className="tabular-nums font-medium">{money(r.total)}</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">No payables data.</p>}
        </section>

        <section className={card}>
          <h2 className="text-base font-semibold mb-3">Recent Invoices</h2>
          {(recentInvoices ?? []).length > 0 ? (
            <ul className="divide-y text-sm">
              {(recentInvoices ?? []).map(inv => {
                const cust = inv.customers as unknown as { full_name: string } | null
                return (
                  <li key={inv.id} className="flex items-center justify-between py-2">
                    <div>
                      <Link href={`/invoices/${inv.id}`} className="font-medium hover:underline">{inv.invoice_no}</Link>
                      <p className="text-xs text-muted-foreground">{cust?.full_name ?? 'Unknown'} &middot; {date(inv.txn_date)}</p>
                    </div>
                    <div className="text-right">
                      <p className="tabular-nums font-medium">{money(inv.total)}</p>
                      <StatusBadge status={inv.status} />
                    </div>
                  </li>
                )
              })}
            </ul>
          ) : <p className="text-sm text-muted-foreground">No invoices yet.</p>}
        </section>

        {(pendingPayments ?? []).length > 0 && (
          <section className={card}>
            <h2 className="text-base font-semibold mb-3">Pending Supplier Payments</h2>
            <ul className="divide-y text-sm">
              {(pendingPayments ?? []).map(p => {
                const sup = p.suppliers as unknown as { company_name: string } | null
                return (
                  <li key={p.id} className="flex items-center justify-between py-2">
                    <div>
                      <p className="font-medium">{sup?.company_name ?? 'Unknown'}</p>
                      <p className="text-xs text-muted-foreground">{date(p.payment_date)}</p>
                    </div>
                    <span className="tabular-nums font-medium">{money(p.amount)}</span>
                  </li>
                )
              })}
            </ul>
          </section>
        )}

        {(budgetActual ?? []).length > 0 && (
          <section className={`${card} lg:col-span-2`}>
            <h2 className="text-base font-semibold mb-3">Budget vs Actual (This Period)</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="pb-2 font-medium">Category</th>
                  <th className="pb-2 text-right font-medium">Budget</th>
                  <th className="pb-2 text-right font-medium">Actual</th>
                  <th className="pb-2 text-right font-medium">Variance</th>
                </tr></thead>
                <tbody>
                  {(budgetActual ?? []).map((b, i) => {
                    const variance = Number(b.budget_amount ?? 0) - Number(b.actual_amount ?? 0)
                    return (
                      <tr key={i} className="border-b last:border-0">
                        <td className="py-2">{b.category ?? b.cost_centre ?? '-'}</td>
                        <td className="py-2 text-right tabular-nums">{money(b.budget_amount)}</td>
                        <td className="py-2 text-right tabular-nums">{money(b.actual_amount)}</td>
                        <td className={`py-2 text-right tabular-nums ${variance < 0 ? 'text-red-600' : 'text-green-600'}`}>{money(Math.abs(variance))} {variance < 0 ? 'over' : 'under'}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <section className={card}>
          <h2 className="text-base font-semibold mb-3">Recent Expenses</h2>
          {(recentExpenses ?? []).length > 0 ? (
            <ul className="divide-y text-sm">
              {(recentExpenses ?? []).map(e => (
                <li key={e.id} className="flex items-center justify-between py-2">
                  <div>
                    <p className="font-medium">{e.description}</p>
                    <p className="text-xs text-muted-foreground">{date(e.expense_date)}</p>
                  </div>
                  <div className="text-right">
                    <p className="tabular-nums font-medium">{money(e.amount)}</p>
                    <StatusBadge status={e.status} />
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">No expenses yet.</p>}
        </section>
      </div>
    </div>
  )
}
