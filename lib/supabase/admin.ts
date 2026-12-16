import { createClient } from '@supabase/supabase-js'

// Service-role client. Bypasses RLS: use only in invites, M-Pesa callbacks and cron.
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )
}
