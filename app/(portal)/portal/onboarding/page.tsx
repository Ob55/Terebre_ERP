import { redirect } from 'next/navigation'
import { loadStart } from '../start/load'
import { StartForm } from '../start/start-form'

export const metadata = { title: 'Welcome' }

// A new customer lands here once. The same questions stay open at /portal/start.
export default async function OnboardingPage() {
  const { first, phone, minor, signs, onboarded, saved } = await loadStart()
  if (onboarded) redirect('/portal/start')
  return <StartForm first={first} phone={phone} minor={minor} signs={signs} saved={saved} welcome />
}
