import { type EmailOtpType } from '@supabase/supabase-js'
import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'

// Invite and password-recovery emails link here with a token_hash (see supabase/templates).
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const tokenHash = searchParams.get('token_hash')
  const type = searchParams.get('type') as EmailOtpType | null
  const next = searchParams.get('next') ?? '/auth/set-password'
  const safeNext = next.startsWith('/') && !next.startsWith('//') ? next : '/'

  if (tokenHash && type) {
    const supabase = await createClient()
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash })
    if (!error) return NextResponse.redirect(new URL(safeNext, request.url))
  }
  const url = new URL('/login', request.url)
  url.searchParams.set('error', 'link-expired')
  return NextResponse.redirect(url)
}
