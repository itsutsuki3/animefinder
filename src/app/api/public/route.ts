import { db } from "@/lib/db";
import { fromCsvQuestion, fromCsvWork, readCsv } from "@/lib/csv-storage";

export async function GET() {
  try {
    const [workRows, questionRows] = await Promise.all([readCsv("data/works.csv"), readCsv("data/questions.csv")]);
    if (workRows !== null && questionRows !== null) {
      return Response.json({
        works: workRows.map(fromCsvWork).filter(w => w.visible),
        questions: questionRows.map(fromCsvQuestion).filter(q => q.enabled).sort((a, b) => a.position - b.position)
      });
    }
    const client = db();
    const [{ data: works, error: wError }, { data: questions, error: qError }] = await Promise.all([
      workRows === null
        ? client.from("works").select("annict_id,title,title_en,image_url,media,media_text,season_name,episodes_count,official_site_url,wikipedia_url,annict_status,manual_settings!inner(visible,exclude_sequel,tags)").eq("manual_settings.visible", true)
        : Promise.resolve({ data: workRows.map(fromCsvWork).filter(w => w.visible), error: null }),
      questionRows === null
        ? client.from("questions").select("id,label,tag,position,enabled").eq("enabled", true).order("position")
        : Promise.resolve({ data: questionRows.map(fromCsvQuestion).filter(q => q.enabled), error: null })
    ]);
    if (wError) throw wError;
    if (qError) throw qError;
    const mapped = (works ?? []).map((w: any) => {
      const setting = Array.isArray(w.manual_settings) ? w.manual_settings[0] : w.manual_settings;
      return { ...w, ...setting, manual_settings: undefined };
    });
    return Response.json({ works: mapped, questions: questions ?? [] });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "読み込みに失敗しました" }, { status: 500 });
  }
}
