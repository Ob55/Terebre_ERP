'use client'

import { Suspense, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowLeft, Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { IDLE_MINUTES, markSignedIn } from '@/components/layout/session-guard'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import logo from '@/public/brand/logo.png'

const NOTICES: Record<string, string> = {
  idle: `You were signed out after ${IDLE_MINUTES} minutes without activity.`,
  closed: 'For security, please sign in again after closing the app.',
}

function friendly(message: string) {
  if (/invalid login credentials/i.test(message)) return "That email and password don't match. Check them and try again."
  if (/rate limit|too many/i.test(message)) return 'Too many attempts. Wait a minute and try again.'
  if (/fetch|network/i.test(message)) return "Can't reach the server. Check your internet connection."
  return message
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  )
}

function LoginForm() {
  const router = useRouter()
  const reason = useSearchParams().get('reason')
  const [mode, setMode] = useState<'login' | 'reset'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [notice, setNotice] = useState<string | null>(reason ? NOTICES[reason] ?? null : null)
  const [message, setMessage] = useState<{ kind: 'error' | 'ok'; text: string } | null>(null)
  const [loading, setLoading] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setMessage(null)
    setNotice(null)
    setLoading(true)
    const supabase = createClient()
    if (mode === 'login') {
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
      // Signed up but never entered the emailed code: send a fresh one and go to that step.
      if (error && /email not confirmed/i.test(error.message)) {
        await supabase.auth.resend({ type: 'signup', email: email.trim() })
        router.push(`/register?verify=${encodeURIComponent(email.trim())}`)
        return
      }
      if (error) {
        setMessage({ kind: 'error', text: friendly(error.message) })
        setLoading(false)
        return
      }
      let role = data.user?.app_metadata?.app_role
      if (!role) {
        // Email confirmed, but registration was cut short: finish it now. 409 = nothing to finish (an older staff account).
        const res = await fetch('/api/auth/register', { method: 'POST', body: '{}' }).catch(() => null)
        if (res?.ok) {
          await supabase.auth.refreshSession()
          role = 'customer'
        } else if (res?.status !== 409) {
          const json = await res?.json().catch(() => null)
          await supabase.auth.signOut()
          setMessage({ kind: 'error', text: json?.error ?? 'Could not finish setting up your account. Try again.' })
          setLoading(false)
          return
        }
      }
      markSignedIn()
      router.replace(role === 'customer' ? '/portal' : '/')
      router.refresh()
    } else {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim())
      setLoading(false)
      setMessage(error
        ? { kind: 'error', text: friendly(error.message) }
        : { kind: 'ok', text: 'If that email has an account, a reset link is on its way. Check your inbox.' })
    }
  }

  const switchMode = (m: 'login' | 'reset') => { setMode(m); setMessage(null); setNotice(null) }

  return (
    <div>
      <Image src={logo} alt="Terebra Agri Services" priority className="mb-10 h-9 w-auto lg:hidden" />

      <h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight">
        {mode === 'login' ? 'Welcome back' : 'Reset your password'}
      </h1>
      {mode === 'login' && (
        <div className="mt-3 flex items-center gap-4 text-sm">
          <Link href="/register" className="font-medium text-[#3F7A22] underline-offset-4 hover:underline">Create account</Link>
          <span className="text-muted-foreground/40">|</span>
          <span className="font-medium text-foreground">Sign in</span>
        </div>
      )}
      <p className="mt-2 text-[15px] text-muted-foreground">
        {mode === 'login'
          ? 'Sign in to Terebra with your email.'
          : 'Enter your email and we\u2019ll send you a link to choose a new password.'}
      </p>

      {notice && (
        <p role="status" className="mt-6 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">
          {notice}
        </p>
      )}

      <form onSubmit={submit} className="mt-8 space-y-5">
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="email" type="email" autoComplete="email" inputMode="email" required autoFocus
              placeholder="you@company.com" value={email} onChange={(e) => setEmail(e.target.value)}
              className="h-12 rounded-xl bg-background pl-10 text-[15px]"
            />
          </div>
        </div>

        {mode === 'login' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Password</Label>
              <button type="button" onClick={() => switchMode('reset')}
                      className="shrink-0 text-sm font-medium text-[#3F7A22] underline-offset-4 hover:underline">
                Forgot password?
              </button>
            </div>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="password" type={show ? 'text' : 'password'} autoComplete="current-password" required
                placeholder="Your password" value={password} onChange={(e) => setPassword(e.target.value)}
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
        )}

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
          {loading ? (mode === 'login' ? 'Signing in…' : 'Sending…') : mode === 'login' ? 'Sign in' : 'Send reset link'}
        </Button>
      </form>

      {mode === 'reset' ? (
        <button type="button" onClick={() => switchMode('login')}
                className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Back to sign in
        </button>
      ) : (
        <p className="mt-8 border-t pt-6 text-sm text-muted-foreground">
          New patient?{' '}
          <Link href="/register" className="font-medium text-[#3F7A22] underline-offset-4 hover:underline">
            Create your account
          </Link>{' '}
          and tell the doctor about your condition.
        </p>
      )}
      <p className="mt-4 text-center text-xs text-muted-foreground">
        <Link href="/privacy" className="hover:underline underline-offset-4">Privacy Policy</Link>
      </p>
    </div>
  )
}
