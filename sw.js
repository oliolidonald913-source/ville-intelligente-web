// Collez ici le contenu de votre service worker sw.js
// Sert uniquement à afficher les notifications (page distante HTTPS). Aucun cache : l'interface reste à jour.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', ev => ev.waitUntil(self.clients.claim()));
self.addEventListener('notificationclick', ev => {
  ev.notification.close();
  ev.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => l.length ? l[0].focus() : self.clients.openWindow('./')));
});
