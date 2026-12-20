import Link from 'next/link'
import { Plus } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'
import { buttonVariants } from '@/components/ui/button'

export const metadata = { title: 'Formula Library' }

export default async function FormulasPage() {
  const me = await requireRole('admin', 'lead', 'viewer')
  const supabase = await createClient()
  const { data: formulas } = await supabase
    .from('formulas')
    .select('id, name, code, licence_holder, royalty_rate, restricted, status')
    .order('name')

  const rows: Row[] = (formulas ?? []).map((f) => ({
    id: f.id, _href: `/formulas/${f.id}`,
    code: f.code, name: f.name,
    licence_holder: f.licence_holder ?? '',
    royalty_rate: f.royalty_rate ? `${f.royalty_rate}%` : '-',
    restricted: f.restricted ? 'Yes' : 'No',
    status: f.status,
  }))

  return (
    <div>
      <PageHeader title="Formula Library" description="Restricted herbal formulations and licensing.">
        {me.role !== 'viewer' && <Link href="/formulas/new" className={buttonVariants()}><Plus /> New formula</Link>}
      </PageHeader>
      <DataTable filename="formulas" searchPlaceholder="Search formula name or code" rows={rows} columns={[
        { key: 'code', header: 'Code' },
        { key: 'name', header: 'Formula' },
        { key: 'licence_holder', header: 'Licence Holder' },
        { key: 'royalty_rate', header: 'Royalty Rate' },
        { key: 'restricted', header: 'Restricted' },
        { key: 'status', header: 'Status', kind: 'status' },
      ]} />
    </div>
  )
}
