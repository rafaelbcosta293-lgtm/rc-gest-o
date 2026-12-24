// Trabalhador da app (só para as notificações no telemóvel). Não guarda
// páginas nem dados: a app continua a precisar de rede como antes.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))

self.addEventListener('push', (e) => {
  let d = {}
  try {
    d = e.data ? e.data.json() : {}
  } catch {
    d = { corpo: e.data ? e.data.text() : '' }
  }
  e.waitUntil(
    self.registration.showNotification(d.titulo || 'RC Private Fitness Studio', {
      body: d.corpo || '',
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: d.tag,
      data: { url: d.url || '/' },
    })
  )
})

// Tocar na notificação abre a app (ou volta a ela, se já estiver aberta).
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const url = new URL((e.notification.data && e.notification.data.url) || '/', self.location.origin).href
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((janelas) => {
      for (const j of janelas) {
        if (new URL(j.url).origin === self.location.origin) {
          return j.focus().then((f) => (f && 'navigate' in f ? f.navigate(url) : f))
        }
      }
      return self.clients.openWindow(url)
    })
  )
})
