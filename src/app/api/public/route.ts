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
    let works;
    if (workRows !== null) works = workRows.map(fromCsvWork).filter(w => w.visible);
    else {
      const result = await client.from("works").select("annict_id,title,title_en,image_url,media,media_text,season_name,episodes_count,official_site_url,wikipedia_url,annict_status,manual_settings!inner(visible,exclude_sequel,tags)").eq("manual_settings.visible", true);
      if (result.error) throw result.error;
      works = (result.data ?? []).map((w: any) => {
        const setting = Array.isArray(w.manual_settings) ? w.manual_settings[0] : w.manual_settings;
        return { ...w, ...setting, manual_settings: undefined };
      });
    }
    let questions;
    if (questionRows !== null) questions = questionRows.map(fromCsvQuestion).filter(q => q.enabled).sort((a, b) => a.position - b.position);
    else {
      const result = await client.from("questions").select("id,label,tag,position,enabled").eq("enabled", true).order("position");
      if (result.error) throw result.error;
      questions = result.data ?? [];
    }
    return Response.json({ works, questions });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "読み込みに失敗しました" }, { status: 500 });
  }
}
