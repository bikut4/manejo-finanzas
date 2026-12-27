// Caché sin conexión. Sube el número de versión cuando cambies archivos.
importScripts('alertas.js');
const VERSION = 'mf-v19';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-180.png', './bancos.js', './alertas.js', './config.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname === 'api.github.com') return; // los datos siempre van a la red
  if (/(^|\.)(google(apis)?\.com|firebaseapp\.com)$/.test(url.hostname)) return; // Gmail y el inicio de sesión de Google nunca se guardan

  // config.js (datos de Firebase): primero la red, para que un cambio se tome de inmediato.
  if (url.origin === location.origin && url.pathname.endsWith('/config.js')) {
    e.respondWith(fetch(req).then(res => {
      const copy = res.clone();
      if (res.ok) caches.open(VERSION).then(c => c.put('./config.js', copy));
      return res;
    }).catch(() => caches.match('./config.js')));
    return;
  }

  // Páginas: primero la red (para recibir actualizaciones), si no hay conexión usa la copia guardada.
  if (req.mode === 'navigate' || (url.origin === location.origin && url.pathname.endsWith('.html'))) {
    e.respondWith(fetch(req).then(res => {
      const copy = res.clone();
      caches.open(VERSION).then(c => c.put('./index.html', copy));
      return res;
    }).catch(() => caches.match('./index.html')));
    return;
  }

  // Resto (íconos, librería de Excel): copia guardada primero y se actualiza en segundo plano.
  e.respondWith(caches.match(req).then(hit => {
    const net = fetch(req).then(res => {
      if (res.ok || res.type === 'opaque') caches.open(VERSION).then(c => c.put(req, res.clone()));
      return res;
    }).catch(() => hit);
    return hit || net;
  }));
});

/* ---- Avisos con la app cerrada ----
   Chrome en Android despierta esto de vez en cuando si la app está instalada (él decide la hora).
   Usa la última foto que guardó la app en este dispositivo; no consulta la red. */
const hoyLocal = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` };
self.addEventListener('periodicsync', e => {
  if (e.tag === 'mf-avisos') e.waitUntil(self.MF_AVISOS.notificar(self.registration, hoyLocal()));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL('./#' + (e.notification.data?.ir || 'inicio'), self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async cs => {
    const c = cs.find(x => x.url.startsWith(self.registration.scope));
    if (!c) return self.clients.openWindow(url);
    c.postMessage({ mfIr: e.notification.data?.ir || 'inicio' });
    return c.focus();
  }));
});
