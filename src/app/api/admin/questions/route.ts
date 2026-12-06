import { jsonError, requireAdmin } from "@/lib/db";
export async function PUT(request: Request) {
  try {
    const client = await requireAdmin(request), { questions } = await request.json();
    if (!Array.isArray(questions) || questions.length !== 10 || questions.some((q: any) => !q.id || !q.label || !q.tag)) throw new Error("質問は10件必要です。文面とタグを入力してください");
    for (let i = 0; i < questions.length; i++) { const q = questions[i], { error } = await client.from("questions").upsert({ id: q.id, label: q.label, tag: q.tag, position: i + 1, enabled: true }); if (error) throw error; }
    return Response.json({ ok: true });
  } catch (e) { return jsonError(e, 400); }
}

