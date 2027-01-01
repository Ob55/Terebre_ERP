'use client'

import { useState } from 'react'
import { Loader2, MapPin, Phone, Mail } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { updateCustomerProfile } from './actions'

type Customer = {
  id: string
  customer_no: string
  full_name: string
  email: string | null
  phone: string | null
  location: string | null
  type: string | null
}

export function AccountProfileForm({ customer }: { customer: Customer | null }) {
  const [phone, setPhone] = useState(customer?.phone ?? '')
  const [email, setEmail] = useState(customer?.email ?? '')
  const [location, setLocation] = useState(customer?.location ?? '')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setMessage(null)
    const result = await updateCustomerProfile({ phone, email, location })
    setMessage(result.ok ? { kind: 'ok', text: 'Profile updated.' } : { kind: 'error', text: result.error ?? 'Could not save.' })
    setLoading(false)
  }

  return (
    <form onSubmit={save} className="space-y-6 rounded-2xl border bg-card p-5 md:p-7">
      <h2 className="text-xl font-semibold tracking-tight">Your details</h2>
      <p className="!mt-1 text-base text-muted-foreground">Update your contact information and delivery address.</p>

      <div className="grid gap-5 md:grid-cols-2">
      <div className="space-y-2">
        <Label htmlFor="phone">Phone number</Label>
        <div className="relative">
          <Phone className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input id="phone" type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)}
                 placeholder="07XX XXX XXX" className="h-12 rounded-xl pl-10 text-base" />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)}
                 placeholder="you@example.com" className="h-12 rounded-xl pl-10 text-base" />
        </div>
      </div>

      <div className="space-y-2 md:col-span-2">
        <Label htmlFor="location">Delivery address / Location</Label>
        <div className="relative">
          <MapPin className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input id="location" type="text" value={location} onChange={(e) => setLocation(e.target.value)}
                 placeholder="Your town or delivery address" className="h-12 rounded-xl pl-10 text-base" />
        </div>
      </div>

      </div>

      {message && (
        <p className={`rounded-lg px-3 py-2 text-sm ${message.kind === 'ok' ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>
          {message.text}
        </p>
      )}

      <Button type="submit" disabled={loading} className="h-12 rounded-xl bg-sidebar px-6 text-base font-medium text-white hover:bg-sidebar/90">
        {loading && <Loader2 className="size-4 animate-spin" />}
        {loading ? 'Saving...' : 'Save changes'}
      </Button>
    </form>
  )
}
