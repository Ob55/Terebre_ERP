// Turn a Postgres/PostgREST error into a sentence for the person using the form.
export function friendly(e: { message?: string; code?: string } | null | undefined): string {
  if (!e) return 'Something went wrong.'
  if (e.code === '23505') {
    if (/mpesa_trans_id/.test(e.message ?? '')) return 'That M-Pesa code has already been recorded.'
    if (/sku/.test(e.message ?? '')) return 'Another product already uses that SKU.'
    return 'That record already exists.'
  }
  if (e.code === '42501' && /row-level security/.test(e.message ?? '')) return 'You do not have permission to do this.'
  return e.message ?? 'Something went wrong.'
}
