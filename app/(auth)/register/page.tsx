'use client'

import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff, Loader2, Lock, Mail, Phone, User } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import logo from '@/public/brand/logo.png'

function friendly(message: string) {
  if (/already registered|already.*exist/i.test(message)) return 'An account with this email already exists. Try signing in instead.'
  if (/password.*short|at least/i.test(message)) return 'Password must be at least 6 characters.'
  if (/invalid.*email/i.test(message)) return 'Enter a valid email address.'
  if (/rate limit|too many/i.test(message)) return 'Too many attempts. Wait a minute and try again.'
  if (/fetch|network/i.test(message)) return 'Can\u2019t reach the server. Check your internet connection.'
  return message
}

export default function RegisterPage() {
  const router = useRouter()
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [message, setMessage] = useState<{ kind: 'error' | 'ok'; text: string } | null>(null)
  const [loading, setLoading] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setMessage(null)
    setLoading(true)

    const supabase = createClient()

    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { full_name: fullName.trim(), phone: phone.trim() },
      },
    })

    if (error) {
      setMessage({ kind: 'error', text: friendly(error.message) })
      setLoading(false)
      return
    }

    if (!data.user) {
      setMessage({ kind: 'error', text: 'Something went wrong. Please try again.' })
      setLoading(false)
      return
    }

    const reg = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: data.user.id, fullName: fullName.trim(), phone: phone.trim(), email: email.trim() }),
    })
    const regJson = await reg.json()
    if (!reg.ok) {
      setMessage({ kind: 'error', text: regJson.error ?? 'Could not complete registration.' })
      setLoading(false)
      return
    }

    if (!data.session) {
      setMessage({ kind: 'ok', text: 'Account created! We have sent a verification link to your email. Open the link to verify your account, then sign in.' })
      setLoading(false)
      return
    }

    router.replace('/portal')
    router.refresh()
  }

  return (
    <div>
      <Image src={logo} alt="Terebra Agri Services" priority className="mb-10 h-9 w-auto lg:hidden" />

      <h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight">
        Create your account
      </h1>
      <p className="mt-2 text-[15px] text-muted-foreground">
        Sign up to view your invoices, quotations and delivery documents.
      </p>

      <form onSubmit={submit} className="mt-8 space-y-5">
        <div className="space-y-2">
          <Label htmlFor="full_name">Full name</Label>
          <div className="relative">
            <User className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="full_name" type="text" autoComplete="name" required autoFocus
              placeholder="Your full name" value={fullName} onChange={(e) => setFullName(e.target.value)}
              className="h-12 rounded-xl bg-background pl-10 text-[15px]"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="phone">Phone number</Label>
          <div className="relative">
            <Phone className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="phone" type="tel" autoComplete="tel" required
              placeholder="07XX XXX XXX" value={phone} onChange={(e) => setPhone(e.target.value)}
              className="h-12 rounded-xl bg-background pl-10 text-[15px]"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="email" type="email" autoComplete="email" inputMode="email" required
              placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)}
              className="h-12 rounded-xl bg-background pl-10 text-[15px]"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="password" type={show ? 'text' : 'password'} autoComplete="new-password" required
              minLength={6} placeholder="At least 6 characters"
              value={password} onChange={(e) => setPassword(e.target.value)}
              className="h-12 rounded-xl bg-background px-10 text-[15px]"
            />
            <button
              type="button" onClick={() => setShow((s) => !s)}
              aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}
              className="absolute right-1.5 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </div>

        {message && (
          <p role={message.kind === 'error' ? 'alert' : 'status'}
             className={message.kind === 'error'
               ? 'rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800'
               : 'rounded-lg border border-green-200 bg-green-50 px-3.5 py-2.5 text-sm text-green-900'}>
            {message.text}
          </p>
        )}

        <Button type="submit" disabled={loading}
                className="h-12 w-full rounded-xl bg-sidebar text-[15px] font-medium text-white hover:bg-sidebar/90">
          {loading && <Loader2 className="size-4 animate-spin" />}
          {loading ? 'Creating account...' : 'Create account'}
        </Button>
      </form>

      <p className="mt-8 border-t pt-6 text-sm text-muted-foreground">
        Already have an account?{' '}
        <Link href="/login" className="font-medium text-[#3F7A22] underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  )
}
