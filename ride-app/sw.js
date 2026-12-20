/* QCAR service worker: تثبيت التطبيق على الجوال + إشعارات الجهاز + تشغيل الواجهة بدون نت */
const CACHE = 'bobcar-v40';
const SHELL = ['rider.html', 'captain.html', 'admin.html', 'app.css', 'js/config.js', 'js/core.js', 'js/cars.js', 'js/map.js', 'js/engine.js', 'js/auth.js', 'js/rider.js', 'js/captain.js', 'js/admin.js', 'js/admin-ops.js', 'js/notify.js', 'js/wheel.js', 'js/extras.js', 'js/intro.js', 'js/cloud.js', 'js/sim.js', 'js/main.js', 'icons/car-top.png', 'vendor/firebase/firebase-app-compat.js', 'vendor/firebase/firebase-auth-compat.js', 'vendor/firebase/firebase-firestore-compat.js', 'vendor/leaflet/leaflet.js', 'vendor/leaflet/leaflet.css', 'vendor/maplibre/maplibre-gl.js', 'vendor/maplibre/maplibre-gl.css'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => { })); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// الشبكة أولاً، والنسخة المحفوظة عند انقطاع النت (لملفات التطبيق فقط)
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.searchParams.has('ping')) return;
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(k => k.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => { const w = list[0]; if (w) return w.focus(); return self.clients.openWindow('./'); }));
});
