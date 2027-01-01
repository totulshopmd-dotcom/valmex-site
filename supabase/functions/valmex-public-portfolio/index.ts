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
    // Supabase secrets may also be available as plain strings.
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
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(origin) });
  if (req.method !== "POST") return reply(405, { error: "Metodă nepermisă." }, origin);
  if (origin && !allowedOrigins.has(origin)) return reply(403, { error: "Origine nepermisă." }, origin);

  try {
    const contentLength = Number(req.headers.get("content-length") || 0);
    if (contentLength > 1024) return reply(413, { error: "Cererea este prea mare." }, origin);
    const ip = req.headers.get("cf-connecting-ip") ||
      req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
    const keyHash = await sha256("public-portfolio:" + ip);
    const { data: permitted, error: rateError } = await admin.rpc("consume_chat_rate_limit", {
      p_key_hash: keyHash,
      p_action: "public_portfolio",
      p_window_seconds: 60,
      p_max_requests: 20
    });
    if (rateError) throw new Error("Verificarea limitei de solicitări nu a reușit.");
    if (permitted !== true) return reply(429, { error: "Prea multe solicitări. Încearcă din nou peste un minut." }, origin);

    const { data: projects, error: projectsError } = await admin
      .from("projects")
      .select("id,client_id,portfolio_public_title,portfolio_public_category,portfolio_public_location,portfolio_public_description")
      .eq("portfolio_public_enabled", true)
      .eq("portfolio_client_consent_confirmed", true)
      .eq("status", "finalizat")
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(30);
    if (projectsError) throw projectsError;
    if (!projects?.length) return reply(200, { projects: [] }, origin);

    const projectIds = projects.map(project => project.id);
    const projectById = new Map(projects.map(project => [project.id, project]));
    const { data: rows, error: photosError } = await admin
      .from("project_photos")
      .select("project_id,stage,photo_date,storage_path,photo_category,is_archived,approved_for_portfolio")
      .in("project_id", projectIds)
      .eq("approved_for_portfolio", true)
      .eq("is_archived", false)
      .neq("photo_category", "problema")
      .not("storage_path", "is", null)
      .order("photo_date", { ascending: true })
      .limit(300);
    if (photosError) throw photosError;

    const eligible = (rows || []).filter(photo => {
      const project = projectById.get(photo.project_id);
      if (!project || !project.client_id || !photo.storage_path) return false;
      if (photo.photo_category === "problema" || photo.is_archived === true) return false;
      if (String(photo.stage || "").trim().startsWith("!")) return false;
      const expectedPrefix = project.client_id + "/" + project.id + "/fotografii/";
      const path = String(photo.storage_path);
      return path.startsWith(expectedPrefix) &&
        path.split("/").length === 4 &&
        !path.split("/").some(part => part === "." || part === "..");
    });

    const byProject = new Map<string, any[]>();
    for (const photo of eligible) {
      const list = byProject.get(photo.project_id) || [];
      list.push(photo);
      byProject.set(photo.project_id, list);
    }

    const candidates = projects.flatMap(project => {
      const photos = (byProject.get(project.id) || [])
        .sort((a, b) => {
          const ai = stageIndex.get(a.stage || "") ?? 999;
          const bi = stageIndex.get(b.stage || "") ?? 999;
          return ai - bi || new Date(a.photo_date || 0).getTime() - new Date(b.photo_date || 0).getTime();
        })
        .slice(0, 8);
      return photos.length ? [{ project, photos }] : [];
    });

    if (!candidates.length) return reply(200, { projects: [] }, origin);

    const pathToPhoto = candidates.flatMap(item => item.photos.map(photo => ({
      projectId: item.project.id,
      path: photo.storage_path,
      stage: photo.stage || "Fotografie din proiect",
      photoDate: photo.photo_date
    })));
    const { data: signedRows, error: signedError } = await admin.storage
      .from("valmex-clienti")
      .createSignedUrls(pathToPhoto.map(item => item.path), 1800);
    if (signedError) throw signedError;

    const signedByProject = new Map<string, any[]>();
    pathToPhoto.forEach((item, index) => {
      const url = signedRows?.[index]?.signedUrl;
      if (!url) return;
      const list = signedByProject.get(item.projectId) || [];
      list.push({ stage: item.stage, photo_date: item.photoDate, url });
      signedByProject.set(item.projectId, list);
    });

    const publicProjects = candidates.flatMap(({ project }) => {
      const photos = signedByProject.get(project.id) || [];
      if (!photos.length) return [];
      return [{
        title: project.portfolio_public_title,
        category: project.portfolio_public_category,
        location: project.portfolio_public_location,
        description: project.portfolio_public_description,
        photos
      }];
    });

    return reply(200, { projects: publicProjects }, origin);
  } catch (error) {
    console.error("VALMEX public portfolio failed:", error);
    return reply(500, { error: "Portofoliul public nu este disponibil momentan." }, origin);
  }
});
