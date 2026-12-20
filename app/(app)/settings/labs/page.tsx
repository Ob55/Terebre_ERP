import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { LabPartnerList } from './lab-list'

export const metadata = { title: 'Lab Partners' }

export default async function LabPartnersPage() {
  await requireRole('admin')
  const supabase = await createClient()
  const { data: labs } = await supabase.from('lab_partners').select('*').order('name')

  return (
    <div>
      <PageHeader title="Lab Partners" description="Manage partner labs for health testing." />
      <LabPartnerList labs={labs ?? []} />
    </div>
  )
}
