'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { GoalPicker } from '@/components/goal-picker'
import { primaryBtn } from '@/components/portal'
import { keepGoals } from '@/lib/goals'

export function GoalQuiz() {
  const router = useRouter()
  const [goals, setGoals] = useState<string[]>([])
  const [other, setOther] = useState('')
  const [error, setError] = useState(false)
  return (
    <form className="space-y-8" onSubmit={(e) => {
      e.preventDefault()
      if (!goals.length && !other.trim()) return setError(true)
      keepGoals({ goals, otherGoal: other.trim() })
      router.push('/register')
    }}>
      <div>
        <p className="mb-2 text-base font-medium text-[#3F7A22]">Karibu Terebra.</p>
        <h1 className="text-3xl font-semibold leading-tight tracking-tight text-balance md:text-[40px]">What do you want to achieve?</h1>
        <p className="mt-2 max-w-[60ch] text-base text-muted-foreground">Pick all that fit. Then create your account, and we contact you within 1 working day.</p>
      </div>
      <GoalPicker goals={goals} other={other} onGoals={(g) => { setError(false); setGoals(g) }} onOther={(o) => { setError(false); setOther(o) }} />
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-base text-red-800">Choose at least one goal.</p>}
      <button type="submit" className={`${primaryBtn} w-full sm:w-auto sm:px-10`}>Continue</button>
      <p className="border-t pt-5 text-base text-muted-foreground">
        Your choice stays on this device until you create an account. <Link href="/privacy" className="font-medium text-[#3F7A22] underline-offset-4 hover:underline">Privacy Policy</Link>.
        {' '}If you feel very unwell, go to the nearest clinic now.
      </p>
    </form>
  )
}
