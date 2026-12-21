import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent } from '@/components/ui/card'
import { DataTable, type Row } from '@/components/data-table'
import { dateTime } from '@/lib/format'

export const metadata = { title: 'WhatsApp Assistant' }

export default async function WhatsAppPage() {
  await requireRole('admin', 'lead')
  const supabase = await createClient()

  const { data: msgs } = await supabase.from('whatsapp_messages')
    .select('id, phone, direction, body, intent, handled_by, customers(full_name), created_at')
    .order('created_at', { ascending: false })
    .limit(200)

  const total = msgs?.length ?? 0
  const botHandled = (msgs ?? []).filter((m) => m.handled_by === 'bot').length
  const agentHandled = total - botHandled

  const rows: Row[] = (msgs ?? []).map((m) => ({
    id: m.id,
    customer: (m.customers as unknown as { full_name: string } | null)?.full_name ?? m.phone,
    direction: m.direction,
    body: m.body?.slice(0, 60) + ((m.body?.length ?? 0) > 60 ? '...' : ''),
    intent: m.intent ?? '-',
    handled_by: m.handled_by ?? 'bot',
    date: dateTime(m.created_at),
  }))

  return (
    <div className="space-y-4">
      <PageHeader title="WhatsApp Assistant" description="Customer self-service via WhatsApp. Requires WhatsApp Business API webhook in Settings to go live." />
      <div className="grid gap-4 sm:grid-cols-3">
        <Card><CardContent className="pt-6"><p className="text-sm text-muted-foreground">Messages (last 200)</p><p className="text-2xl font-semibold tabular-nums">{total}</p></CardContent></Card>
        <Card><CardContent className="pt-6"><p className="text-sm text-muted-foreground">Bot-handled</p><p className="text-2xl font-semibold tabular-nums">{botHandled}</p></CardContent></Card>
        <Card><CardContent className="pt-6"><p className="text-sm text-muted-foreground">Agent-handled</p><p className="text-2xl font-semibold tabular-nums">{agentHandled}</p></CardContent></Card>
      </div>
      {rows.length > 0 ? (
        <DataTable
          filename="whatsapp-messages"
          searchPlaceholder="Search messages"
          rows={rows}
          columns={[
            { key: 'customer', header: 'Customer' },
            { key: 'direction', header: 'Direction', kind: 'status' },
            { key: 'body', header: 'Message' },
            { key: 'intent', header: 'Intent' },
            { key: 'handled_by', header: 'Handled by', kind: 'status' },
            { key: 'date', header: 'Date' },
          ]}
        />
      ) : (
        <Card><CardContent className="pt-6 text-center text-muted-foreground">No WhatsApp messages yet. Configure the WhatsApp Business API webhook to start receiving messages.</CardContent></Card>
      )}
    </div>
  )
}
