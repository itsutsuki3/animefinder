import { jsonError, requireAdmin } from "@/lib/db";
import { csvQuestion, readCsv, QUESTION_COLUMNS, writeCsv } from "@/lib/csv-storage";
export async function PUT(request: Request) {
  try {
    await requireAdmin(request);
    const { questions } = await request.json();
    if (!Array.isArray(questions) || questions.length !== 10 || questions.some((q: any) => !q.id || !q.label || !q.tag)) throw new Error("質問は10件必要です。文面とタグを入力してください");
    await writeCsv("data/questions.csv", QUESTION_COLUMNS, questions.map((q: any, i: number) => csvQuestion({ ...q, position: i + 1, enabled: true })), "Update recommendation questions CSV");
    return Response.json({ ok: true });
  } catch (e) { return jsonError(e, 400); }
}
