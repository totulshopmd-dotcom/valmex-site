import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const allowedOrigins = new Set(["https://valmex.md", "https://www.valmex.md"]);

function readSecret(name: string): string {
  const raw = Deno.env.get(name);
  if (!raw) throw new Error("Missing server secret: " + name);
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed.default === "string" && parsed.default) return parsed.default;
  } catch {
    // Secrets may be exposed as a plain string in some Supabase environments.
  }
  return raw;
}

const supabaseUrl = Deno.env.get("SUPABASE_URL");
if (!supabaseUrl) throw new Error("Missing SUPABASE_URL");
const serviceKey = readSecret("SUPABASE_SECRET_KEYS");
const admin = createClient(supabaseUrl, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false }
});

const corsHeaders = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && allowedOrigins.has(origin) ? origin : "https://valmex.md",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
  "Vary": "Origin"
});

function reply(status: number, body: Record<string, unknown>, origin: string | null) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(origin), "Content-Type": "application/json" }
  });
}

async function sha256(value: string): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
  return [...bytes].map(x => x.toString(16).padStart(2, "0")).join("");
}

const stageOrder = [
  "01 · Înainte de începerea lucrărilor",
  "02 · Demontarea acoperișului existent",
  "03 · Structura din lemn",
  "04 · Montarea membranei",
  "05 · Șipci și contrașipci",
  "06 · Șandrama",
  "07 · Montarea învelitorii",
  "08 · Accesorii și tinichigerie",
  "09 · Sistemul de scurgere",
  "10 · Lucrare finisată"
];
const stageIndex = new Map(stageOrder.map((stage, index) => [stage, index]));

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(origin) });
  }
  if (req.method !== "POST") return reply(405, { error: "Metodă nepermisă." }, origin);
  if (origin && !allowedOrigins.has(origin)) return reply(403, { error: "Origine nepermisă." }, origin);

  try {
    const contentLength = Number(req.headers.get("content-length") || 0);
    if (contentLength > 4096) return reply(413, { error: "Cererea este prea mare." }, origin);

    const body = await req.json().catch(() => null);
    const code = String(body?.code || "").trim().toUpperCase();
    if (!/^[A-Z0-9-]{8,40}$/.test(code)) {
      return reply(400, { error: "Codul certificatului nu este valid." }, origin);
    }

    const ip = req.headers.get("cf-connecting-ip") ||
      req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
    const keyHash = await sha256("warranty-gallery:" + ip);
    const { data: permitted, error: rateError } = await admin.rpc("consume_chat_rate_limit", {
      p_key_hash: keyHash,
      p_action: "warranty_gallery",
      p_window_seconds: 60,
      p_max_requests: 10
    });
    if (rateError) throw new Error("Verificarea limitei de solicitări nu a reușit.");
    if (permitted !== true) return reply(429, { error: "Prea multe solicitări. Încearcă din nou peste un minut." }, origin);

    const { data: verification, error: verificationError } = await admin.rpc(
      "valmex_verify_warranty",
      { p_code: code }
    );
    if (verificationError) throw verificationError;
    if (!verification?.found) return reply(404, { found: false, photos: [] }, origin);

    // An annulled certificate remains verifiable, but does not expose the project gallery.
    if (verification.status === "anulata") {
      return reply(200, { found: true, status: verification.status, photos: [] }, origin);
    }

    const { data: warranty, error: warrantyError } = await admin
      .from("warranties")
      .select("project_id")
      .ilike("warranty_code", code)
      .maybeSingle();
    if (warrantyError) throw warrantyError;
    if (!warranty?.project_id) {
      return reply(200, { found: true, status: verification.status, photos: [] }, origin);
    }

    const { data: project, error: projectError } = await admin
      .from("projects")
      .select("id,client_id,deleted_at")
      .eq("id", warranty.project_id)
      .maybeSingle();
    if (projectError) throw projectError;
    if (!project || project.deleted_at) {
      return reply(200, { found: true, status: verification.status, photos: [] }, origin);
    }

    if (project.client_id) {
      const { data: client, error: clientError } = await admin
        .from("clients")
        .select("id,deleted_at")
        .eq("id", project.client_id)
        .maybeSingle();
      if (clientError) throw clientError;
      if (!client || client.deleted_at) {
        return reply(200, { found: true, status: verification.status, photos: [] }, origin);
      }
    }

    const { data: rows, error: photosError } = await admin
      .from("project_photos")
      .select("id,stage,photo_date,storage_path,photo_category,is_archived")
      .eq("project_id", warranty.project_id)
      .eq("is_archived", false)
      .neq("photo_category", "problema")
      .not("storage_path", "is", null)
      .order("photo_date", { ascending: true })
      .limit(80);
    if (photosError) throw photosError;

    const photos = (rows || [])
      .filter(photo =>
        photo.storage_path &&
        photo.photo_category !== "problema" &&
        !String(photo.stage || "").trim().startsWith("!") &&
        photo.is_archived !== true
      )
      .sort((a, b) => {
        const ai = stageIndex.get(a.stage || "") ?? 999;
        const bi = stageIndex.get(b.stage || "") ?? 999;
        return ai - bi || new Date(a.photo_date || 0).getTime() - new Date(b.photo_date || 0).getTime();
      });

    if (!photos.length) {
      return reply(200, { found: true, status: verification.status, photos: [] }, origin);
    }

    const { data: signedRows, error: signedError } = await admin.storage
      .from("valmex-clienti")
      .createSignedUrls(photos.map(photo => photo.storage_path), 1800);
    if (signedError) throw signedError;

    const publicPhotos = photos.flatMap((photo, index) => {
      const url = signedRows?.[index]?.signedUrl;
      if (!url) return [];
      return [{
        id: photo.id,
        stage: photo.stage || "Fotografie din proiect",
        photo_date: photo.photo_date,
        url
      }];
    });

    return reply(200, {
      found: true,
      status: verification.status,
      photos: publicPhotos
    }, origin);
  } catch (error) {
    console.error("VALMEX warranty gallery failed:", error);
    return reply(500, { error: "Galeria foto nu este disponibilă momentan." }, origin);
  }
});
