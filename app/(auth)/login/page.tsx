'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export default function LoginPage() {
  const router = useRouter()
  const [mode, setMode] = useState<'login' | 'reset'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState<{ kind: 'error' | 'ok'; text: string } | null>(null)
  const [loading, setLoading] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setMessage(null)
    setLoading(true)
    const supabase = createClient()
    if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) {
        setMessage({ kind: 'error', text: error.message })
        setLoading(false)
        return
      }
      router.replace('/')
      router.refresh()
    } else {
      const { error } = await supabase.auth.resetPasswordForEmail(email)
      setLoading(false)
      setMessage(error
        ? { kind: 'error', text: error.message }
        : { kind: 'ok', text: 'If that email has an account, a reset link is on its way.' })
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">{mode === 'login' ? 'Sign in' : 'Reset your password'}</h1>
      <p className="mt-1 mb-6 text-sm text-muted-foreground">
        {mode === 'login' ? 'Use the email your Terebra admin invited.' : 'We will email you a link to set a new password.'}
      </p>
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" autoComplete="email" required value={email}
                 onChange={(e) => setEmail(e.target.value)} className="h-10" />
        </div>
        {mode === 'login' && (
          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <Input id="password" type="password" autoComplete="current-password" required value={password}
                   onChange={(e) => setPassword(e.target.value)} className="h-10" />
          </div>
        )}
        {message && (
          <p role="status" className={message.kind === 'error' ? 'text-sm text-destructive' : 'text-sm text-green-700'}>
            {message.text}
          </p>
        )}
        <Button type="submit" disabled={loading} className="h-10 w-full">
          {loading ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Send reset link'}
        </Button>
      </form>
      <button type="button" onClick={() => { setMode(mode === 'login' ? 'reset' : 'login'); setMessage(null) }}
              className="mt-4 text-sm text-muted-foreground underline-offset-4 hover:underline">
        {mode === 'login' ? 'Forgot your password?' : 'Back to sign in'}
      </button>
    </div>
  )
}
