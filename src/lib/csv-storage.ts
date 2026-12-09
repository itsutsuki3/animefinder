import { runtimeEnv } from "@/lib/db";

export type CsvRow = Record<string, string>;
export const WORK_COLUMNS = ["annict_id","title","title_en","image_url","media","media_text","season_name","episodes_count","official_site_url","wikipedia_url","annict_status","synced_at","visible","exclude_sequel","tags"];
export const QUESTION_COLUMNS = ["id","label","tag","position","enabled"];

function config() {
  const token = runtimeEnv("GITHUB_TOKEN");
  const repository = runtimeEnv("GITHUB_REPOSITORY") || "itsutsuki3/animefinder";
  const branch = runtimeEnv("GITHUB_BRANCH") || "main";
  if (!token) throw new Error("GitHub CSV保存の設定がありません。CloudflareにGITHUB_TOKENを登録してください。");
  return { token, repository, branch };
}
function parseCsv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += ch;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows.filter(r => r.some(v => v.trim() !== ""));
}
function decode(content: string) {
  const bytes = Uint8Array.from(atob(content.replace(/\s/g, "")), c => c.charCodeAt(0));
  return new TextDecoder().decode(bytes).replace(/^\uFEFF/, "");
}
function encode(content: string) {
  const bytes = new TextEncoder().encode(content); let binary = "";
  bytes.forEach(b => { binary += String.fromCharCode(b); });
  return btoa(binary);
}
export function csvToRows(text: string): CsvRow[] {
  const parsed = parseCsv(text);
  if (!parsed.length) return [];
  const headers = parsed[0].map(h => h.trim());
  return parsed.slice(1).map(values => Object.fromEntries(headers.map((h, i) => [h, values[i] ?? ""])));
}
export function rowsToCsv(columns: string[], rows: CsvRow[]) {
  const esc = (v: unknown) => {
    const value = String(v ?? "");
    return /[",\r\n]/.test(value) ? '"' + value.replace(/"/g, '""') + '"' : value;
  };
  return "\uFEFF" + [columns, ...rows.map(row => columns.map(column => row[column] ?? ""))]
    .map(row => row.map(esc).join(",")).join("\r\n") + "\r\n";
}
export async function readCsv(path: string): Promise<CsvRow[] | null> {
  const { token, repository, branch } = config();
  const response = await fetch("https://api.github.com/repos/" + repository + "/contents/" + path.split("/").map(encodeURIComponent).join("/") + "?ref=" + encodeURIComponent(branch), {
    headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
    cache: "no-store"
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("GitHub CSV読み込みエラー (" + response.status + ")");
  const file = await response.json() as { content?: string; encoding?: string };
  if (file.encoding !== "base64" || !file.content) throw new Error(path + "を読み込めませんでした");
  return csvToRows(decode(file.content));
}
export async function writeCsv(path: string, columns: string[], rows: CsvRow[], message: string) {
  const { token, repository, branch } = config();
  const endpoint = "https://api.github.com/repos/" + repository + "/contents/" + path.split("/").map(encodeURIComponent).join("/");
  const headers = { Authorization: "Bearer " + token, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "Content-Type": "application/json" };
  const current = await fetch(endpoint + "?ref=" + encodeURIComponent(branch), { headers, cache: "no-store" });
  let sha: string | undefined;
  if (current.ok) sha = ((await current.json()) as { sha: string }).sha;
  else if (current.status !== 404) throw new Error("GitHub CSV確認エラー (" + current.status + ")");
  const response = await fetch(endpoint, {
    method: "PUT", headers,
    body: JSON.stringify({ message, content: encode(rowsToCsv(columns, rows)), branch, ...(sha ? { sha } : {}) })
  });
  if (!response.ok) {
    const detail = await response.json().catch(() => ({})) as { message?: string };
    throw new Error("GitHub CSV保存エラー (" + response.status + "): " + (detail.message || "設定を確認してください"));
  }
}
export function csvWork(row: Record<string, unknown>): CsvRow {
  return {
    annict_id: String(row.annict_id ?? ""), title: String(row.title ?? ""), title_en: String(row.title_en ?? ""),
    image_url: String(row.image_url ?? ""), media: String(row.media ?? ""), media_text: String(row.media_text ?? ""),
    season_name: String(row.season_name ?? ""), episodes_count: String(row.episodes_count ?? ""),
    official_site_url: String(row.official_site_url ?? ""), wikipedia_url: String(row.wikipedia_url ?? ""),
    annict_status: String(row.annict_status ?? ""), synced_at: String(row.synced_at ?? ""),
    visible: String(row.visible ?? true), exclude_sequel: String(row.exclude_sequel ?? false),
    tags: Array.isArray(row.tags) ? row.tags.join("|") : String(row.tags ?? "")
  };
}
export function csvQuestion(row: Record<string, unknown>): CsvRow {
  return { id: String(row.id ?? ""), label: String(row.label ?? ""), tag: String(row.tag ?? ""), position: String(row.position ?? ""), enabled: String(row.enabled ?? true) };
}
export function fromCsvWork(row: CsvRow) {
  return {
    annict_id: Number(row.annict_id), title: row.title, title_en: row.title_en || null, image_url: row.image_url || null,
    media: row.media || null, media_text: row.media_text || null, season_name: row.season_name || null,
    episodes_count: row.episodes_count ? Number(row.episodes_count) : null, official_site_url: row.official_site_url || null,
    wikipedia_url: row.wikipedia_url || null, annict_status: row.annict_status || null,
    visible: row.visible !== "false", exclude_sequel: row.exclude_sequel === "true",
    tags: row.tags ? row.tags.split("|").filter(Boolean) : []
  };
}
export function fromCsvQuestion(row: CsvRow) {
  return { id: row.id, label: row.label, tag: row.tag, position: Number(row.position) || 0, enabled: row.enabled !== "false" };
}
