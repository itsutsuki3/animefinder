import { createClient } from "@supabase/supabase-js";
export function db() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase server configuration is missing");
  return createClient(url, key, { auth: { persistSession: false } });
}
export async function requireAdmin(request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) throw new Error("管理者としてログインしてください");
  const client = db(), { data, error } = await client.auth.getUser(token);
  if (error || !data.user || data.user.email?.toLowerCase() !== process.env.ADMIN_EMAIL?.toLowerCase()) throw new Error("このアカウントには管理権限がありません");
  return client;
}
export function jsonError(error: unknown, status = 400) { return Response.json({ error: error instanceof Error ? error.message : "処理に失敗しました" }, { status }); }

