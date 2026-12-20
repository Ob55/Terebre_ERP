import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { TemplateList } from './template-list'

export default async function MessageTemplatesPage() {
  await requireRole('admin')
  const supabase = await createClient()
  const { data: templates } = await supabase.from('message_templates').select('*').order('event_type')
  return (
    <div className="space-y-6">
      <PageHeader title="Message templates" description="SMS and email templates sent when events happen. Use {{variable}} for dynamic values." />
      <TemplateList templates={templates ?? []} />
    </div>
  )
}
