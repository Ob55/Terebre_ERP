// Signs in as each demo user, then requests pages with that session's cookies
// and prints where each lands. Run with the dev server on :3010.
import { createServerClient } from '@supabase/ssr'

const BASE = process.env.BASE_URL ?? 'http://localhost:3010'
const PAGES = ['/dashboard', '/users', '/settings', '/audit', '/notifications', '/supplier']
const EXPECT = {
  admin:    { '/dashboard': 200, '/users': 200, '/settings': 200, '/audit': 200, '/notifications': 200, '/supplier': '/dashboard' },
  lead:     { '/dashboard': 200, '/users': '/dashboard', '/settings': '/dashboard', '/audit': 200, '/notifications': 200, '/supplier': '/dashboard' },
  viewer:   { '/dashboard': 200, '/users': '/dashboard', '/settings': '/dashboard', '/audit': '/dashboard', '/notifications': 200, '/supplier': '/dashboard' },
  supplier: { '/dashboard': '/supplier', '/users': '/supplier', '/settings': '/supplier', '/audit': '/supplier', '/notifications': '/supplier', '/supplier': 200 },
  anon:     Object.fromEntries(PAGES.map((p) => [p, '/login'])),
}
let failures = 0

async function cookiesFor(role) {
  if (role === 'anon') return ''
  const jar = new Map()
  const sb = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (list) => list.forEach(({ name, value }) => jar.set(name, value)),
    },
  })
  const { error } = await sb.auth.signInWithPassword({ email: `${role}@terebra.local`, password: 'Terebra123!' })
  if (error) throw error
  return [...jar].map(([n, v]) => `${n}=${v}`).join('; ')
}

for (const role of Object.keys(EXPECT)) {
  const cookie = await cookiesFor(role)
  for (const page of PAGES) {
    const res = await fetch(BASE + page, { headers: { cookie }, redirect: 'manual' })
    let got = res.status
    if (got >= 300 && got < 400) got = new URL(res.headers.get('location'), BASE).pathname
    // Server-component redirect() renders 200 with a meta refresh in dev for RSC; follow the body hint too.
    if (got === 200) {
      const body = await res.text()
      const m = body.match(/NEXT_REDIRECT;[a-z]+;([^;"]+);/)
      if (m) got = m[1]
      else if (/Application error|Unhandled Runtime Error/.test(body)) got = 'ERROR'
    }
    const ok = got === EXPECT[role][page]
    if (!ok) failures++
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${role.padEnd(8)} ${page.padEnd(15)} -> ${got}${ok ? '' : `  (expected ${EXPECT[role][page]})`}`)
  }
}
console.log(failures ? `\n${failures} failed` : '\nAll page checks passed')
process.exit(failures ? 1 : 0)
