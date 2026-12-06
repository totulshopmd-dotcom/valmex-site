import { createClient } from "npm:@supabase/supabase-js@2";

const JSON_HEADERS = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };

function secret(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error("Missing required server secret: " + name);
  return value;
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
  const digits = String(value ?? "").replace(/\\D/g, "");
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
  if (direction.includes("out")) return "outgoing";
  if (direction.includes("internal")) return "internal";
  if (direction.includes("in")) return "incoming";
  return commandOf(body) === "OUTGOING" ? "outgoing" : "incoming";
}

function safePayload(body: Record<string, unknown>): Record<string, unknown> {
  const allowed = ["command", "cmd", "type", "callid", "call_id", "phone", "user", "direction",
    "diversion", "ext", "groupRealName", "second_callid", "status", "duration", "start",
    "date", "record", "clid", "show_phone"];
  const result: Record<string, unknown> = {};
  for (const key of allowed) {
    if (body[key] !== undefined) result[key] = body[key];
  }
  return result;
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
    const expectedToken = secret("MOLDCELL_CRM_TOKEN");
    if (!receivedToken || !constantTimeEqual(receivedToken, expectedToken)) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: JSON_HEADERS });
    }

    const command = commandOf(body);
    const providerCallId = callIdOf(body);
    if (!command || !providerCallId) {
      return new Response(JSON.stringify({ error: "Missing command or callid" }), { status: 400, headers: JSON_HEADERS });
    }

    const supabaseUrl = secret("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SECRET_KEYS") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!serviceKey) throw new Error("Missing Supabase server key");
    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const normalized = safePayload(body);
    const providerEventId = await digest("moldcell|" + command + "|" + providerCallId + "|" + JSON.stringify(normalized));
    const { error: eventError } = await admin.from("phone_provider_events").upsert({
      provider: "moldcell",
      provider_event_id: providerEventId,
      provider_call_id: providerCallId,
      event_type: command,
      processing_status: "received",
      payload: normalized,
    }, { onConflict: "provider,provider_event_id", ignoreDuplicates: true });
    if (eventError) throw eventError;

    if (command === "INCOMING" || command === "OUTGOING" || command === "ACCEPTED" ||
        command === "COMPLETED" || command === "CANCELLED" || command === "TRANSFERRED") {
      const phone = normalizePhone(body.phone);
      let contactId: string | null = null;
      let assignedTo: string | null = null;

      if (phone) {
        const digits = phone.replace(/\\D/g, "");
        const variants = [...new Set([phone, digits, "+" + digits, digits.startsWith("373") ? "0" + digits.slice(3) : ""])]
          .filter(Boolean);
        const { data: matches, error: clientError } = await admin.from("clients")
          .select("id,assigned_to").in("phone", variants).is("deleted_at", null).limit(2);
        if (clientError) throw clientError;
        if (matches?.length === 1) {
          contactId = matches[0].id;
          assignedTo = matches[0].assigned_to || null;
        }
      }

      const status = eventStatus(command);
      const now = new Date().toISOString();
      const row: Record<string, unknown> = {
        provider: "moldcell",
        provider_call_id: providerCallId,
        direction: directionOf(body),
        from_number: directionOf(body) === "incoming" ? phone : text(body.clid, 40) || null,
        to_number: directionOf(body) === "incoming" ? text(body.clid, 40) || null : phone || null,
        contact_id: contactId,
        assigned_to: assignedTo,
        status: status || "active",
        updated_at: now,
      };
      if (command === "INCOMING" || command === "OUTGOING") row.started_at = now;
      if (command === "ACCEPTED") row.answered_at = now;
      if (command === "COMPLETED" || command === "CANCELLED") row.ended_at = now;

      const { error: callError } = await admin.from("phone_calls").upsert(row, {
        onConflict: "provider,provider_call_id",
      });
      if (callError) throw callError;
    } else if (command === "history") {
      // History callback shape and recording-link access need final confirmation
      // against Moldcell's tenant-specific configuration before importing audio.
      const historyStatus = text(body.status, 40).toLowerCase();
      const row: Record<string, unknown> = {
        provider: "moldcell",
        provider_call_id: providerCallId,
        direction: directionOf(body),
        status: historyStatus.includes("miss") ? "missed" :
          historyStatus.includes("reject") ? "rejected" : "completed",
        duration_seconds: Number.isFinite(Number(body.duration)) ? Math.max(0, Math.trunc(Number(body.duration))) : null,
        ended_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      const { error: callError } = await admin.from("phone_calls").upsert(row, {
        onConflict: "provider,provider_call_id",
      });
      if (callError) throw callError;
    } else {
      // Keep unknown callback commands in the event log for diagnostics, without
      // mutating call state based on an unrecognized payload.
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
