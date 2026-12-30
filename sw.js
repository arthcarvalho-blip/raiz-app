// Service worker do Raiz: notificações no celular, toque que abre na tela certa e abertura rápida (inclusive sem internet).
const CACHE = 'raiz-v1'
const MAX_ARQUIVOS = 60

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('raiz-') && k !== CACHE) await caches.delete(k)
  await self.clients.claim()
})()))

self.addEventListener('fetch', (e) => {
  const { request: r } = e
  const u = new URL(r.url)
  if (r.method !== 'GET' || u.origin !== location.origin || r.headers.has('range')) return
  // a página: sempre a mais nova; sem internet, a última que abriu
  if (r.mode === 'navigate') {
    e.respondWith((async () => {
      const c = await caches.open(CACHE)
      try {
        const nova = await fetch(r.url, { cache: 'no-cache' })
        if (nova.ok) e.waitUntil(c.put('index', nova.clone()))
        return nova
      } catch (er) {
        const guardada = await c.match('index')
        if (guardada) return guardada
        throw er
      }
    })())
    return
  }
  // logo e ícones: mostra o guardado e atualiza por trás
  if (/\/(logo|icone-192|icone-512)\.png$/.test(u.pathname)) {
    e.respondWith((async () => {
      const c = await caches.open(CACHE)
      const tem = await c.match(r)
      const rede = fetch(r).then((n) => { if (n.ok) c.put(r, n.clone()); return n })
      if (!tem) return rede
      e.waitUntil(rede.catch(() => {}))
      return tem
    })())
    return
  }
  // arquivos do app têm nome único por versão: guardou, não baixa de novo
  if (/\/assets\/[^/]+\.(js|css|woff2)$/.test(u.pathname)) {
    e.respondWith((async () => {
      const c = await caches.open(CACHE)
      const tem = await c.match(r)
      if (tem) return tem
      const novo = await fetch(r)
      if (novo.ok) e.waitUntil(c.put(r, novo.clone()).then(async () => {
        const ks = await c.keys()
        for (const k of ks.slice(0, Math.max(0, ks.length - MAX_ARQUIVOS))) if (k.url.includes('/assets/')) await c.delete(k)
      }))
      return novo
    })())
  }
})

self.addEventListener('push', (e) => {
  let d = {}
  try { d = e.data ? e.data.json() : {} } catch { d = { corpo: e.data.text() } }
  const titulo = d.titulo || 'Raiz'
  e.waitUntil(Promise.all([
    self.registration.showNotification(titulo, {
      body: d.corpo || '',
      icon: 'icone-192.png',
      badge: 'selo-96.png',
      lang: 'pt-BR',
      tag: titulo, // o mesmo assunto substitui o anterior em vez de empilhar
      renotify: true,
      data: { aba: d.aba || '', url: d.url || './' },
    }),
    self.navigator.setAppBadge?.().catch(() => {}),
  ]))
})

self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const { url, aba } = e.notification.data || {}
  e.waitUntil((async () => {
    const abertas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const app = abertas.find((c) => 'focus' in c)
    if (!app) return self.clients.openWindow(url || './')
    app.postMessage({ tipo: 'abrir', aba: aba || (url || '').split('#')[1] || '' })
    return app.focus()
  })())
})
