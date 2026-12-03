/* VALMEX CRM notification clicks: prioritize the requested CRM destination, not a generic dashboard window. */
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const notificationData = event.notification.data || {};
  let target = notificationData.url || '/Crm/dashboard.html';
  if (notificationData.reminder_id) {
    try {
      const destination = new URL(target, self.location.origin);
      destination.searchParams.set('crm_reminder', notificationData.reminder_id);
      target = destination.href;
    } catch (_) {}
  }
  event.waitUntil((async () => {
    const windows = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    const chatWindow = windows.find(win => (win.url || '').includes('/Crm/chat.html'));
    if (chatWindow && 'navigate' in chatWindow) {
      await chatWindow.navigate(target);
      return chatWindow.focus();
    }
    return clients.openWindow(target);
  })());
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
    icon: 'https://valmex.md/images/logo/file_00000000fc0071f49163a60f6883bf9b.png?v=20261203',
    badge: '/Crm/notification-icon.svg?v=20261203',
    tag: payload?.data?.tag || 'valmex-crm',
    renotify: false,
    data: { url: payload?.data?.url || '/Crm/dashboard.html', reminder_id: payload?.data?.reminder_id || '' }
  };
  return self.registration.showNotification(title, options);
});
