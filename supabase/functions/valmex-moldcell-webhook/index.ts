import { createClient } from "npm:@supabase/supabase-js@2";
import { sendValmexFcm } from "../_shared/valmex-fcm.ts";

const JSON_HEADERS = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };

function envValue(name: string): string {
  const raw = Deno.env.get(name);
  if (!raw) throw new Error("Missing required server secret: " + name);
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed.default === "string" && parsed.default) return parsed.default;
  } catch { /* plain secret value */ }
  return raw;
}

function constantTimeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const aa = enc.encode(a);
  const bb = enc.encode(b);
  if (aa.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < aa.length; i++) diff |= aa[i] ^ bb[i];
  return diff === 0;
}

async function digest(value: string): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function normalizePhone(value: unknown): string {
  const digits = String(value ?? "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) return "+" + digits.slice(2);
  if (digits.length === 8) return "+373" + digits;
  if (digits.length === 9 && digits.startsWith("0")) return "+373" + digits.slice(1);
  if (digits.length === 11 && digits.startsWith("373")) return "+" + digits;
  return digits.length >= 8 ? "+" + digits : "";
}

async function readPayload(req: Request): Promise<Record<string, unknown>> {
  const raw = await req.text();
  if (raw.length > 64_000) throw new Error("Payload too large");
  const contentType = (req.headers.get("content-type") || "").toLowerCase();
  if (contentType.includes("application/json")) {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid JSON object");
    return parsed as Record<string, unknown>;
  }
  const params = new URLSearchParams(raw);
  const result: Record<string, unknown> = {};
  for (const [key, value] of params.entries()) {
    if (Object.hasOwn(result, key)) {
      const old = result[key];
      result[key] = Array.isArray(old) ? [...old, value] : [old, value];
    } else result[key] = value;
  }
  return result;
}

function text(value: unknown, max = 500): string {
  return String(value ?? "").trim().slice(0, max);
}

function commandOf(body: Record<string, unknown>): string {
  return text(body.command ?? body.cmd ?? body.type, 40).toUpperCase();
}

function callIdOf(body: Record<string, unknown>): string {
  return text(body.callid ?? body.call_id ?? body.id, 180);
}

function eventStatus(command: string): string | null {
  switch (command) {
    case "INCOMING": return "ringing";
    case "ACCEPTED": return "answered";
    case "OUTGOING": return "active";
    case "COMPLETED": return "completed";
    case "CANCELLED": return "cancelled";
    case "TRANSFERRED": return "active";
    default: return null;
  }
}

function directionOf(body: Record<string, unknown>): "incoming" | "outgoing" | "internal" {
  const direction = text(body.direction, 30).toLowerCase();
  if (direction.includes("internal")) return "internal";
  if (direction.includes("out")) return "outgoing";
  if (direction.includes("in")) return "incoming";
  const moldcellType = text(body.type, 20).toLowerCase();
  if (moldcellType === "out") return "outgoing";
  if (moldcellType === "in") return "incoming";
  return commandOf(body) === "OUTGOING" ? "outgoing" : "incoming";
}

function moldcellCallStart(value: unknown): string | null {
  const raw = text(value, 40);
  if (!raw) return null;
  // Moldcell history callback format: YYYYmmddTHHMMSSZ.
  const compact = raw.match(/^(\\d{4})(\\d{2})(\\d{2})T(\\d{2})(\\d{2})(\\d{2})Z$/);
  const normalized = compact
    ? `${compact[1]}-${compact[2]}-${compact[3]}T${compact[4]}:${compact[5]}:${compact[6]}Z`
    : raw;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function moldcellHistoryStatus(value: unknown): "missed" | "completed" | "cancelled" | "rejected" | "failed" {
  const status = text(value, 40).toLowerCase();
  if (status === "missed") return "missed";
  if (status === "success" || status === "successful") return "completed";
  if (status === "cancel") return "cancelled";
  if (status === "busy" || status === "notavailable" || status === "notallowed" || status === "notfound") return "failed";
  return "failed";
}

function safePayload(body: Record<string, unknown>): Record<string, unknown> {
  const allowed = ["command", "cmd", "type", "callid", "call_id", "phone", "user", "direction",
    "diversion", "ext", "groupRealName", "second_callid", "status", "duration", "start",
    "date", "record", "clid", "show_phone"];
  const result: Record<string, unknown> = {};
  for (const key of allowed) if (body[key] !== undefined) result[key] = body[key];
  return result;
}


async function notifyPhoneEvent(
  admin: ReturnType<typeof createClient>,
  callId: string,
  providerCallId: string,
  phone: string,
  employeeId: string | null,
  assignedTo: string | null,
  kind: "incoming" | "missed",
  direction: "incoming" | "outgoing" = "incoming",
): Promise<void> {
  const recipients = [...new Set([employeeId, assignedTo].filter((id): id is string => Boolean(id)))];
  if (!recipients.length) {
    const { data, error } = await admin.from("profiles").select("id")
      .eq("active", true).in("role", ["administrator", "admin"]);
    if (error) throw error;
    for (const profile of data || []) recipients.push(profile.id);
  }
  if (!recipients.length) return;
  const eventKey = "phone-" + kind + "-" + providerCallId;
  const rows = recipients.map((recipient_id) => ({
    recipient_id,
    event_key: eventKey,
    event_type: "phone",
    title: kind === "incoming" ? "Apel telefonic primit" : "Apel pierdut",
    body: (kind === "incoming" ? "Apel primit de la " : "Apel pierdut de la ") + (phone || "număr necunoscut"),
    target_url: "https://valmex.md/Crm/phone/index.html",
    payload: { call_id: callId, provider: "moldcell", direction },
    dedupe_key: eventKey + ":" + recipient_id,
  }));
  const { error } = await admin.from("crm_notifications").upsert(rows, {
    onConflict: "recipient_id,dedupe_key", ignoreDuplicates: true,
  });
  if (error) throw error;
  try {
    await sendValmexFcm(
      admin,
      "phone",
      kind === "incoming" ? "Apel telefonic primit" : "Apel pierdut",
      (kind === "incoming" ? "Apel primit de la " : "Apel pierdut de la ") + (phone || "număr necunoscut"),
      "https://valmex.md/Crm/phone/index.html",
      { call_id: callId, provider: "moldcell", event_id: eventKey },
      recipients,
    );
  } catch (pushError) {
    // FCM is secondary: never reject the PBX callback after the CRM feed is saved.
    console.error("VALMEX phone push delivery failed:", pushError);
  }
}

async function resolveEmployeeId(admin: ReturnType<typeof createClient>, body: Record<string, unknown>): Promise<string | null> {
  const ext = text(body.ext, 80);
  const user = text(body.user, 120);
  const matches = new Set<string>();
  if (ext) {
    const { data, error } = await admin.from("phone_provider_users")
      .select("profile_id").eq("provider", "moldcell").eq("active", true)
      .eq("extension", ext).limit(2);
    if (error) throw error;
    for (const row of data || []) matches.add(row.profile_id);
  }
  if (user) {
    const { data, error } = await admin.from("phone_provider_users")
      .select("profile_id").eq("provider", "moldcell").eq("active", true)
      .eq("provider_user_id", user).limit(2);
    if (error) throw error;
    for (const row of data || []) matches.add(row.profile_id);
  }
  return matches.size === 1 ? [...matches][0] : null;
}

Deno.serve(async (req: Request) => {
  if (req.method === "GET") {
    return new Response(JSON.stringify({ service: "valmex-moldcell-webhook", status: "ready" }), {
      status: 200, headers: JSON_HEADERS,
    });
  }
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: JSON_HEADERS });
  }

  try {
    const body = await readPayload(req);
    const receivedToken = text(body.crm_token ?? req.headers.get("x-crm-token"), 1000);
    if (!receivedToken || !constantTimeEqual(receivedToken, envValue("MOLDCELL_CRM_TOKEN"))) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: JSON_HEADERS });
    }

    const command = commandOf(body);
    const providerCallId = callIdOf(body);
    if (!command || !providerCallId) {
      return new Response(JSON.stringify({ error: "Missing command or callid" }), { status: 400, headers: JSON_HEADERS });
    }

    const admin = createClient(envValue("SUPABASE_URL"),
      Deno.env.get("SUPABASE_SECRET_KEYS") ? envValue("SUPABASE_SECRET_KEYS") : envValue("SUPABASE_SERVICE_ROLE_KEY"),
      { auth: { persistSession: false, autoRefreshToken: false } });

    const normalized = safePayload(body);
    const providerEventId = await digest("moldcell|" + command + "|" + providerCallId + "|" + JSON.stringify(normalized));
    const { error: eventError } = await admin.from("phone_provider_events").upsert({
      provider: "moldcell", provider_event_id: providerEventId, provider_call_id: providerCallId,
      event_type: command, processing_status: "received", payload: normalized,
    }, { onConflict: "provider,provider_event_id", ignoreDuplicates: true });
    if (eventError) throw eventError;

    if (["INCOMING", "OUTGOING", "ACCEPTED", "COMPLETED", "CANCELLED", "TRANSFERRED"].includes(command)) {
      const phone = normalizePhone(body.phone);
      let contactId: string | null = null;
      let assignedTo: string | null = null;
      if (phone) {
        const digits = phone.replace(/\D/g, "");
        const variants = [...new Set([phone, digits, "+" + digits,
          digits.startsWith("373") ? "0" + digits.slice(3) : ""])].filter(Boolean);
        const { data: matches, error } = await admin.from("clients")
          .select("id,assigned_to").in("phone", variants).is("deleted_at", null).limit(2);
        if (error) throw error;
        if (matches?.length === 1) {
          contactId = matches[0].id;
          assignedTo = matches[0].assigned_to || null;
        }
      }

      const direction = directionOf(body);
      const employeeId = await resolveEmployeeId(admin, body);
      const now = new Date().toISOString();
      const row: Record<string, unknown> = {
        provider: "moldcell", provider_call_id: providerCallId, direction,
        status: eventStatus(command) || "active", updated_at: now,
      };
      if (phone) {
        if (direction === "incoming") row.from_number = phone;
        else row.to_number = phone;
      }
      const clid = text(body.clid, 40);
      if (clid) {
        if (direction === "incoming") row.to_number = clid;
        else row.from_number = clid;
      }
      if (contactId) row.contact_id = contactId;
      if (assignedTo) row.assigned_to = assignedTo;
      if (employeeId) row.employee_id = employeeId;
      if (command === "INCOMING" || command === "OUTGOING") row.started_at = now;
      if (command === "ACCEPTED") row.answered_at = now;
      if (command === "COMPLETED" || command === "CANCELLED") row.ended_at = now;
      const { data: savedCall, error } = await admin.from("phone_calls").upsert(row, {
        onConflict: "provider,provider_call_id",
      }).select("id").single();
      if (error) throw error;
      if (command === "INCOMING" && direction === "incoming") {
        await notifyPhoneEvent(admin, savedCall.id, providerCallId, phone, employeeId, assignedTo, "incoming");
      }
    } else if (command === "HISTORY") {
      // Field mapping follows Moldcell's documented HISTORY callback contract.
      // Confirm the exact payload from the VALMEX PBX account during onboarding.
      const direction = directionOf(body);
      const historyStatus = moldcellHistoryStatus(body.status);
      const duration = Number(body.duration);
      const startedAt = moldcellCallStart(body.start);
      const endedAt = new Date().toISOString();
      const missedPhone = normalizePhone(body.phone);
      let contactId: string | null = null;
      let assignedTo: string | null = null;
      if (missedPhone) {
        const digits = missedPhone.replace(/\\D/g, "");
        const variants = [...new Set([missedPhone, digits, "+" + digits,
          digits.startsWith("373") ? "0" + digits.slice(3) : ""])].filter(Boolean);
        const { data: matches, error } = await admin.from("clients")
          .select("id,assigned_to").in("phone", variants).is("deleted_at", null).limit(2);
        if (error) throw error;
        if (matches?.length === 1) {
          contactId = matches[0].id;
          assignedTo = matches[0].assigned_to || null;
        }
      }
      const employeeId = await resolveEmployeeId(admin, body);
      const row: Record<string, unknown> = {
        provider: "moldcell", provider_call_id: providerCallId, direction,
        status: historyStatus, ended_at: endedAt, updated_at: endedAt,
      };
      if (startedAt) row.started_at = startedAt;
      if (contactId) row.contact_id = contactId;
      if (assignedTo) row.assigned_to = assignedTo;
      if (employeeId) row.employee_id = employeeId;
      if (Number.isFinite(duration) && duration >= 0) row.duration_seconds = Math.trunc(duration);
      const { data: savedCall, error } = await admin.from("phone_calls").upsert(row, {
        onConflict: "provider,provider_call_id",
      }).select("id").single();
      if (error) throw error;
      if (historyStatus === "missed") {
        await notifyPhoneEvent(admin, savedCall.id, providerCallId, missedPhone,
          employeeId, assignedTo, "missed", direction);
      }
    } else {
      console.info("Moldcell callback stored without state transition:", command);
    }

    const { error: processedError } = await admin.from("phone_provider_events")
      .update({ processing_status: "processed", processed_at: new Date().toISOString() })
      .eq("provider", "moldcell").eq("provider_event_id", providerEventId);
    if (processedError) console.error("Could not mark Moldcell event processed:", processedError.message);

    return new Response(JSON.stringify({ success: true }), { status: 200, headers: JSON_HEADERS });
  } catch (error) {
    console.error("VALMEX Moldcell webhook error:", error);
    return new Response(JSON.stringify({ error: "Webhook processing failed" }), { status: 500, headers: JSON_HEADERS });
  }
});
