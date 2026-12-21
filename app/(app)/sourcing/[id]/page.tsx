import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { LotForm } from '../lot-form'

export default async function LotDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const me = await requireRole('admin', 'lead', 'viewer')
  const supabase = await createClient()
  const { data: lot } = await supabase.from('herb_lots').select('*').eq('id', id).single()

  if (!lot) notFound()

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/sourcing" className="grid size-9 place-items-center rounded-xl bg-background neu-raised-sm hover:text-foreground active:neu-pressed"><ArrowLeft className="size-4" /></Link>
        <PageHeader title={`Lot ${lot.lot_no} — ${lot.herb_name}`} />
      </div>
      <LotForm lot={lot} canEdit={me.role !== 'viewer'} />
    </div>
  )
}
