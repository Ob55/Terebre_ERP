import { requireRole } from '@/lib/auth'
import { FormShell } from '@/components/form-shell'
import { AgentForm } from '../agent-form'

export default async function NewAgentPage() {
  await requireRole('admin', 'lead')
  return (
    <FormShell title="New agent" description="Add a sales agent with territory and commission details.">
      <AgentForm />
    </FormShell>
  )
}
