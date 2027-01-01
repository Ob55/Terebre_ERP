import { requireRole } from '@/lib/auth'
import { callbackUrl, isSandbox, mpesaConfigured } from '@/lib/mpesa/daraja'
import { createClient } from '@/lib/supabase/server'
import { dateTime } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { StatusBadge } from '@/components/status-badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ConnectPaybill, RegisterButton, SimulateForm } from './mpesa-tools'

export default async function MpesaSettingsPage() {
  await requireRole('admin')
  const { data: st } = await (await createClient()).from('settings').select('paybill_no, paybill_auto_at').eq('id', 1).single()
  const configured = mpesaConfigured()
  const publicBase = process.env.MPESA_PUBLIC_URL || process.env.NEXT_PUBLIC_SITE_URL || ''
  const reachable = publicBase.startsWith('https://')
  const mask = (u: string) => u.replace(/\/[^/]+$/, '/••••••')

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title="M-Pesa" description="Safaricom Daraja: paybill confirmations (C2B) and payment prompts (STK Push)." />
      <Card>
        <CardHeader>
          <CardTitle>Paybill {st?.paybill_no ?? '(not set)'}: automatic confirmation</CardTitle>
          <CardDescription>
            {st?.paybill_auto_at ? `On since ${dateTime(st.paybill_auto_at)}. Safaricom reports every payment, and website codes are confirmed by the system.`
              : 'Off: staff confirm website codes by hand. Connect the Paybill and the system confirms them by itself.'}
          </CardDescription>
        </CardHeader>
        <CardContent><ConnectPaybill connected={Boolean(st?.paybill_auto_at)} /></CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Status</CardTitle></CardHeader>
        <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
          <div><p className="text-muted-foreground">Environment</p><p className="font-medium">{isSandbox() ? 'Sandbox (test money)' : 'Production'}</p></div>
          <div><p className="text-muted-foreground">Daraja keys</p><StatusBadge status={configured ? 'active' : 'inactive'} /> {configured ? 'set' : 'missing: add MPESA_CONSUMER_KEY and MPESA_CONSUMER_SECRET'}</div>
          <div><p className="text-muted-foreground">Paybill (C2B shortcode)</p><p className="font-medium">{process.env.MPESA_C2B_SHORTCODE || '—'}</p></div>
          <div><p className="text-muted-foreground">STK shortcode</p><p className="font-medium">{process.env.MPESA_STK_SHORTCODE || '—'}</p></div>
          <div className="sm:col-span-2"><p className="text-muted-foreground">Confirmation URL</p><code className="text-xs">{mask(callbackUrl('c2b/confirmation'))}</code></div>
          <div className="sm:col-span-2"><p className="text-muted-foreground">STK callback URL</p><code className="text-xs">{mask(callbackUrl('stk/callback'))}</code></div>
          {!reachable && (
            <p className="sm:col-span-2 rounded-lg border border-amber-300 bg-amber-50 p-3">
              Safaricom can only call a public https address. Set MPESA_PUBLIC_URL to your Vercel URL (or an ngrok tunnel while testing locally).
            </p>
          )}
        </CardContent>
      </Card>
      {/* Sandbox only: the live Paybill is registered once, with Connect Paybill above. */}
      {isSandbox() && (
        <>
          <Card>
            <CardHeader>
              <CardTitle>1. Register callback URLs</CardTitle>
              <CardDescription>Once per paybill, and again whenever the public URL changes.</CardDescription>
            </CardHeader>
            <CardContent><RegisterButton disabled={!configured || !reachable} /></CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>2. Test a payment (sandbox)</CardTitle>
              <CardDescription>Safaricom sends a fake paybill payment to the confirmation URL, exactly like a real customer payment.</CardDescription>
            </CardHeader>
            <CardContent><SimulateForm disabled={!configured || !reachable} /></CardContent>
          </Card>
        </>
      )}
      <p className="text-sm text-muted-foreground">
        Until M-Pesa is live, record paybill payments by hand under Payments. Each M-Pesa code can only be recorded once, so automatic confirmations never double-post.
      </p>
    </div>
  )
}
