# FCM Dispatcher deployment and secret configuration

Function: `valmex-fcm-dispatch` (administrator-only request; recipient permissions checked server-side).

Required Supabase Edge Function secrets:
- `FIREBASE_SERVICE_ACCOUNT_JSON`: full service account JSON from Firebase project (secret; never client/repo)
- Existing platform secrets: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`

Deploy this function from Supabase Dashboard / CLI after secrets are set. Keep JWT verification enabled.

Request payload (admin session required):
```json
{
  "category": "chat",
  "title": "VALMEX CRM",
  "body": "New message",
  "url": "/Crm/chat.html"
}
```

Supported categories: chat, lead, offer, form, task, project, system.

Recipients: active administrator profiles are always included; active device tokens for employees are included only when their `crm_push_permissions` row is enabled for the requested category. This function currently supports manual/admin-originated dispatch only; event integration into CRM workflows is a subsequent step.

Do not call this function from an anonymous public website. Do not store Firebase private credentials in client code.
