import { jsonError, requireAdmin } from "@/lib/db";
export async function GET(request: Request) {
  let client;
  try { client = await requireAdmin(request); }
  catch (e) { return jsonError(e, 401); }
  try {
    const { data, error } = await client.from("works").select("annict_id,title,title_en,media_text,season_name,episodes_count,official_site_url,wikipedia_url,manual_settings!inner(visible,exclude_sequel,tags)").order("title");
    if (error) throw new Error(error.message);
    const works = (data ?? []).map((w: any) => { const setting = Array.isArray(w.manual_settings) ? w.manual_settings[0] : w.manual_settings; return { ...w, ...setting, manual_settings: undefined }; });
    return Response.json({ works });
  } catch (e) { return jsonError(e, 500); }
}
export async function PATCH(request: Request) {
  try {
    const client = await requireAdmin(request), body = await request.json();
    if (!Number.isInteger(body.annict_id) || typeof body.visible !== "boolean" || typeof body.exclude_sequel !== "boolean" || !Array.isArray(body.tags)) throw new Error("入力内容を確認してください");
    const { error } = await client.from("manual_settings").upsert({ annict_id: body.annict_id, visible: body.visible, exclude_sequel: body.exclude_sequel, tags: body.tags.filter((t: unknown) => typeof t === "string") }, { onConflict: "annict_id" });
    if (error) throw error; return Response.json({ ok: true });
  } catch (e) { return jsonError(e, 401); }
}

