# VALMEX CRM — FCM implementation and activation

## Architecture
- OneSignal remains for public-site visitors only.
- Firebase Cloud Messaging (FCM) is used for CRM administrators and employees.
- CRM pages load `fcm-register.js` through `components/persistent-nav.js`; CRM no longer loads `onesignal-auth.js`.
- The Firebase worker is isolated at `/Crm/fcm-sw.js` with scope `/Crm/`.

## Shared server sender
- Shared implementation: `supabase/functions/_shared/valmex-fcm.ts`.
- Chat CRM: `valmex-chat-api` sends category `lead` when a new conversation creates a Lead Tracker record, and category `chat` for each new visitor message.
- Website forms: `valmex-lead-intake` sends category `form` for `website_form` and `contact_form` sources.
- Calculators and other lead-intake sources: `valmex-lead-intake` sends category `lead`.
- Offers, tasks, and projects: database triggers call the internal `valmex-fcm-events` Edge Function through `pg_net`. The endpoint requires the existing `VALMEX_CRON_SECRET` header; the trigger reads the matching value from Supabase Vault.
- Recipients are active administrators plus employees whose `crm_push_permissions` row is enabled for that event type.
- Only active tokens from `crm_fcm_devices` are used. Invalid 404/410 tokens are disabled.
- Offer pushes are generated for current quotations on insert. Task pushes are generated for assigned tasks on creation, reassignment, status, or due-date change. Project pushes are generated for managed projects on creation, manager assignment, status, or estimated-date change.
- Messages use a data-only FCM payload; the `/Crm/` Service Worker renders one notification and opens the relevant CRM destination on click.
- Employee permissions are checked per event category. Administrators are included automatically when active.

## Database
- `crm_push_permissions`: per-employee permissions for chat, lead, offer, form, task, project, and system.
- `crm_fcm_devices`: registered device tokens linked to the authenticated CRM user.
- Both tables have RLS enabled. Administrators manage employee event permissions; each user can manage only their own device registrations.
- The live Supabase project has both tables and their RLS policies. Migrations are recorded as `crm_push_permissions`, `crm_fcm_devices`, `tighten_crm_fcm_security`, and `crm_fcm_event_triggers`.
- The trigger-only `crm_notify_new_visitor_chat_message()` function no longer has direct RPC execution for `anon` or `authenticated` roles.

## Required Firebase client configuration
Edit the existing `Crm/fcm-config.js` with the public Firebase Web App configuration and public Web Push VAPID key. The CRM loads it before registration automatically. Set:
```js
self.VALMEX_FCM_CONFIG = {
  webConfig: {
    apiKey: "...",
    authDomain: "...",
    projectId: "...",
    messagingSenderId: "...",
    appId: "..."
  },
  vapidKey: "..."
};
```
The Service Worker reads the same file, so do not duplicate the values in `fcm-sw.js`. These client values are public; do not put a service-account private key in this file. The activation control is loaded from the CRM navigation and dashboard.

## Required Supabase Edge Function secret
Add `FIREBASE_SERVICE_ACCOUNT_JSON` in Supabase Dashboard → Edge Functions → Secrets. Use the service account JSON from the same Firebase project. Keep the private key out of GitHub and all browser files.

## Deployment and validation still required
1. Add the Firebase client configuration and VAPID key.
2. Add the Firebase service-account secret in Supabase.
3. `valmex-fcm-events` is deployed for offers, tasks, and projects. Deploy the updated `valmex-chat-api` and `valmex-lead-intake` Edge Functions with `_shared/valmex-fcm.ts` before enabling chat and form/lead FCM.
4. Activate notifications on each administrator/employee device from the CRM.
5. Set the employee event permissions in CRM → Angajați → Permisiuni.
6. Test a new chat message and a new form/calculator lead on Android, including background delivery and notification-click deep links.

The live database triggers and `valmex-fcm-events` endpoint are connected and a safe internal connectivity test returned HTTP 200. The updated `valmex-chat-api` and `valmex-lead-intake` source still require deployment. FCM delivery is not yet active: `Crm/fcm-config.js` still has empty Firebase values, there are currently zero active device tokens and zero enabled employee push rules, and the Firebase service-account secret has not been verified. Complete configuration, deploy the remaining functions, register devices, set permissions, and then run live Android tests.
