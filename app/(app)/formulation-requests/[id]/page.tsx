import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { date, dateTime } from '@/lib/format'
import { RequestActions } from './request-actions'
import { displayPhone } from '@/lib/phone'
import { CustomerPanel, Facts, Panel, RecordHero, Split, recordLink } from '@/components/record'

export default async function FormulationRequestPage(props: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requireRole('admin', 'lead')
  const { id } = await props.params
  const supabase = await createClient()
  const { data: req } = await supabase.from('formulation_requests')
    .select('*, customers(id, full_name, customer_no, phone, email)')
    .eq('id', id).maybeSingle()
  if (!req) notFound()
  const c = req.customers as unknown as { id: string; full_name: string; customer_no: string; phone: string; email: string | null }
  const canWrite = me.role !== 'viewer'

  return (
    <div className="space-y-6">
      <RecordHero back={{ href: '/formulation-requests', label: 'Formulation requests' }} label={`Request ${req.request_no}`} title={c.full_name} status={req.status} meta={[c.customer_no, `asked ${dateTime(req.created_at)}`]} />
      <Split aside={<>
        {canWrite && !['cancelled', 'declined', 'accepted'].includes(req.status) && <Panel title="Next step"><RequestActions requestId={req.id} status={req.status} hasProposal={!!req.proposal_text} /></Panel>}
        <CustomerPanel id={c.id} name={c.full_name} lines={[c.customer_no, displayPhone(c.phone), c.email]} />
        <Panel title="Details">
          <Facts items={[
            ['Submitted', dateTime(req.created_at)], ['Consent', req.consent_given ? `Yes (${date(req.consent_at)})` : 'Not given'],
            ['Quotation', req.quote_id && <Link href={`/quotations/${req.quote_id}`} className={recordLink}>View quote</Link>],
          ]} />
        </Panel>
      </>}>
        <Panel title="What they asked for">
          <p className="max-w-[75ch] whitespace-pre-wrap">{req.description}</p>
          <div className="mt-6 empty:hidden"><Facts wide items={[['Health conditions', req.health_conditions], ['Current medicines', req.current_medicines], ['Allergies', req.allergies], ['Notes', req.notes]]} /></div>
        </Panel>
        {req.proposal_text && (
          <Panel title="Proposal">
            <p className="max-w-[75ch] whitespace-pre-wrap">{req.proposal_text}</p>
            {req.proposed_at && <p className="mt-3 text-sm text-muted-foreground">Sent {dateTime(req.proposed_at)}</p>}
          </Panel>
        )}
      </Split>
    </div>
  )
}
