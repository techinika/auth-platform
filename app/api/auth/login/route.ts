import supabase, { supabaseAdmin } from "@/supabase/supabase";
import { NextResponse } from "next/server";
import { checkRateLimit, rateLimitKey } from "@/lib/rate-limit";
import { getCookieOptions, isTrustedMutationOrigin } from "@/lib/origins";
import { isValidEmail, normalizeEmail } from "@/lib/validation";
import { findAuthorByAuthUserId } from "@/lib/authors";
import { createUserSession } from "@/lib/sessions-store";

export async function POST(req: Request) {
  if (!isTrustedMutationOrigin(req)) {
    return NextResponse.json({ error: "Untrusted origin" }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const normalizedEmail = normalizeEmail(body?.email);
  const password = typeof body?.password === "string" ? body.password : "";

  if (
    (await checkRateLimit(rateLimitKey(req, "login"))) ||
    (normalizedEmail &&
      (await checkRateLimit(rateLimitKey(req, "login-acct", normalizedEmail), 6)))
  ) {
    return NextResponse.json(
      { error: "Too many attempts. Please try again later." },
      { status: 429 },
    );
  }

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

  if (error || !data?.user) {
    const isUnconfirmed = Boolean(
      error?.message?.toLowerCase().includes("not confirmed"),
    );
    return NextResponse.json(
      {
        error: isUnconfirmed
          ? "Please verify your email address before signing in."
          : "Invalid email or password.",
        requiresEmailVerification: isUnconfirmed,
      },
      { status: 401 },
    );
  }

  const verifiedEmail =
    (data.user as { email_confirmed_at?: string | null }).email_confirmed_at &&
    data.user.email
      ? data.user.email
      : null;
  const { author } = await findAuthorByAuthUserId(data.user.id, verifiedEmail);
  if (author && author.active === false) {
    if (data.session?.access_token) {
      await supabaseAdmin.auth.admin
        .signOut(data.session.access_token)
        .catch(() => {});
    }
    return NextResponse.json(
      { error: "This account is currently inactive. Please contact Techinika support." },
      { status: 403 },
    );
  }

  const response = NextResponse.json({ user: data.user, authenticated: true });
  if (data.session) {
    const cookieOpts = getCookieOptions(req, 60 * 60 * 24 * 7);
    const trackedSession = await createUserSession({
      userId: data.user.id,
      req,
    });
    response.cookies.set("sb-access-token", data.session.access_token, cookieOpts);
    response.cookies.set("sb-refresh-token", data.session.refresh_token, cookieOpts);
    response.cookies.set("tk-session-id", trackedSession.id, cookieOpts);
  }

  return response;
}
