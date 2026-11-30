/* VALMEX CRM notification clicks must be handled before Firebase Messaging is imported. */
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = event.notification.data?.url || '/Crm/dashboard.html';
  event.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
    for (const win of windows) {
      if ('focus' in win) {
        win.focus();
        if ('navigate' in win) return win.navigate(target);
        return;
      }
    }
    return clients.openWindow(target);
  }));
});

/* CRM Firebase worker is isolated from the public-site OneSignal worker. */
importScripts('/Crm/fcm-config.js?v=20261130-fcm2');
importScripts('https://www.gstatic.com/firebasejs/10.13.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.13.2/firebase-messaging-compat.js');

const config = self.VALMEX_FCM_CONFIG;
if (!config?.webConfig?.apiKey || !config?.webConfig?.projectId || !config?.webConfig?.messagingSenderId || !config?.webConfig?.appId) {
  throw new Error('VALMEX CRM FCM nu este configurat. Completează mai întâi /Crm/fcm-config.js.');
}
firebase.initializeApp(config.webConfig);
const messaging = firebase.messaging();
messaging.onBackgroundMessage((payload) => {
  const title = payload?.data?.title || payload?.notification?.title || 'VALMEX CRM';
  const options = {
    body: payload?.data?.body || payload?.notification?.body || 'Notificare CRM',
    icon: '/android-chrome-192x192.png',
    badge: '/android-chrome-192x192.png',
    tag: payload?.data?.tag || 'valmex-crm',
    renotify: false,
    data: { url: payload?.data?.url || '/Crm/dashboard.html' }
  };
  return self.registration.showNotification(title, options);
});
