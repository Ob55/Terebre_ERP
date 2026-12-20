import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { CampaignForm } from '../campaign-form'

export const metadata = { title: 'New campaign' }

export default async function NewCampaignPage() {
  await requireRole('admin', 'lead')
  const supabase = await createClient()
  const { data: offers } = await supabase.from('offers')
    .select('id, code, name').eq('active', true).order('code')
  return (
    <div className="space-y-6">
      <PageHeader title="New campaign" description="Create a marketing or service campaign." />
      <CampaignForm offers={offers ?? []} />
    </div>
  )
}
