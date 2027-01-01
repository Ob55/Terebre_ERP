import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getProfile } from '@/lib/auth'
import logo from '@/public/brand/logo.png'
import { GoalQuiz } from './goal-quiz'

export const metadata: Metadata = { title: 'Pick your goal', description: 'Tell Terebra what you want to achieve. The care team contacts you within 1 working day.' }

// Step 1 of the customer journey, open to everyone. The public website links here.
export default async function PublicStartPage() {
  const me = await getProfile()
  if (me) redirect(me.role === 'customer' ? '/portal/start' : '/dashboard')
  return (
    <div className="min-h-dvh bg-background">
      <header className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-5 py-6">
        <Image src={logo} alt="Terebra Botanicals" priority className="h-9 w-auto" />
        <Link href="/login" className="inline-flex min-h-11 items-center text-base font-medium text-[#3F7A22] underline-offset-4 hover:underline">Sign in</Link>
      </header>
      <main className="mx-auto max-w-4xl px-5 pb-16 pt-4 md:pt-10"><GoalQuiz /></main>
    </div>
  )
}
