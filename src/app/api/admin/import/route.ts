import { jsonError, requireAdmin } from "@/lib/db";
import { csvWork, csvQuestion, readCsv, WORK_COLUMNS, QUESTION_COLUMNS, writeCsv, type CsvRow } from "@/lib/csv-storage";

function defaultQuestionRows() {
  return [
    { id: "sf", label: "SF・近未来の世界観が見たい", tag: "sf", position: "1", enabled: "true" },
    { id: "action", label: "アクションや熱い戦闘が見たい", tag: "action", position: "2", enabled: "true" },
    { id: "bond", label: "仲間との絆や成長が見たい", tag: "bond", position: "3", enabled: "true" },
    { id: "romance", label: "恋愛要素が見たい", tag: "romance", position: "4", enabled: "true" },
    { id: "comedy", label: "笑える作品が見たい", tag: "comedy", position: "5", enabled: "true" },
    { id: "mystery", label: "謎解き・ミステリーが見たい", tag: "mystery", position: "6", enabled: "true" },
    { id: "fantasy", label: "ファンタジーが見たい", tag: "fantasy", position: "7", enabled: "true" },
    { id: "sports", label: "スポーツやチームの物語が見たい", tag: "sports", position: "8", enabled: "true" },
    { id: "classic", label: "2000年代以前の作品も見たい", tag: "classic", position: "9", enabled: "true" },
    { id: "short", label: "1クール程度で見終えたい", tag: "short", position: "10", enabled: "true" }
  ];
}
export async function POST(request: Request) {
  try {
    const client = await requireAdmin(request);
    const { data: setting, error: settingError } = await client.from("app_settings").select("value").eq("key", "annict_oauth").single();
    if (settingError || !setting?.value?.access_token) throw new Error("先にAnnictを連携してください");
    if (setting.value.expires_at && Date.now() > setting.value.expires_at) throw new Error("Annictの認証期限が切れています。再連携してください");

    let rows = await readCsv("data/works.csv");
    if (rows === null) {
      const { data: legacy, error } = await client.from("works").select("*,manual_settings!inner(visible,exclude_sequel,tags)");
      if (error) throw new Error("既存データのCSV移行に失敗しました: " + error.message);
      rows = (legacy ?? []).map((w: any) => {
        const settings = Array.isArray(w.manual_settings) ? w.manual_settings[0] : w.manual_settings;
        return csvWork({ ...w, ...settings });
      });
    }
    const byId = new Map<string, CsvRow>();
    rows.forEach(row => byId.set(row.annict_id, row));
    let page = 1, count = 0, added = 0;
    while (page <= 200) {
      const url = new URL("https://api.annict.com/v1/me/works");
      url.searchParams.set("fields", "id,title,title_en,media,media_text,season_name,episodes_count,official_site_url,wikipedia_url,status.kind");
      url.searchParams.set("per_page", "50"); url.searchParams.set("page", String(page)); url.searchParams.set("filter_status", "watched");
      const response = await fetch(url, { headers: { Authorization: "Bearer " + setting.value.access_token }, cache: "no-store" });
      if (!response.ok) throw new Error("Annict APIエラー (" + response.status + ")");
      const payload = await response.json(), works = payload.works ?? [];
      if (!works.length) break;
      const newWorks = works.filter((w: any) => !byId.has(String(w.id)));
      const imageById = new Map();
      if (newWorks.length) {
        const imagesUrl = new URL("https://api.annict.com/v1/works");
        imagesUrl.searchParams.set("fields", "id,images");
        imagesUrl.searchParams.set("filter_ids", newWorks.map((w: any) => w.id).join(","));
        imagesUrl.searchParams.set("per_page", "50");
        const imagesResponse = await fetch(imagesUrl, { headers: { Authorization: "Bearer " + setting.value.access_token }, cache: "no-store" });
        if (!imagesResponse.ok) throw new Error("Annict画像APIエラー (" + imagesResponse.status + ")");
        const imagesPayload = await imagesResponse.json();
        for (const w of imagesPayload.works ?? []) imageById.set(String(w.id), w.images?.recommended_url || w.images?.facebook?.og_image_url || w.images?.twitter?.original_avatar_url || "");
      }
      for (const w of works) {
        const id = String(w.id), existing = byId.get(id);
        const next = csvWork({
          annict_id: w.id, title: w.title, title_en: w.title_en ?? "",
          image_url: existing?.image_url || imageById.get(id) || "",
          media: w.media ?? "", media_text: w.media_text ?? "", season_name: w.season_name ?? "",
          episodes_count: w.episodes_count ?? "", official_site_url: w.official_site_url || "",
          wikipedia_url: w.wikipedia_url || "", annict_status: w.status?.kind ?? "",
          synced_at: existing?.synced_at || new Date().toISOString(),
          visible: existing ? existing.visible !== "false" : true,
          exclude_sequel: existing ? existing.exclude_sequel === "true" : /(?:第\s*[2-9２-９]|[2-9２-９]\s*(?:期|nd\s*season|シーズン)|season\s*[2-9])/i.test(w.title),
          tags: existing?.tags ? existing.tags.split("|").filter(Boolean) : []
        });
        if (!existing) added++;
        byId.set(id, next);
      }
      count += works.length;
      if (!payload.next_page) break;
      page = payload.next_page;
    }
    if (page > 200) throw new Error("ページ数の上限に達しました。同期を分割してください");

    const nextRows = [...byId.values()].sort((a, b) => a.title.localeCompare(b.title, "ja"));
    if (JSON.stringify(rows) !== JSON.stringify(nextRows)) {
      await writeCsv("data/works.csv", WORK_COLUMNS, nextRows, "Sync Annict works to CSV");
    }
    let questionRows = await readCsv("data/questions.csv");
    if (questionRows === null) {
      const { data: legacyQuestions, error } = await client.from("questions").select("id,label,tag,position,enabled").order("position");
      if (error) throw new Error("質問データのCSV移行に失敗しました: " + error.message);
      questionRows = legacyQuestions?.length ? legacyQuestions.map((q: any) => csvQuestion(q)) : defaultQuestionRows();
      await writeCsv("data/questions.csv", QUESTION_COLUMNS, questionRows, "Migrate questions to CSV");
    }
    return Response.json({ count, added, total: byId.size });
  } catch (e) { return jsonError(e, 400); }
}
