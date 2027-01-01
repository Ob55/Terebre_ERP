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

export function friendlyAuth(message: string): string {
  if (/invalid login credentials/i.test(message)) return "That email and password don't match. Check them and try again."
  if (/already registered|already.*exist/i.test(message)) return 'An account with this email already exists. Try signing in instead.'
  if (/password.*short|at least/i.test(message)) return 'Password must be at least 6 characters.'
  if (/invalid.*email|email.*invalid/i.test(message)) return 'Enter a valid email address.'
  if (/token|otp|expired/i.test(message)) return 'That code is wrong or has expired. Check it, or send a new code.'
  if (/rate limit|too many|security purposes/i.test(message)) return 'Too many attempts. Wait a minute and try again.'
  if (/fetch|network/i.test(message)) return "Can't reach the server. Check your internet connection."
  return message
}
