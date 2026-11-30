/* VALMEX CRM Firebase Cloud Messaging worker (separate /Crm/ scope from site OneSignal). */
importScripts('https://www.gstatic.com/firebasejs/10.13.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.13.2/firebase-messaging-compat.js');

/* Replace with the Firebase Web App config from Firebase Console.
   No private/service-account credentials belong in this worker. */
firebase.initializeApp({
  apiKey: 'FIREBASE_WEB_API_KEY',
  authDomain: 'FIREBASE_AUTH_DOMAIN',
  projectId: 'FIREBASE_PROJECT_ID',
  messagingSenderId: 'FIREBASE_MESSAGING_SENDER_ID',
  appId: 'FIREBASE_WEB_APP_ID'
});
const messaging = firebase.messaging();
messaging.onBackgroundMessage((payload) => {
  const title = payload?.notification?.title || payload?.data?.title || 'VALMEX CRM';
  const options = {
    body: payload?.notification?.body || payload?.data?.body || 'Notificare CRM',
    icon: '/android-chrome-192x192.png',
    badge: '/android-chrome-192x192.png',
    tag: payload?.data?.tag || 'valmex-crm',
    data: { url: payload?.data?.url || '/Crm/dashboard.html' }
  };
  self.registration.showNotification(title, options);
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = event.notification.data?.url || '/Crm/dashboard.html';
  event.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
    for (const win of windows) {
      if ('focus' in win) { win.focus(); if ('navigate' in win) return win.navigate(target); return; }
    }
    return clients.openWindow(target);
  }));
});
