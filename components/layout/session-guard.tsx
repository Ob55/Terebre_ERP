'use client'

import { useEffect, useRef } from 'react'

/**
 * Signs the user out when:
 *  - every tab of the app was closed (a new tab with no other open tab must sign in again), or
 *  - nobody used the app for IDLE_MINUTES in any tab.
 *
 * sessionStorage lives as long as the tab, so a tab that was opened by signing in carries TAB_KEY.
 * A new tab asks the open tabs over a BroadcastChannel; if none answers, the session is from a closed tab.
 */
export const IDLE_MINUTES = 30
const IDLE_MS = IDLE_MINUTES * 60 * 1000
const TAB_KEY = 'terebra.tab'
const ACTIVITY_KEY = 'terebra.activity'
const CHANNEL = 'terebra.session'

/** Call right after a successful sign-in or password set. */
export function markSignedIn() {
  try {
    sessionStorage.setItem(TAB_KEY, '1')
    localStorage.setItem(ACTIVITY_KEY, String(Date.now()))
  } catch {}
}

export function SessionGuard() {
  // A cover that hides the page while a new tab checks for another open tab (toggled without re-rendering).
  const cover = useRef<HTMLDivElement>(null)
  const setChecking = (on: boolean) => { if (cover.current) cover.current.hidden = !on }

  useEffect(() => {
    let done = false
    let lastWrite = 0
    const channel = 'BroadcastChannel' in window ? new BroadcastChannel(CHANNEL) : null

    const leave = (reason: 'idle' | 'closed') => {
      if (done) return
      done = true
      try { sessionStorage.removeItem(TAB_KEY) } catch {}
      window.location.replace(`/login?reason=${reason}`)
    }
    const signOut = async (reason: 'idle' | 'closed') => {
      if (done) return
      channel?.postMessage({ type: 'signed-out', reason })
      await fetch('/auth/signout', { method: 'POST', redirect: 'manual' }).catch(() => {})
      leave(reason)
    }
    const lastActivity = () => Number(localStorage.getItem(ACTIVITY_KEY) ?? 0)
    const touch = () => {
      const now = Date.now()
      if (now - lastWrite < 15_000) return
      lastWrite = now
      localStorage.setItem(ACTIVITY_KEY, String(now))
    }
    const checkIdle = () => {
      const last = lastActivity()
      if (last && Date.now() - last > IDLE_MS) signOut('idle')
    }

    if (channel) {
      channel.onmessage = (e) => {
        if (e.data?.type === 'ping' && sessionStorage.getItem(TAB_KEY)) channel.postMessage({ type: 'pong' })
        if (e.data?.type === 'signed-out') leave(e.data.reason === 'idle' ? 'idle' : 'closed')
      }
    }

    checkIdle()

    // A tab without the marker: is another tab of this session still open?
    let pingTimer: ReturnType<typeof setTimeout> | undefined
    if (!done && !sessionStorage.getItem(TAB_KEY)) {
      setChecking(true)
      if (!channel) {
        markSignedIn()
        setChecking(false)
      } else {
        const onPong = (e: MessageEvent) => {
          if (e.data?.type !== 'pong') return
          channel.removeEventListener('message', onPong)
          clearTimeout(pingTimer)
          markSignedIn()
          setChecking(false)
        }
        channel.addEventListener('message', onPong)
        channel.postMessage({ type: 'ping' })
        pingTimer = setTimeout(() => {
          channel.removeEventListener('message', onPong)
          signOut('closed')
        }, 600)
      }
    } else {
      touch()
    }

    const events = ['pointerdown', 'keydown', 'scroll', 'touchstart', 'mousemove'] as const
    events.forEach((ev) => window.addEventListener(ev, touch, { passive: true }))
    const onVisible = () => { if (document.visibilityState === 'visible') checkIdle() }
    document.addEventListener('visibilitychange', onVisible)
    const timer = setInterval(checkIdle, 30_000)

    return () => {
      clearTimeout(pingTimer)
      clearInterval(timer)
      events.forEach((ev) => window.removeEventListener(ev, touch))
      document.removeEventListener('visibilitychange', onVisible)
      channel?.close()
    }
  }, [])

  return (
    <div ref={cover} hidden className="fixed inset-0 z-[100] place-items-center bg-background [&:not([hidden])]:grid" role="status" aria-live="polite">
      <span className="size-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      <span className="sr-only">Checking your session…</span>
    </div>
  )
}
