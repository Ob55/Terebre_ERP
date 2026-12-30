const CACHE = 'terebra-v4'
const STATIC_CACHE = 'terebra-static-v3'
// On a developer's computer script names stay the same when the code changes, so saved copies would be out of date.
const LOCAL = ['localhost', '127.0.0.1'].includes(self.location.hostname)
// These show health details: never keep a copy on the device.
const PRIVATE = ['/portal', '/patient-conditions', '/dashboard', '/api']

self.addEventListener('install', (e) => {
  e.waitUntil(LOCAL ? self.skipWaiting() : caches.open(CACHE).then((c) => c.add('/manifest.json')).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (e) => {
  const keep = new Set(LOCAL ? [] : [CACHE, STATIC_CACHE])
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('terebra-') && !keep.has(k)).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (e) => {
  if (LOCAL || e.request.method !== 'GET') return
  const url = new URL(e.request.url)
  if (url.origin !== self.location.origin) return
  if (PRIVATE.some((p) => url.pathname === p || url.pathname.startsWith(p + '/'))) return

  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/brand/') || url.pathname === '/manifest.json') {
    e.respondWith(
      caches.open(STATIC_CACHE).then((c) =>
        c.match(e.request).then((cached) => cached || fetch(e.request).then((res) => {
          if (res.ok) c.put(e.request, res.clone())
          return res
        }))
      )
    )
    return
  }

  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok) {
          const clone = res.clone()
          caches.open(CACHE).then((c) => c.put(e.request, clone))
        }
        return res
      })
      .catch(() => caches.match(e.request))
  )
})

self.addEventListener('push', (e) => {
  const data = e.data ? e.data.json() : {}
  e.waitUntil(
    self.registration.showNotification(data.title || 'Terebra', {
      body: data.body || '',
      icon: '/brand/logo.png',
      badge: '/brand/logo.png',
      data: { url: data.url || '/dashboard' },
    })
  )
})

self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  e.waitUntil(clients.openWindow(e.notification.data.url || '/dashboard'))
})
