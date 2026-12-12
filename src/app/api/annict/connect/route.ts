import { randomBytes } from "node:crypto";
import { requireAdmin, runtimeEnv } from "@/lib/db";
export async function POST(request: Request) {
  try { await requireAdmin(request); } catch { return new Response("ログインが必要です", { status: 401 }); }
  const state = randomBytes(24).toString("hex"), url = new URL("https://annict.com/oauth/authorize");
  url.searchParams.set("client_id", runtimeEnv("ANNICT_CLIENT_ID") ?? ""); url.searchParams.set("redirect_uri", runtimeEnv("ANNICT_REDIRECT_URI") ?? "");
  url.searchParams.set("response_type", "code"); url.searchParams.set("scope", "read"); url.searchParams.set("state", state);
  return Response.json({ url: url.toString() }, { headers: { "Set-Cookie": `annict_oauth_state=${state}; HttpOnly; ${new URL(request.url).protocol === "https:" ? "Secure; " : ""}SameSite=Lax; Path=/animefinder/api/annict; Max-Age=600` } });
}
