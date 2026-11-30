# VALMEX CRM — FCM setup checklist

FCM is intentionally isolated from the root OneSignal worker. The Firebase messaging worker is located at `/Crm/fcm-sw.js` and should be registered with scope `/Crm/`.

## Firebase Console values needed
- Firebase Web App configuration (apiKey, authDomain, projectId, messagingSenderId, appId)
- Web Push VAPID public key

## Backend secret needed
- Firebase service account JSON, stored only as a Supabase Edge Function secret (never in the repository or browser).

## Remaining implementation
- Insert Firebase config and VAPID public key into the CRM client registration module.
- Register worker, request permission, get token, and save it to `crm_fcm_devices` under authenticated user's ID.
- Implement a server-side dispatcher using Firebase Admin credentials.
- Validate event type and recipient permissions against `crm_push_permissions`.
- Revoke/expire invalid tokens and test real background delivery.

## Separation
The root `OneSignalSDKWorker.js` is left unchanged. OneSignal remains for public-site visitor notifications.
