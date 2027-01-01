'use client'

import { Suspense, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowLeft, Eye, EyeOff, KeyRound, Loader2, Lock, Mail, MapPin, Phone, User, type LucideIcon } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { markSignedIn } from '@/components/layout/session-guard'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { HealthFields } from '@/components/health-fields'
import { todayNairobi } from '@/lib/format'
import { GENDER_LABEL, NO_HEALTH, checkDetails, checkHealth } from '@/lib/patient'
import logo from '@/public/brand/logo.png'

const EXISTS = 'An account with this email already exists. Try signing in instead.'

function friendly(message: string) {
  if (/already registered|already.*exist/i.test(message)) return EXISTS
  if (/password.*short|at least/i.test(message)) return 'Password must be at least 6 characters.'
  if (/invalid.*email|email.*invalid/i.test(message)) return 'Enter a valid email address.'
  if (/token|otp|expired/i.test(message)) return 'That code is wrong or has expired. Check it, or send a new code.'
  if (/rate limit|too many|security purposes/i.test(message)) return 'Too many attempts. Wait a minute and try again.'
  if (/fetch|network/i.test(message)) return 'Can’t reach the server. Check your internet connection.'
  return message
}

const field = 'h-12 rounded-xl bg-background text-[15px]'

function IconInput({ icon: Icon, label, id, ...props }: { icon: LucideIcon; label: string; id: string } & React.ComponentProps<typeof Input>) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Icon className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input id={id} className={`${field} pl-10`} {...props} />
      </div>
    </div>
  )
}

export default function RegisterPage() {
  return (
    <Suspense>
      <RegisterForm />
    </Suspense>
  )
}

const EMPTY = {
  first: '', second: '', last: '', date_of_birth: '', gender: '', phone: '', location: '',
  referral: '', email: '', password: '',
}

