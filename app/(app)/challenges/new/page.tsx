import { requireRole } from '@/lib/auth'
import { PageHeader } from '@/components/page-header'
import { ChallengeForm } from '../challenge-form'

export const metadata = { title: 'New Challenge' }

export default async function NewChallengePage() {
  await requireRole('admin', 'lead')
  return (
    <div>
      <PageHeader title="New Challenge" />
      <ChallengeForm />
    </div>
  )
}
