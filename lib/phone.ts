// Mirrors public.normalize_phone(): Kenyan mobiles to 2547XXXXXXXX / 2541XXXXXXXX.
export function normalizePhone(p: string) {
  const d = p.replace(/\D/g, '')
  if (/^0[17]\d{8}$/.test(d)) return '254' + d.slice(1)
  if (/^[17]\d{8}$/.test(d)) return '254' + d
  return d
}
export const isKenyanMobile = (p: string) => /^254[17]\d{8}$/.test(normalizePhone(p))
export const displayPhone = (p: string | null | undefined) =>
  p ? p.replace(/^254(\d{3})(\d{3})(\d{3})$/, '0$1 $2 $3') : ''
