import { displayPhone, isKenyanMobile } from '@/lib/phone'

// Who paid. M-Pesa's Paybill message carries only the first name, and a scrambled phone number.
// A prompt's own result carries no name at all, so those fall back to the customer's.
const NO_NAME = /^m-pesa customer$/i

export function payerOf(name: string | null | undefined, customer: string | null | undefined): { name: string; from: 'mpesa' | 'customer' | null } {
  const paid = name?.trim().replace(/\s+/g, ' ') ?? '', known = customer?.trim() ?? ''
  if (paid && !NO_NAME.test(paid)) {
    // "BRIAN" paying for customer "Brian Mwangi" is the same person: show the full name.
    const full = !paid.includes(' ') && known.toLowerCase().split(/\s+/).includes(paid.toLowerCase())
    return { name: full ? known : paid, from: 'mpesa' }
  }
  return known && !NO_NAME.test(known) ? { name: known, from: 'customer' } : { name: '', from: null }
}

/** The first real phone number in the list, ready to show. Safaricom's scrambled ones are skipped. */
export const payerPhone = (...phones: (string | null | undefined)[]) => displayPhone(phones.find((p) => p && isKenyanMobile(p)) ?? '')

export function paidVia(p: { method: string; source: string }, online: boolean) {
  if (p.method !== 'mpesa') return p.method[0].toUpperCase() + p.method.slice(1)
  return online ? 'Website' : p.source === 'mpesa' ? 'Paybill' : 'M-Pesa, by staff'
}
