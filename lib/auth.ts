import { cache } from 'react'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import type { Profile, Role } from '@/lib/types'

type Claims = {
  sub: string; email?: string
  app_metadata?: { app_role?: Role; supplier_id?: string | null; customer_id?: string | null }
  user_metadata?: { full_name?: string }
}

// Signed-in user for rendering, from the verified JWT: no database round trip.
// Safe because every query is still filtered by RLS, which re-reads role and `active` from
// public.profiles. Role changes and deactivation update app_metadata and ban the account.
export const getProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  const c = data?.claims as Claims | undefined
  if (!c?.sub) return null
  const role = c.app_metadata?.app_role
  if (!role) return getFreshProfile()          // older sessions without the claim
  return {
    id: c.sub, email: c.email ?? '', full_name: c.user_metadata?.full_name || c.email || '',
    role, supplier_id: c.app_metadata?.supplier_id ?? null,
    customer_id: c.app_metadata?.customer_id ?? null, active: true,
  } as Profile
})

// Authoritative profile from the database, for anything that changes data.
export const getFreshProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getClaims()
  const sub = auth?.claims?.sub
  if (!sub) return null
  const { data } = await supabase.from('profiles')
    .select('id, full_name, email, role, supplier_id, customer_id, active').eq('id', sub).single()
  return (data as Profile) ?? null
})

// Page guard: sends people without one of `roles` somewhere they belong.
export async function requireRole(...roles: Role[]): Promise<Profile> {
  const profile = await getProfile()
  if (!profile || !profile.active) redirect('/login')
  if (roles.length && !roles.includes(profile.role)) {
    redirect(profile.role === 'supplier' ? '/supplier' : profile.role === 'customer' ? '/portal' : '/dashboard')
  }
  return profile
}

// Server-action guard (checks the database): returns an error message instead of redirecting.
export async function assertRole(...roles: Role[]): Promise<Profile | string> {
  const profile = await getFreshProfile()
  if (!profile || !profile.active) return 'Your session has expired. Sign in again.'
  if (!roles.includes(profile.role)) return 'You do not have permission to do this.'
  return profile
}
