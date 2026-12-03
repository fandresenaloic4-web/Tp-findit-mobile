self.addEventListener('notificationclick', (event) => {
  const path = event.notification.data?.url;
  if (!path || !path.startsWith('/')) return;

  event.notification.close();
  event.stopImmediatePropagation();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      const url = new URL(path, self.location.origin).href;
      const client = clients.find((candidate) => candidate.url.startsWith(self.location.origin));
      if (client) {
        return client.navigate(url).then((windowClient) => windowClient?.focus());
      }
      return self.clients.openWindow(url);
    }),
  );
});

importScripts(
  'https://www.gstatic.com/firebasejs/13.4.0/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/13.4.0/firebase-messaging-compat.js',
);

firebase.initializeApp({"apiKey":"AIzaSyCI1qfAvAqms3elLBs7V7NolvnnGiD0kqc","authDomain":"findit-54810.firebaseapp.com","projectId":"findit-54810","storageBucket":"findit-54810.firebasestorage.app","messagingSenderId":"2214870195","appId":"1:2214870195:web:75c1ce1ffc4a739c0284c6"});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  if (payload.notification || !payload.data?.title) return;

  self.registration.showNotification(payload.data.title, {
    body: payload.data.body ?? '',
    icon: '/favicon.ico',
    data: { url: payload.data.url ?? '/publications' },
  });
});
