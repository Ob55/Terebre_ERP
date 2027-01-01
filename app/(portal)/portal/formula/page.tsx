import { redirect } from 'next/navigation'
import { getProfile } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { date } from '@/lib/format'
import { HelpPanel, Pill, PortalHead, Split, panel } from '@/components/portal'
import { FormulaForm } from './formula-form'

export const metadata = { title: 'Custom formula' }

const STATUS: Record<string, { text: string; tone: 'good' | 'wait' | 'bad' }> = {
  pending: { text: 'Received', tone: 'wait' }, under_review: { text: 'Being reviewed', tone: 'wait' }, proposal_sent: { text: 'Proposal ready. We will call you', tone: 'good' },
  accepted: { text: 'Accepted', tone: 'good' }, declined: { text: 'Declined', tone: 'bad' }, cancelled: { text: 'Cancelled', tone: 'bad' },
}

export default async function FormulaPage() {
  const me = await getProfile()
  if (!me || me.role !== 'customer' || !me.customer_id) redirect('/login')
  const { data: mine } = await createAdminClient().from('formulation_requests').select('id, request_no, created_at, description, status').eq('customer_id', me.customer_id).order('created_at', { ascending: false }).limit(10)
  const open = mine?.some((r) => ['pending', 'under_review', 'proposal_sent'].includes(r.status))

  return (
    <div>
      <PortalHead title="Custom formula">A herbal blend prepared for you. We review your answers, then contact you within 3 working days with a recommendation and the price.</PortalHead>
      <Split>
        <div className="space-y-6">
          {mine && mine.length > 0 && (
            <section className={panel}>
              <h2 className="text-xl font-semibold tracking-tight">Your requests</h2>
              <ul className="mt-2 divide-y">
                {mine.map((r) => <li key={r.id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 py-4 text-base last:pb-0"><div className="min-w-0 flex-1"><p className="font-semibold">{r.request_no} <span className="font-normal text-muted-foreground">{date(r.created_at)}</span></p><p className="line-clamp-2 break-words text-muted-foreground">{r.description}</p></div><Pill tone={STATUS[r.status]?.tone ?? 'wait'}>{STATUS[r.status]?.text ?? r.status}</Pill></li>)}
              </ul>
            </section>
          )}
          {!open && <FormulaForm />}
        </div>
        <aside className="space-y-6">
          <p className="rounded-2xl bg-accent p-6 text-base leading-relaxed text-accent-foreground">Keep taking the medicines your doctor prescribed. Talk to your doctor before changing anything.</p>
          <HelpPanel />
        </aside>
      </Split>
    </div>
  )
}
