import { createClient } from "npm:@supabase/supabase-js@2";
import { sendValmexFcm } from "../_shared/valmex-fcm.ts";

const allowedOrigins = new Set(["https://valmex.md", "https://www.valmex.md"]);
function envValue(name: string): string {
  const raw = Deno.env.get(name);
  if (!raw) throw new Error("Lipsește configurația " + name + ".");
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed.default === "string" && parsed.default) return parsed.default;
  } catch { /* acceptă și valoarea simplă */ }
  return raw;
}
const cors = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && allowedOrigins.has(origin) ? origin : "https://valmex.md",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
});
const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const admin = createClient(supabaseUrl, envValue("SUPABASE_SECRET_KEYS"), {
  auth: { persistSession: false, autoRefreshToken: false }
});
const sha256 = async (value: string) => {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
  return [...bytes].map(x => x.toString(16).padStart(2, "0")).join("");
};


async function persistCrmNotifications(ids: string[], eventType: string, title: string, message: string, targetUrl: string, dedupeKey: string, payload: Record<string, unknown> = {}) {
  if (!ids.length) return;
  try {
    const { data: prefs, error: prefError } = await admin.from("crm_notification_preferences")
      .select("user_id,chat,lead,offer,followup,task,project,push_enabled").in("user_id", ids);
    if (prefError) throw prefError;
    const preferenceMap = new Map((prefs || []).map((p: any) => [p.user_id, p]));
    const category = eventType === "chat" ? "chat" : eventType === "lead" ? "lead" : eventType;
    const recipients = ids.filter(id => {
      const p: any = preferenceMap.get(id);
      return !p || p[category] !== false;
    });
    if (!recipients.length) return;
    const rows = recipients.map(recipient_id => ({ recipient_id, event_key: dedupeKey,
      event_type: eventType, title, body: message.slice(0, 500), target_url,
      payload: payload || {}, dedupe_key: eventType + ":" + dedupeKey + ":" + recipient_id }));
    const { error } = await admin.from("crm_notifications").upsert(rows, { onConflict: "recipient_id,dedupe_key", ignoreDuplicates: true });
    if (error) throw error;
  } catch (e) { console.error("VALMEX notification feed insert failed (non-blocking):", e); }
}

