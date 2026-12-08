// Background Sync: minta halaman yang terbuka mengirim antrean.
self.addEventListener('sync', (e) => {
  if (e.tag !== 'silanko-sinkron') return
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then((daftar) => daftar.forEach((c) => c.postMessage('sinkron'))),
  )
})
