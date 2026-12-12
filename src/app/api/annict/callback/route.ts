import { db, runtimeEnv } from "@/lib/db";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code"), state = request.nextUrl.searchParams.get("state"), cookieState = (await cookies()).get("annict_oauth_state")?.value;
  if (!code || !state || !cookieState || state !== cookieState) return NextResponse.redirect(new URL("/animefinder/?annict=state_error", request.url));
  try {
    const form = new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: runtimeEnv("ANNICT_REDIRECT_URI") ?? "", client_id: runtimeEnv("ANNICT_CLIENT_ID") ?? "", client_secret: runtimeEnv("ANNICT_CLIENT_SECRET") ?? "" });
    const response = await fetch("https://api.annict.com/oauth/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: form, cache: "no-store" }); if (!response.ok) throw new Error("token exchange failed");
    const token = await response.json(), client = db();
    const { error } = await client.from("app_settings").upsert({ key: "annict_oauth", value: { access_token: token.access_token, token_type: token.token_type, expires_at: token.expires_in ? Date.now() + token.expires_in * 1000 : null } }); if (error) throw error;
    const result = NextResponse.redirect(new URL("/animefinder/?annict=connected", request.url)); result.cookies.delete("annict_oauth_state"); return result;
  } catch { return NextResponse.redirect(new URL("/animefinder/?annict=error", request.url)); }
}
