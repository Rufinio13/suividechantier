// Service worker minimal : il rend l'application installable (Android/Chrome).
// Il ne met RIEN en cache : chaque ouverture charge la dernière version publiée.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {
  // Pas de respondWith : le navigateur traite la requête normalement (réseau).
});
