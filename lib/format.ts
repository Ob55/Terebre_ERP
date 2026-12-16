const kes = new Intl.NumberFormat('en-KE', { style: 'currency', currency: 'KES', minimumFractionDigits: 2 })
const dt = new Intl.DateTimeFormat('en-KE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Nairobi' })
const d = new Intl.DateTimeFormat('en-KE', { dateStyle: 'medium', timeZone: 'Africa/Nairobi' })

export const money = (n: number | string | null | undefined) => kes.format(Number(n ?? 0))
export const dateTime = (s: string | null | undefined) => (s ? dt.format(new Date(s)) : '')
export const date = (s: string | null | undefined) => (s ? d.format(new Date(s)) : '')
