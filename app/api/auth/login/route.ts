import supabase from "@/supabase/supabase";
import { NextResponse } from "next/server";
import { isRateLimited, rateLimitKey } from "@/lib/rate-limit";
import { getCookieOptions } from "@/lib/origins";
import { isValidEmail, normalizeEmail } from "@/lib/validation";

export async function POST(req: Request) {
  if (isRateLimited(rateLimitKey(req, "login"))) {
    return NextResponse.json(
      { error: "Too many attempts. Please try again later." },
      { status: 429 },
    );
  }

  const body = await req.json();
  const normalizedEmail = normalizeEmail(body?.email);
  const password = typeof body?.password === "string" ? body.password : "";

  if (!isValidEmail(normalizedEmail) || !password) {
    return NextResponse.json(
      { error: "Please provide a valid email and password." },
      { status: 400 },
    );
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: normalizedEmail,
    password,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 401 });
  }

  const response = NextResponse.json({ user: data.user, authenticated: true });
  if (data.session) {
    const cookieOpts = getCookieOptions(req, 60 * 60 * 24 * 7);
    response.cookies.set("sb-access-token", data.session.access_token, cookieOpts);
    response.cookies.set("sb-refresh-token", data.session.refresh_token, cookieOpts);
  }

  return response;
}
