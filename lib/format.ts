const kes = new Intl.NumberFormat('en-KE', { style: 'currency', currency: 'KES', minimumFractionDigits: 2 })
const dt = new Intl.DateTimeFormat('en-KE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Nairobi' })
const d = new Intl.DateTimeFormat('en-KE', { dateStyle: 'medium', timeZone: 'Africa/Nairobi' })

export const money = (n: number | string | null | undefined) => kes.format(Number(n ?? 0))
export const dateTime = (s: string | null | undefined) => (s ? dt.format(new Date(s)) : '')
export const date = (s: string | null | undefined) => (s ? d.format(new Date(s)) : '')

const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi' })
export const todayNairobi = () => ymd.format(new Date())
/** Full years since a yyyy-mm-dd date of birth, or null when it is not known. */
export function age(dob: string | null | undefined): number | null {
  if (!dob) return null
  const today = todayNairobi()
  return Number(today.slice(0, 4)) - Number(dob.slice(0, 4)) - (today.slice(5) < dob.slice(5, 10) ? 1 : 0)
}

/** "Today", "Yesterday" or the date, in Nairobi. Used as the heading over a day's rows. */
export function dayLabel(s: string) {
  const day = ymd.format(new Date(s)), now = Date.now()
  return day === ymd.format(now) ? 'Today' : day === ymd.format(now - 86_400_000) ? 'Yesterday' : date(s)
}
const hm = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Nairobi', hour: '2-digit', minute: '2-digit' })
export const clock = (s: string) => hm.format(new Date(s))
