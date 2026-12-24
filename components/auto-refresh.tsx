'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

// Keeps a list current without a reload: new rows appear within `seconds` while the tab is in view.
export function AutoRefresh({ seconds = 8 }: { seconds?: number }) {
  const router = useRouter()
  useEffect(() => {
    const refresh = () => { if (document.visibilityState === 'visible') router.refresh() }
    const t = setInterval(refresh, seconds * 1000)
    document.addEventListener('visibilitychange', refresh)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', refresh) }
  }, [router, seconds])
  return null
}
