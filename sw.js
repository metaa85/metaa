const CACHE_NAME = 'metaa-caisse-v5';
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './logo-metaa.png',
  './icon-192.png',
  './icon-512.png',
  './manifest.json'
];

// Installation : mise en cache des ressources essentielles et activation immédiate
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE).catch((err) => {
        console.warn('Certains fichiers optionnels non mis en cache :', err);
      });
    })
  );
});

// Activation : suppression automatique de tous les anciens caches (v1, v2, v3, v4...)
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((oldName) => caches.delete(oldName))
      );
    }).then(() => self.clients.claim())
  );
});

// Interception des requêtes : Réseau d'abord (pour avoir toujours la dernière version GitHub), Cache en secours hors-ligne
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  // Ne pas mettre en cache les requêtes temps réel Firebase / Google APIs
  const url = event.request.url;
  if (url.includes('googleapis.com') || url.includes('firebase')) {
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseClone);
          });
        }
        return networkResponse;
      })
      .catch(() => {
        return caches.match(event.request).then((cachedResponse) => {
          return cachedResponse || caches.match('./index.html');
        });
      })
  );
});
