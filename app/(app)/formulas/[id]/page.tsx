import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { money } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { StatusBadge } from '@/components/status-badge'
import { FormulaForm } from '../formula-form'

export default async function FormulaDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const me = await requireRole('admin', 'lead', 'viewer')
  const supabase = await createClient()

  const [{ data: formula }, { data: royalties }] = await Promise.all([
    supabase.from('formulas').select('*').eq('id', id).single(),
    supabase.from('royalty_statements').select('*').eq('formula_id', id).order('period_year', { ascending: false }).order('period_quarter', { ascending: false }),
  ])

  if (!formula) notFound()

  const card = 'rounded-2xl border border-black/[0.06] bg-card p-5 shadow-[0_1px_2px_rgba(17,23,20,0.04)]'

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/formulas" className="grid size-9 place-items-center rounded-xl bg-background neu-raised-sm hover:text-foreground active:neu-pressed"><ArrowLeft className="size-4" /></Link>
        <PageHeader title={`${formula.code} — ${formula.name}`} />
        <StatusBadge status={formula.status} />
      </div>

      <FormulaForm formula={formula} canEdit={me.role !== 'viewer'} />

      {(royalties ?? []).length > 0 && (
        <section className={card}>
          <h2 className="text-base font-semibold mb-3">Royalty Statements</h2>
          <ul className="divide-y text-sm">
            {(royalties ?? []).map((r) => (
              <li key={r.id} className="flex items-center justify-between py-2">
                <div>
                  <p className="font-medium">{r.statement_no}</p>
                  <p className="text-xs text-muted-foreground">Q{r.period_quarter} {r.period_year}</p>
                </div>
                <div className="text-right">
                  <p className="font-semibold tabular-nums">{money(r.royalty_amount)}</p>
                  <StatusBadge status={r.status} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