async function notifyLeadPush(title: string, message: string, leadId: string, category: "lead" | "form", targetUrl: string) {
  return await sendValmexFcm(
    admin,
    category,
    title,
    message,
    targetUrl,
    { lead_id: leadId }
  );
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  const headers = { ...cors(origin), "Content-Type": "application/json" };
  const reply = (status: number, data: Record<string, unknown>) =>
    new Response(JSON.stringify(data), { status, headers });

  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return reply(405, { error: "Metodă nepermisă." });
  if (origin && !allowedOrigins.has(origin)) return reply(403, { error: "Origine nepermisă." });

  try {
    const contentLength = Number(req.headers.get("content-length") || 0);
    if (contentLength > 12000) return reply(413, { error: "Cererea este prea mare." });
    const body = await req.json();
    const source = String(body.source || "other");
    const allowedSources = new Set(["website_form","roof_calculator","facade_calculator","amk_calculator","contact_form","other"]);
    if (!allowedSources.has(source)) return reply(400, { error: "Sursa solicitării nu este validă." });

    const name = String(body.name || "").trim().slice(0, 120);
    const phoneRaw = String(body.phone || "").trim();
    const phoneDigits = phoneRaw.replace(/\D/g, "");
    const phone = phoneDigits.startsWith("373") && phoneDigits.length === 11
      ? "+" + phoneDigits
      : phoneDigits.startsWith("0") && phoneDigits.length === 9
        ? "+373" + phoneDigits.slice(1)
        : phoneDigits.length === 8 ? "+373" + phoneDigits : "";
    const locality = String(body.locality || "").trim().slice(0, 120) || null;
    const service = String(body.service || "Solicitare VALMEX").trim().slice(0, 180);
    const pageUrl = String(body.page_url || "").slice(0, 500);
    const rawDetails = body.details && typeof body.details === "object" && !Array.isArray(body.details)
      ? body.details : {};
    const details = JSON.stringify(rawDetails).length <= 6000 ? rawDetails : { truncated: true };
    if (!name) return reply(400, { error: "Numele este obligatoriu." });
    if (!phone) return reply(400, { error: "Numărul de telefon nu este valid. Introdu un număr din Republica Moldova." });

    const conversationId = String(body.conversation_id || "").trim();
    if (conversationId) {
      const { data: linkedConversation, error: conversationError } = await admin.from("chat_conversations")
        .select("id,visitor_name,visitor_phone").eq("id", conversationId).maybeSingle();
      if (conversationError) throw conversationError;
      const linkedPhone = String(linkedConversation?.visitor_phone || "").replace(/\D/g, "");
      const submittedPhone = phone.replace(/\D/g, "");
      if (!linkedConversation || linkedPhone !== submittedPhone ||
          String(linkedConversation.visitor_name || "").trim().toLowerCase() !== name.toLowerCase()) {
        return reply(400, { error: "Conversația AI nu corespunde datelor de contact din solicitare. Reîncărcați pagina și încercați din nou." });
      }
    }

    const ip = req.headers.get("cf-connecting-ip") ||
      req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
    const rateKey = await sha256("lead:" + ip);
    const { data: permitted, error: rateError } = await admin.rpc("consume_chat_rate_limit", {
      p_key_hash: rateKey,
      p_action: "lead_intake",
      p_window_seconds: 60,
      p_max_requests: 12
    });
    if (rateError) throw new Error("Verificarea limitei de solicitări a eșuat.");
    if (permitted !== true) return reply(429, { error: "Au fost trimise prea multe solicitări. Încearcă din nou peste câteva minute." });

    const leadPayload = {
      source, visitor_name: name, phone, locality, service, page_url: pageUrl,
      conversation_id: conversationId || null, details
    };
    let data: { id: string; created_at: string } | null = null;

    if (conversationId) {
      const { data: existingLead, error: lookupError } = await admin.from("lead_events")
        .select("id,created_at").eq("conversation_id", conversationId).maybeSingle();
      if (lookupError) throw lookupError;

      if (existingLead) {
        const { data: updatedLead, error: updateError } = await admin.from("lead_events")
          .update({
            source, visitor_name: name, phone, locality, service, page_url: pageUrl, details,
            updated_at: new Date().toISOString(), last_activity_at: new Date().toISOString()
          })
          .eq("id", existingLead.id).select("id,created_at").single();
        if (updateError) throw updateError;
        data = updatedLead;
      } else {
        const { data: insertedLead, error: insertError } = await admin.from("lead_events")
          .insert(leadPayload).select("id,created_at").single();
        if (insertError?.code === "23505") {
          // Another request may have created the conversation lead between lookup and insert.
          const { data: racedLead, error: racedLookupError } = await admin.from("lead_events")
            .select("id,created_at").eq("conversation_id", conversationId).maybeSingle();
          if (racedLookupError || !racedLead) throw insertError;
          const { data: racedUpdate, error: racedUpdateError } = await admin.from("lead_events")
            .update({
              source, visitor_name: name, phone, locality, service, page_url: pageUrl, details,
              updated_at: new Date().toISOString(), last_activity_at: new Date().toISOString()
            })
            .eq("id", racedLead.id).select("id,created_at").single();
          if (racedUpdateError) throw racedUpdateError;
          data = racedUpdate;
        } else if (insertError) {
          throw insertError;
        } else {
          data = insertedLead;
        }
      }
    } else {
      const { data: insertedLead, error: insertError } = await admin.from("lead_events")
        .insert(leadPayload).select("id,created_at").single();
      if (insertError) throw insertError;
      data = insertedLead;
    }
    if (!data) throw new Error("Înregistrarea solicitării nu a returnat un identificator.");
    const pushCategory: "lead" | "form" =
      source === "website_form" || source === "contact_form" ? "form" : "lead";
    const notificationTitle = pushCategory === "form" ? "Formular nou VALMEX" : "Solicitare nouă VALMEX";
    const notificationUrl = pushCategory === "form"
      ? "https://valmex.md/Crm/lead-tracker.html"
      : "https://valmex.md/Crm/lead-tracker.html";
    try {
      const [{ data: admins, error: recipientError }, { data: enabledRecipients, error: permissionError }] = await Promise.all([
        admin.from("profiles").select("id").eq("active", true).in("role", ["admin", "administrator"]),
        admin.from("crm_push_permissions").select("employee_id").eq("event_type", pushCategory).eq("enabled", true)
      ]);
      if (recipientError) throw recipientError;
      if (permissionError) throw permissionError;
      const recipientIds = [...new Set([...(admins || []).map((r: any) => r.id), ...(enabledRecipients || []).map((r: any) => r.employee_id)].filter(Boolean))];
      await persistCrmNotifications(recipientIds, "lead", notificationTitle,
        name + " · " + service + (locality ? " · " + locality : ""),
        notificationUrl, "lead-" + data.id, { lead_id: data.id, source });
    } catch (feedError) { console.error("VALMEX lead notification feed error (non-blocking):", feedError); }
    try {
      const message = name + " · " + phone + " · " + service + (locality ? " · " + locality : "");
      await notifyLeadPush(notificationTitle, message.slice(0, 180), data.id, pushCategory, notificationUrl);
    } catch (pushError) {
      console.error("VALMEX lead push failed:", pushError);
    }
    return reply(200, { success: true, lead_id: data.id, created_at: data.created_at });
  } catch (error) {
    console.error("VALMEX lead intake error:", error);
    return reply(500, { error: "Solicitarea nu a putut fi înregistrată. Încearcă din nou sau contactează VALMEX telefonic." });
  }
});
