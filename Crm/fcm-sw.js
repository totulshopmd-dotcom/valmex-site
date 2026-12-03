/* VALMEX CRM notifications — one consistent branded renderer for all data-only FCM messages. */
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
    const existing = windows.find(win => (win.url || '').includes('/Crm/'));
    if (existing && 'navigate' in existing) {
      await existing.navigate(target);
      return existing.focus();
    }
    return clients.openWindow(target);
  })());
});

/* CRM Firebase worker uses the dedicated /Crm/ scope. */
importScripts('/Crm/fcm-config.js?v=20261203-roofbadge1');
importScripts('https://www.gstatic.com/firebasejs/10.13.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.13.2/firebase-messaging-compat.js');

const config = self.VALMEX_FCM_CONFIG;
if (!config?.webConfig?.apiKey || !config?.webConfig?.projectId || !config?.webConfig?.messagingSenderId || !config?.webConfig?.appId) {
  throw new Error('VALMEX CRM FCM nu este configurat. Completează mai întâi /Crm/fcm-config.js.');
}
firebase.initializeApp(config.webConfig);
const messaging = firebase.messaging();

const VALMEX_NOTIFICATION_ICON = 'https://valmex.md/favicon-96x96.png?v=20261203-pwa-icon';
const VALMEX_NOTIFICATION_BADGE = 'https://valmex.md/native-push/notification-badge.svg?v=20261203-roofbadge1';

messaging.onBackgroundMessage((payload) => {
  const data = payload?.data || {};
  const title = data.title || payload?.notification?.title || 'VALMEX CRM';
  const options = {
    body: data.body || payload?.notification?.body || 'Notificare CRM',
    icon: VALMEX_NOTIFICATION_ICON,
    badge: VALMEX_NOTIFICATION_BADGE,
    tag: data.tag || data.category || 'valmex-crm',
    renotify: false,
    data: {
      url: data.url || '/Crm/dashboard.html',
      reminder_id: data.reminder_id || ''
    }
  };
  return self.registration.showNotification(title, options);
});
