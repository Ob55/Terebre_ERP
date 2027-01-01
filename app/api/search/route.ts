import { NextResponse } from 'next/server'
import { getProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

export async function GET(req: Request) {
  const profile = await getProfile()
  // Staff only: patients and suppliers must never search everyone's records.
  if (!profile || !['admin', 'lead', 'viewer', 'finance', 'care'].includes(profile.role)) return NextResponse.json([])
  const q = new URL(req.url).searchParams.get('q')?.trim()
  if (!q || q.length < 2) return NextResponse.json([])
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('global_search', { p_query: q, p_limit: 20 })
  if (error) return NextResponse.json([], { status: 500 })
  return NextResponse.json(data ?? [])
}
