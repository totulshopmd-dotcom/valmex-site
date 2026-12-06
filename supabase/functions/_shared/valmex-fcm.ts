// Shared VALMEX CRM FCM sender. Server-side only; never expose the service account to clients.
const PUSH_CATEGORIES = new Set(["chat", "lead", "offer", "form", "task", "project", "system", "followup", "phone"]);

function base64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

async function firebaseAccessToken(service: any): Promise<string> {
  if (!service?.client_email || !service?.private_key || !service?.project_id) {
    throw new Error("Firebase service-account JSON is incomplete.");
  }
  const now = Math.floor(Date.now() / 1000);
  const encoder = new TextEncoder();
  const header = base64Url(encoder.encode(JSON.stringify({ alg: "RS256", typ: "JWT" })));
  const claim = base64Url(encoder.encode(JSON.stringify({
    iss: service.client_email,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600
  })));
  const unsigned = header + "." + claim;
  const pem = String(service.private_key).replace(/\\n/g, "\n").replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g, "");
  const keyBytes = Uint8Array.from(atob(pem), ch => ch.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", keyBytes, {
    name: "RSASSA-PKCS1-v1_5", hash: "SHA-256"
  }, false, ["sign"]);
  const signature = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, encoder.encode(unsigned)));
  const assertion = unsigned + "." + base64Url(signature);
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=" + encodeURIComponent(assertion)
  });
  if (!response.ok) throw new Error("Firebase OAuth token exchange failed: " + response.status);
  const token = (await response.json()).access_token;
  if (!token) throw new Error("Firebase OAuth response did not include an access token.");
  return token;
}

export async function sendValmexFcm(
  admin: any,
  category: string,
  title: string,
  body: string,
  targetUrl: string,
  data: Record<string, unknown> = {},
  onlyRecipientIds?: string[]
): Promise<{ sent: number; failed: number; recipients: number; devices: number }> {
  if (!PUSH_CATEGORIES.has(category)) throw new Error("Invalid VALMEX FCM category.");
  const firebaseRaw = Deno.env.get("FIREBASE_SERVICE_ACCOUNT_JSON");
  if (!firebaseRaw) {
    console.warn("VALMEX FCM skipped: FIREBASE_SERVICE_ACCOUNT_JSON is not configured.");
    return { sent: 0, failed: 0, recipients: 0, devices: 0 };
  }

  const [permissionResult, adminResult] = await Promise.all([
    admin.from("crm_push_permissions").select("employee_id").eq("event_type", category).eq("enabled", true),
    admin.from("profiles").select("id").eq("active", true).in("role", ["admin", "administrator"])
  ]);
  if (permissionResult.error) throw new Error("FCM permission lookup failed: " + permissionResult.error.message);
  if (adminResult.error) throw new Error("FCM administrator lookup failed: " + adminResult.error.message);

  const candidateIds = new Set<string>();
  (permissionResult.data || []).forEach((row: any) => { if (row.employee_id) candidateIds.add(row.employee_id); });
  (adminResult.data || []).forEach((row: any) => { if (row.id) candidateIds.add(row.id); });
  if (!candidateIds.size) return { sent: 0, failed: 0, recipients: 0, devices: 0 };

  const { data: activeProfiles, error: profileError } = await admin.from("profiles")
    .select("id").eq("active", true).in("id", [...candidateIds]);
  if (profileError) throw new Error("FCM active-recipient lookup failed: " + profileError.message);
  const allowedRecipientIds = (activeProfiles || []).map((row: any) => row.id);
  const scopedIds = onlyRecipientIds ? allowedRecipientIds.filter((id: string) => onlyRecipientIds.includes(id)) : allowedRecipientIds;
  if (!scopedIds.length) return { sent: 0, failed: 0, recipients: 0, devices: 0 };
  const preferenceCategory = category === "form" ? "lead" : category;
  const { data: preferences, error: preferenceError } = await admin.from("crm_notification_preferences")
    .select("user_id,chat,lead,offer,followup,task,project,phone,push_enabled").in("user_id", scopedIds);
  if (preferenceError) throw new Error("FCM notification preference lookup failed: " + preferenceError.message);
  const preferenceMap = new Map((preferences || []).map((p: any) => [p.user_id, p]));
  const recipientIds = scopedIds.filter((id: string) => {
    const pref: any = preferenceMap.get(id);
    return !pref || (pref.push_enabled !== false && (pref[preferenceCategory] !== false));
  });
  if (!recipientIds.length) return { sent: 0, failed: 0, recipients: 0, devices: 0 };

  const { data: devices, error: deviceError } = await admin.from("crm_fcm_devices")
    .select("user_id,fcm_token").eq("active", true).in("user_id", recipientIds);
  if (deviceError) throw new Error("FCM device lookup failed: " + deviceError.message);
  if (!devices?.length) return { sent: 0, failed: 0, recipients: recipientIds.length, devices: 0 };

  const service = JSON.parse(firebaseRaw);
  const accessToken = await firebaseAccessToken(service);
  const messageData: Record<string, string> = {
    title: String(title).slice(0, 120),
    body: String(body).slice(0, 500),
    url: targetUrl,
    category
  };
  for (const [key, value] of Object.entries(data || {})) {
    if (value !== undefined && value !== null) messageData[key] = String(value).slice(0, 500);
  }
  // Data-only payload: the CRM service worker renders exactly one notification.
  messageData.tag = category + ":" + (messageData.event_id || messageData.message_id || messageData.lead_id || messageData.conversation_id || Date.now());

  let sent = 0, failed = 0;
  for (const device of devices) {
    const response = await fetch(
      "https://fcm.googleapis.com/v1/projects/" + encodeURIComponent(service.project_id) + "/messages:send",
      {
        method: "POST",
        headers: { "Authorization": "Bearer " + accessToken, "Content-Type": "application/json" },
        body: JSON.stringify({
          message: {
            token: device.fcm_token,
            data: messageData,
            webpush: {
              headers: { Urgency: "high" },
              fcmOptions: { link: targetUrl }
            }
          }
        })
      }
    );
    if (response.ok) sent++;
    else {
      failed++;
      const detail = await response.text();
      console.warn("VALMEX FCM delivery failed:", response.status, detail.slice(0, 250));
      if (response.status === 404 || response.status === 410) {
        await admin.from("crm_fcm_devices").update({ active: false }).eq("fcm_token", device.fcm_token);
      }
    }
  }
  return { sent, failed, recipients: recipientIds.length, devices: devices.length };
}
