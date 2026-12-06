import { db } from "@/lib/db";
export async function GET() {
  try {
    const client = db();
    const [{ data: works, error: wError }, { data: questions, error: qError }] = await Promise.all([
      client.from("works").select("annict_id,title,title_en,image_url,media,media_text,season_name,episodes_count,official_site_url,wikipedia_url,annict_status,manual_settings!inner(visible,exclude_sequel,tags)").eq("manual_settings.visible", true),
      client.from("questions").select("id,label,tag,position,enabled").eq("enabled", true).order("position")
    ]);
    if (wError) throw wError; if (qError) throw qError;
    return Response.json({ works: (works ?? []).map((w: any) => { const setting = Array.isArray(w.manual_settings) ? w.manual_settings[0] : w.manual_settings; return { ...w, ...setting, manual_settings: undefined }; }), questions });
  } catch (e) { return Response.json({ error: e instanceof Error ? e.message : "読み込みに失敗しました" }, { status: 500 }); }
}
