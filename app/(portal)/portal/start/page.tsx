import { loadStart } from './load'
import { StartForm } from './start-form'

export const metadata = { title: 'Start your plan' }

export default async function StartPage() {
  const { first, phone, minor, signs, saved } = await loadStart()
  return <StartForm first={first} phone={phone} minor={minor} signs={signs} saved={saved} />
}
