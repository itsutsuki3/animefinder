import { jsonError, requireAdmin } from "@/lib/db";
import { csvWork, fromCsvWork, readCsv, rowsToCsv, WORK_COLUMNS, writeCsv, type CsvRow } from "@/lib/csv-storage";

async function databaseWorks(client: any) {
  const { data, error } = await client.from("works").select("annict_id,title,title_en,image_url,media_text,season_name,episodes_count,official_site_url,wikipedia_url,manual_settings!inner(visible,exclude_sequel,tags)").order("title");
  if (error) throw new Error(error.message);
  return (data ?? []).map((w: any) => {
    const setting = Array.isArray(w.manual_settings) ? w.manual_settings[0] : w.manual_settings;
    return { ...w, ...setting, manual_settings: undefined };
  });
}
export async function GET(request: Request) {
  let client;
  try { client = await requireAdmin(request); }
  catch (e) { return jsonError(e, 401); }
  try {
    let rows = await readCsv("data/works.csv");
    if (rows === null) rows = (await databaseWorks(client)).map(csvWork);
    const works = rows.map(fromCsvWork).sort((a, b) => a.title.localeCompare(b.title, "ja"));
    return Response.json({ works });
  } catch (e) { return jsonError(e, 500); }
}
export async function PATCH(request: Request) {
  try {
    await requireAdmin(request);
    const body = await request.json();
    if (!Number.isInteger(body.annict_id) || typeof body.visible !== "boolean" || typeof body.exclude_sequel !== "boolean" || !Array.isArray(body.tags)) throw new Error("入力内容を確認してください");
    let rows = await readCsv("data/works.csv");
    if (rows === null) throw new Error("先に「Annictから同期」を実行してCSVを作成してください");
    const index = rows.findIndex(row => Number(row.annict_id) === body.annict_id);
    if (index < 0) throw new Error("作品がCSVに見つかりません。Annictから再同期してください");
    rows[index] = { ...rows[index], visible: String(body.visible), exclude_sequel: String(body.exclude_sequel), tags: body.tags.filter((t: unknown) => typeof t === "string").join("|") };
    await writeCsv("data/works.csv", WORK_COLUMNS, rows, "Update work answers in CSV");
    return Response.json({ ok: true });
  } catch (e) { return jsonError(e, 400); }
}
