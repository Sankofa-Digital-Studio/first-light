self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(key).then(cache => cache.addAll(files.map(file => new Request(file, { cache: 'reload' })))),
  )
})

self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith('first-light-') && name !== key) await caches.delete(name)
      }
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting()
  }
})

self.addEventListener('fetch', event => {
  const req = event.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== self.location.origin) return

  const resolved = req.mode === 'navigate' && url.pathname === '/' ? '/index.html' : url.pathname
  if (!files.includes(resolved)) return

  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(key)
        try {
          const fresh = await fetch(req)
          if (fresh.ok) await cache.put(resolved, fresh.clone())
          return fresh
        } catch {
          return (await cache.match(resolved)) || (await cache.match('/index.html'))
        }
      })(),
    )
    return
  }

  event.respondWith(
    caches.open(key).then(async cache => (await cache.match(resolved)) || fetch(req)),
  )
})