function RegisterForm() {
  const router = useRouter()
  const returning = useSearchParams().get('verify')     // sent here by the login page to enter the code
  const [f, setF] = useState({ ...EMPTY, email: returning ?? '' })
  const [health, setHealth] = useState(NO_HEALTH)
  const [consent, setConsent] = useState(false)
  const [step, setStep] = useState<'details' | 'code'>(returning ? 'code' : 'details')
  const [code, setCode] = useState('')
  const [verified, setVerified] = useState(false)
  const [show, setShow] = useState(false)
  const [message, setMessage] = useState<{ kind: 'error' | 'ok'; text: string } | null>(null)
  const [loading, setLoading] = useState(false)

  const set = (key: keyof typeof EMPTY) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((v) => ({ ...v, [key]: e.target.value }))
  const fail = (text: string) => { setMessage({ kind: 'error', text }); setLoading(false) }
  const email = f.email.trim()
  const details = {
    full_name: f.first.trim() && f.last.trim() ? [f.first, f.second, f.last].map((n) => n.trim()).filter(Boolean).join(' ') : '',
    phone: f.phone.trim(), date_of_birth: f.date_of_birth, gender: f.gender, location: f.location.trim(),
  }

  async function submitDetails(e: React.FormEvent) {
    e.preventDefault()
    const problem = checkDetails(details) ?? checkHealth(health)
    if (problem) return fail(problem)
    setMessage(null)
    setLoading(true)
    // The condition is not sent here: it is medical, and login accounts are not the place for it.
    const { data, error } = await createClient().auth.signUp({ email, password: f.password, options: { data: details } })
    if (error) return fail(friendly(error.message))
    if (!data.user?.identities?.length) return fail(EXISTS)
    if (data.session) return finish()                     // only if email confirmation is switched off
    setLoading(false)
    setCode('')
    setStep('code')
  }

  async function submitCode(e: React.FormEvent) {
    e.preventDefault()
    setMessage(null)
    setLoading(true)
    if (!verified) {
      const supabase = createClient()
      const { error } = await supabase.auth.verifyOtp({ email, token: code, type: 'signup' })
      if (error) return fail(friendly(error.message))
      setVerified(true)
    }
    await finish()
  }

  async function finish() {
    const supabase = createClient()
    if (f.password) {
      // If this email was signed up before but never confirmed, Supabase kept the first password and details.
      // Only now is the owner proven, so what they typed today replaces them.
      const { error: dErr } = await supabase.auth.updateUser({ data: details })
      if (dErr) return fail(friendly(dErr.message))
      const { error: pErr } = await supabase.auth.updateUser({ password: f.password })
      if (pErr && pErr.code !== 'same_password') return fail(friendly(pErr.message))
    }
    const res = await fetch('/api/auth/register', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ health, consent, referral_source: f.referral || undefined }),
    }).catch(() => null)
    const json = await res?.json().catch(() => null)
    if (!res?.ok && res?.status !== 409) return fail(json?.error ?? 'Could not complete registration. Try again.')
    await supabase.auth.refreshSession()                  // picks up the patient role
    markSignedIn()
    router.replace(json?.conditionSaved ? '/portal' : '/portal/health')
    router.refresh()
  }

  async function resend() {
    setMessage(null)
    const { error } = await createClient().auth.resend({ type: 'signup', email })
    setMessage(error ? { kind: 'error', text: friendly(error.message) } : { kind: 'ok', text: 'We sent a new code. Use the newest email.' })
  }

  const notice = message && (
    <p role={message.kind === 'error' ? 'alert' : 'status'}
       className={message.kind === 'error'
         ? 'rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800'
         : 'rounded-lg border border-green-200 bg-green-50 px-3.5 py-2.5 text-sm text-green-900'}>
      {message.text}
    </p>
  )
  const button = 'h-12 w-full rounded-xl bg-sidebar text-[15px] font-medium text-white hover:bg-sidebar/90'

  if (step === 'code') {
    return (
      <div>
        <Image src={logo} alt="Terebra Agri Services" priority className="mb-10 h-9 w-auto lg:hidden" />
        <h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight">Confirm your email</h1>
        <p className="mt-2 text-[15px] text-muted-foreground">
          We sent a 6-digit code to <strong className="break-all font-medium text-foreground">{email}</strong>. Enter it below.
        </p>
        <form onSubmit={submitCode} className="mt-8 space-y-5">
          <IconInput
            icon={KeyRound} label="Code" id="code" inputMode="numeric" autoComplete="one-time-code" required autoFocus
            pattern="[0-9]{6}" maxLength={6} title="The 6 digits from the email" placeholder="123456" disabled={verified}
            value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            className={`${field} pl-10 text-lg tracking-[0.4em]`}
          />
          {notice}
          <Button type="submit" disabled={loading} className={button}>
            {loading && <Loader2 className="size-4 animate-spin" />}
            {loading ? 'Checking...' : verified ? 'Try again' : 'Confirm and continue'}
          </Button>
        </form>
        {!verified && (
          <div className="mt-6 flex items-center justify-between gap-4 text-sm font-medium">
            <button type="button" onClick={() => { setStep('details'); setMessage(null) }}
                    className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground">
              <ArrowLeft className="size-4" /> Change email
            </button>
            <button type="button" onClick={resend} className="text-[#3F7A22] underline-offset-4 hover:underline">Send a new code</button>
          </div>
        )}
      </div>
    )
  }

  return (
    <div>
      <Image src={logo} alt="Terebra Agri Services" priority className="mb-10 h-9 w-auto lg:hidden" />

      <h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight">Create your account</h1>
      <div className="mt-3 flex items-center gap-4 text-sm">
        <span className="font-medium text-foreground">Create account</span>
        <span className="text-muted-foreground/40">|</span>
        <Link href="/login" className="font-medium text-[#3F7A22] underline-offset-4 hover:underline">Sign in</Link>
      </div>
      <p className="mt-2 text-[15px] text-muted-foreground">
        Tell us about yourself and your condition. The doctor will call you.
      </p>

      <form onSubmit={submitDetails} className="mt-8 space-y-5">
        <IconInput icon={User} label="First name" id="first_name" autoComplete="given-name" required autoFocus maxLength={45} value={f.first} onChange={set('first')} />
        <IconInput icon={User} label="Second name (optional)" id="second_name" autoComplete="additional-name" maxLength={45} value={f.second} onChange={set('second')} />
        <IconInput icon={User} label="Last name" id="last_name" autoComplete="family-name" required maxLength={45} value={f.last} onChange={set('last')} />

        <div className="grid gap-5 sm:grid-cols-2 sm:gap-3">
          <div className="space-y-2">
            <Label htmlFor="date_of_birth">Date of birth</Label>
            <Input id="date_of_birth" type="date" autoComplete="bday" required min="1900-01-01" max={todayNairobi()} suppressHydrationWarning
                   value={f.date_of_birth} onChange={set('date_of_birth')} className={field} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="gender">Gender</Label>
            <select id="gender" required value={f.gender} onChange={set('gender')}
                    className="h-12 w-full rounded-xl border border-input bg-background px-3 text-[15px] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50">
              <option value="" disabled>Choose…</option>
              {Object.entries(GENDER_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
        </div>

        <IconInput icon={Phone} label="Phone number" id="phone" type="tel" autoComplete="tel" required placeholder="07XX XXX XXX" value={f.phone} onChange={set('phone')} />
        <IconInput icon={MapPin} label="Location" id="location" required maxLength={150} placeholder="Your town or area" value={f.location} onChange={set('location')} />

        <div className="space-y-2">
          <Label htmlFor="referral">How did you hear about Terebra?</Label>
          <select id="referral" value={f.referral} onChange={set('referral')}
                  className="h-12 w-full rounded-xl border border-input bg-background px-3 text-[15px] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50">
            <option value="">Choose...</option>
            <option value="Friend or family">Friend or family</option>
            <option value="Doctor or practitioner">Doctor or practitioner</option>
            <option value="Social media">Social media</option>
            <option value="WhatsApp">WhatsApp</option>
            <option value="Online search">Online search</option>
            <option value="Event or market">Event or market</option>
            <option value="Other">Other</option>
          </select>
        </div>

        <HealthFields value={health} onChange={setHealth} large />

        <IconInput icon={Mail} label="Email" id="email" type="email" autoComplete="email" inputMode="email" required placeholder="you@example.com" value={f.email} onChange={set('email')} />

        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input id="password" type={show ? 'text' : 'password'} autoComplete="new-password" required minLength={6}
                   placeholder="At least 6 characters" value={f.password} onChange={set('password')} className={`${field} px-10`} />
            <button
              type="button" onClick={() => setShow((s) => !s)}
              aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}
              className="absolute right-1.5 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </div>

        <label className="flex items-start gap-3 text-sm text-muted-foreground">
          <input type="checkbox" required checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[#3F7A22]" />
          I agree that the Terebra care team may read my medical information and call me about it.
          I have read and accept the{' '}
          <Link href="/privacy" target="_blank" className="font-medium text-[#3F7A22] underline-offset-4 hover:underline">Privacy Policy</Link>.
        </label>

        {notice}

        <Button type="submit" disabled={loading} className={button}>
          {loading && <Loader2 className="size-4 animate-spin" />}
          {loading ? 'Sending code...' : 'Continue'}
        </Button>
      </form>

      <p className="mt-8 border-t pt-6 text-sm text-muted-foreground">
        Already have an account?{' '}
        <Link href="/login" className="font-medium text-[#3F7A22] underline-offset-4 hover:underline">Sign in</Link>
      </p>
    </div>
  )
}
