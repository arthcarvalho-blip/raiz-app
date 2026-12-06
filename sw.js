// Service worker do Raiz: recebe as notificações do robô administrador e abre o app no toque.
self.addEventListener('push', (e) => {
  const d = e.data ? e.data.json() : {}
  e.waitUntil(self.registration.showNotification(d.titulo || 'Raiz', {
    body: d.corpo || '',
    icon: 'icone.svg',
    badge: 'icone.svg',
    data: { url: d.url || './' },
  }))
})
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  e.waitUntil(clients.matchAll({ type: 'window' }).then((abertas) => {
    const app = abertas.find((c) => 'focus' in c)
    return app ? app.focus() : clients.openWindow(e.notification.data.url)
  }))
})
