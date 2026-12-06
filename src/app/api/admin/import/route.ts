import { jsonError, requireAdmin } from "@/lib/db";
export async function POST(request: Request) {
  try {
    const client = await requireAdmin(request), { data: setting, error: settingError } = await client.from("app_settings").select("value").eq("key", "annict_oauth").single();
    if (settingError || !setting?.value?.access_token) throw new Error("先にAnnictを連携してください");
    if (setting.value.expires_at && Date.now() > setting.value.expires_at) throw new Error("Annictの認証期限が切れています。再連携してください");
    let page = 1, count = 0;
    while (page <= 200) {
      const url = new URL("https://api.annict.com/v1/me/works");
      url.searchParams.set("fields", "id,title,title_en,media,media_text,season_name,episodes_count,official_site_url,wikipedia_url,status.kind"); url.searchParams.set("per_page", "50"); url.searchParams.set("page", String(page));
      url.searchParams.set("filter_status", "watched");
      const response = await fetch(url, { headers: { Authorization: "Bearer " + setting.value.access_token }, cache: "no-store" }); if (!response.ok) throw new Error(`Annict APIエラー (${response.status})`);
      const payload = await response.json(), works = payload.works ?? []; if (!works.length) break;

      // /v1/me/works omits image fields in its response, so fetch image metadata
      // for this page of watched work IDs through the public works endpoint.
      const imagesUrl = new URL("https://api.annict.com/v1/works");
      imagesUrl.searchParams.set("fields", "id,images.recommended_url,images.facebook.og_image_url,images.twitter.original_avatar_url");
      imagesUrl.searchParams.set("filter_ids", works.map((w: any) => w.id).join(","));
      imagesUrl.searchParams.set("per_page", "50");
      const imagesResponse = await fetch(imagesUrl, { headers: { Authorization: "Bearer " + setting.value.access_token }, cache: "no-store" });
      if (!imagesResponse.ok) throw new Error(`Annict画像APIエラー (${imagesResponse.status})`);
      const imagesPayload = await imagesResponse.json();
      const imageById = new Map((imagesPayload.works ?? []).map((w: any) => [w.id, w.images?.recommended_url || w.images?.facebook?.og_image_url || w.images?.twitter?.original_avatar_url || null]));

      const synced = works.map((w: any) => ({ annict_id: w.id, title: w.title, title_en: w.title_en ?? null, image_url: imageById.get(w.id) ?? null, media: w.media ?? null, media_text: w.media_text ?? null, season_name: w.season_name ?? null, episodes_count: w.episodes_count ?? null, official_site_url: w.official_site_url || null, wikipedia_url: w.wikipedia_url || null, annict_status: w.status?.kind ?? null, synced_at: new Date().toISOString() }));
      const { error } = await client.from("works").upsert(synced, { onConflict: "annict_id" }); if (error) throw error;
      const { data: manual, error: manualError } = await client.from("manual_settings").select("annict_id"); if (manualError) throw manualError;
      const existing = new Set((manual ?? []).map((r: any) => r.annict_id));
      const additions = works.filter((w: any) => !existing.has(w.id)).map((w: any) => ({ annict_id: w.id, visible: true, exclude_sequel: /(?:第\s*[2-9２-９]|[2-9２-９]\s*(?:期|nd\s*season|シーズン)|season\s*[2-9])/i.test(w.title), tags: [] }));
      if (additions.length) { const { error: addError } = await client.from("manual_settings").upsert(additions, { onConflict: "annict_id", ignoreDuplicates: true }); if (addError) throw addError; }
      count += works.length; if (!payload.next_page) break; page = payload.next_page;
    }
    if (page > 200) throw new Error("ページ数の上限に達しました。同期を分割してください"); return Response.json({ count });
  } catch (e) { return jsonError(e, 400); }
}
