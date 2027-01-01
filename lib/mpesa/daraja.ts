// Safaricom Daraja: OAuth, C2B register/simulate, STK Push and STK status.
// Live keys come from Supabase Vault; sandbox keys from the environment.
// Callback URLs avoid the words Daraja rejects ("mpesa", "safaricom", "query", "exec"...): they live under /api/pay.

import { createAdminClient } from '@/lib/supabase/admin'

// MPESA_BASE_URL (never used in production) points tests at a fake Safaricom, so they cannot prompt a real phone.
const BASE = () => (process.env.MPESA_ENV === 'production' ? 'https://api.safaricom.co.ke' : process.env.MPESA_BASE_URL || 'https://sandbox.safaricom.co.ke')

export const mpesaConfigured = () => Boolean(process.env.MPESA_CONSUMER_KEY && process.env.MPESA_CONSUMER_SECRET)
export const isSandbox = () => process.env.MPESA_ENV !== 'production'

export function callbackUrl(kind: 'c2b/confirmation' | 'c2b/validation' | 'stk/callback') {
  const base = (process.env.MPESA_PUBLIC_URL || process.env.NEXT_PUBLIC_SITE_URL || '').replace(/\/$/, '')
  return `${base}/api/pay/${kind}/${process.env.MPESA_CALLBACK_TOKEN}`
}

type Keys = { key: string; secret: string; passkey: string }
let keys: Keys | null = null

// Production: Supabase Vault (only the server can read it, and only developers can change it: scripts/mpesa-live.mjs).
// The environment is the sandbox's source, and the fallback if Vault cannot be read.
async function credentials(): Promise<Keys> {
  if (keys) return keys
  const env = { key: process.env.MPESA_CONSUMER_KEY ?? '', secret: process.env.MPESA_CONSUMER_SECRET ?? '', passkey: process.env.MPESA_PASSKEY ?? '' }
  if (isSandbox()) return env
  const { data: v, error } = await createAdminClient().rpc('mpesa_credentials')
  if (error || !v?.mpesa_consumer_key || !v.mpesa_consumer_secret || !v.mpesa_passkey) {
    console.error(`[mpesa] live keys not read from Supabase Vault, using the environment: ${error?.message ?? 'not stored there'}`)
    return env
  }
  return (keys = { key: v.mpesa_consumer_key, secret: v.mpesa_consumer_secret, passkey: v.mpesa_passkey })
}

let cached: { token: string; expires: number } | null = null

async function token() {
  if (cached && cached.expires > Date.now() + 60_000) return cached.token
  if (!mpesaConfigured()) throw new Error('M-Pesa is not configured: add MPESA_CONSUMER_KEY and MPESA_CONSUMER_SECRET.')
  const { key, secret } = await credentials()
  const auth = Buffer.from(`${key}:${secret}`).toString('base64')
  const res = await fetch(`${BASE()}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${auth}` },
    cache: 'no-store',
  })
  if (!res.ok) throw new Error(`M-Pesa sign-in failed (HTTP ${res.status}). Check the consumer key and secret.`)
  const json = await res.json()
  cached = { token: json.access_token, expires: Date.now() + Number(json.expires_in ?? 3599) * 1000 }
  return cached.token
}

async function call<T = Record<string, unknown>>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE()}${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    cache: 'no-store',
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok || (json.ResponseCode !== undefined && String(json.ResponseCode) !== '0')) {
    throw new Error(json.errorMessage ?? json.ResponseDescription ?? json.CustomerMessage ?? `HTTP ${res.status}`)
  }
  return json as T
}

// yyyyMMddHHmmss in Nairobi time
function timestamp() {
  const p = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Nairobi', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  }).formatToParts(new Date())
  const g = (t: string) => p.find((x) => x.type === t)!.value
  return `${g('year')}${g('month')}${g('day')}${g('hour') === '24' ? '00' : g('hour')}${g('minute')}${g('second')}`
}

export function registerC2BUrls() {
  return call('/mpesa/c2b/v2/registerurl', {
    ShortCode: process.env.MPESA_C2B_SHORTCODE,
    ResponseType: 'Completed',
    ConfirmationURL: callbackUrl('c2b/confirmation'),
    ValidationURL: callbackUrl('c2b/validation'),
  })
}

// Sandbox only: pretend a customer paid the paybill.
export function simulateC2B(amount: number, billRef: string, msisdn = '254708374149') {
  if (!isSandbox()) throw new Error('Simulation is only available in the sandbox.')
  return call('/mpesa/c2b/v1/simulate', {
    ShortCode: process.env.MPESA_C2B_SHORTCODE,
    CommandID: 'CustomerPayBillOnline',
    Amount: Math.round(amount),
    Msisdn: msisdn,
    BillRefNumber: billRef,
  })
}

export type StkResult = { MerchantRequestID: string; CheckoutRequestID: string; CustomerMessage: string }

export async function stkPush(phone: string, amount: number, accountRef: string) {
  const shortcode = process.env.MPESA_STK_SHORTCODE!
  const ts = timestamp()
  return call<StkResult>('/mpesa/stkpush/v1/processrequest', {
    BusinessShortCode: shortcode,
    Password: Buffer.from(`${shortcode}${(await credentials()).passkey}${ts}`).toString('base64'),
    Timestamp: ts,
    TransactionType: 'CustomerPayBillOnline',
    Amount: Math.ceil(amount),          // M-Pesa takes whole shillings
    PartyA: phone,
    PartyB: shortcode,
    PhoneNumber: phone,
    CallBackURL: callbackUrl('stk/callback'),
    AccountReference: accountRef.slice(0, 12),
    TransactionDesc: 'Invoice',
  })
}

export async function stkStatus(checkoutRequestId: string) {
  const shortcode = process.env.MPESA_STK_SHORTCODE!
  const ts = timestamp()
  return call<{ ResultCode: string; ResultDesc: string }>('/mpesa/stkpushquery/v1/query', {
    BusinessShortCode: shortcode,
    Password: Buffer.from(`${shortcode}${(await credentials()).passkey}${ts}`).toString('base64'),
    Timestamp: ts,
    CheckoutRequestID: checkoutRequestId,
  })
}

// "20261217143005" (EAT) -> ISO timestamp
export function parseMpesaTime(t: string | number | undefined) {
  const s = String(t ?? '')
  if (!/^\d{14}$/.test(s)) return new Date().toISOString()
  return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}T${s.slice(8, 10)}:${s.slice(10, 12)}:${s.slice(12, 14)}+03:00`
}
