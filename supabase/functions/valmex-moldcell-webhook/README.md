# valmex-moldcell-webhook

Supabase Edge Function source for the Moldcell Virtual PBX -> VALMEX CRM callback.

## State
Source scaffold only. It has NOT been deployed and is not active as a PBX callback URL.
It requires the reviewed database schema from ACCESS-MODEL-DRAFT.sql to exist first.

## Required server secrets
- MOLDCELL_CRM_TOKEN — the exact CRM token configured in the Moldcell PBX integration.
- SUPABASE_URL — supplied by Supabase runtime.
- SUPABASE_SECRET_KEYS or SUPABASE_SERVICE_ROLE_KEY — server-only Supabase privileged key.

Never put these values in GitHub, CRM JavaScript, HTML, or client-visible settings.

## Supported callback handling
- Accepts POST JSON or application/x-www-form-urlencoded.
- Authenticates using crm_token in the body (or x-crm-token header).
- Stores an idempotent event record.
- Recognizes Moldcell event commands INCOMING, OUTGOING, ACCEPTED, COMPLETED, CANCELLED and TRANSFERRED, plus a HISTORY callback branch pending sample-payload validation.
- Attempts contact association only when exactly one existing client matches a normalized phone variant; copies clients.assigned_to to phone_calls.assigned_to.
- Stores unrecognized callback commands for diagnostics without changing call state.

## Not enabled yet
- The Moldcell history callback's exact payload mapping needs tenant-side validation.
- PBX user/extension -> VALMEX profile mapping is not configured; employee_id is intentionally not guessed.
- Recording links are not persisted or exposed; private audio import needs Moldcell access/expiry confirmation.
- Contact lookup callback response is not enabled until its exact request/response contract is validated.
- No click-to-call or WebRTC session endpoint is implemented here.

## Activation sequence
1. Apply and verify the reviewed phone database migration in a controlled environment.
2. Configure the secrets in Supabase Edge Function secrets.
3. Deploy and test with synthetic callbacks only.
4. Configure the callback URL in Moldcell after confirming the payload contract and callback token.
5. Run real call tests only after Moldcell confirms WebRTC/API and the five-channel limit.
