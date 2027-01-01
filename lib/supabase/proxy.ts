import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

// Paths reachable without a session.
const PUBLIC_PREFIXES = ['/login', '/register', '/auth', '/api/auth/register', '/api/pay', '/api/cron', '/api/shop/', '/i/']

export async function updateSession(request: NextRequest) {
  // The portal layout needs the path to know it is already on the onboarding page; without it that page redirects to itself.
  request.headers.set('x-next-pathname', request.nextUrl.pathname)
  let response = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // getClaims() verifies the JWT locally against the project's JWKS (no Auth round trip)
  // and refreshes an expired session. Nothing may run between createServerClient and this.
  const { data } = await supabase.auth.getClaims()
  const claims = data?.claims

  const path = request.nextUrl.pathname
  const isPublic = PUBLIC_PREFIXES.some((p) => path.startsWith(p))
  const redirect = (to: string) => {
    const url = request.nextUrl.clone()
    url.pathname = to
    url.search = ''
    return NextResponse.redirect(url)
  }

  if (!claims?.sub) return isPublic ? response : redirect('/login')
  if (path === '/login') return redirect('/')
  if (path.startsWith('/api') || path.startsWith('/i/')) return response

  // Role travels in app_metadata (set by invites and role changes); fall back to the profile row.
  let role = (claims.app_metadata as { app_role?: string } | undefined)?.app_role
  if (!role) {
    const { data: profile } = await supabase.from('profiles').select('role').eq('id', claims.sub).single()
    role = profile?.role
  }

  // Customers live in their own portal; staff never see it.
  const inCustomerPortal = path === '/portal' || path.startsWith('/portal/')
  if (role === 'customer' && !inCustomerPortal && !path.startsWith('/auth')) return redirect('/portal')
  if (role !== 'customer' && inCustomerPortal) return redirect('/dashboard')

  // The doctor (Care Team) works with patients only.
  const forDoctor = path === '/dashboard' || path === '/patient-conditions' || path.startsWith('/patient-conditions/')
  if (role === 'care' && !forDoctor && !path.startsWith('/auth')) return redirect('/dashboard')

  // Suppliers live in their own portal; staff never see it.
  // Exactly the portal ("/supplier" or "/supplier/..."), not /suppliers or /supplier-invoices.
  const inPortal = path === '/supplier' || path.startsWith('/supplier/')
  if (role === 'supplier' && !inPortal && !path.startsWith('/auth')) return redirect('/supplier')
  if (role !== 'supplier' && inPortal) return redirect('/dashboard')

  return response
}
