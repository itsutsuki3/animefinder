import { createClient } from "@supabase/supabase-js";
import { getCloudflareContext } from "@opennextjs/cloudflare";

export function runtimeEnv(name: string): string | undefined {
  try {
    const env = getCloudflareContext().env as unknown as Record<string, unknown>;
    const value = env[name];
    if (typeof value === "string") return value;
  } catch {
    // Local Next.js development uses .env files.
  }
  return process.env[name] || undefined;
}

export function db() {
  const url = runtimeEnv("NEXT_PUBLIC_SUPABASE_URL"), key = runtimeEnv("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) throw new Error("Supabase server configuration is missing");
  return createClient(url, key, { auth: { persistSession: false } });
}
export async function requireAdmin(request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) throw new Error("ログイン状態を確認できません。ページを再読み込みしてログインしてください。");
  const client = db();
  const { data, error } = await client.auth.getUser(token);
  if (error) throw new Error("Supabaseでログインを確認できません: " + error.message);
  if (!data.user) throw new Error("Supabaseにログインユーザーが見つかりません。ログインし直してください。");
  const adminEmail = runtimeEnv("ADMIN_EMAIL")?.trim().toLowerCase();
  if (!adminEmail) throw new Error("CloudflareにADMIN_EMAILが登録されていません。");
  if (data.user.email?.trim().toLowerCase() !== adminEmail) throw new Error("ログインメールとADMIN_EMAILが一致していません。");
  return client;
}
export function jsonError(error: unknown, status = 400) { return Response.json({ error: error instanceof Error ? error.message : "処理に失敗しました" }, { status }); }
