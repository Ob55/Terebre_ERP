import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { AutomationList } from './automation-list'

export const metadata = { title: 'Automations' }

export default async function AutomationsPage() {
  await requireRole('admin')
  const supabase = await createClient()
  const [{ data: automations }, { data: templates }] = await Promise.all([
    supabase.from('automations').select('*').order('name'),
    supabase.from('message_templates').select('id, event_type, channel, active').order('event_type'),
  ])
  return (
    <div className="space-y-6">
      <PageHeader title="Automations" description="Automatic messages triggered by events. Marketing automations only reach customers with marketing consent." />
      <AutomationList automations={automations ?? []} templates={templates ?? []} />
    </div>
  )
}
