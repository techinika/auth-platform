import { NextResponse } from "next/server";
import supabase, { createAuthClient, supabaseAdmin } from "@/supabase/supabase";
import { checkRateLimit, rateLimitKey } from "@/lib/rate-limit";
import { validatePasswordStrength } from "@/lib/validation";
import { getCookieOptions, isTrustedMutationOrigin } from "@/lib/origins";
import {
  createUserSession,
  revokeAllUserSessions,
} from "@/lib/sessions-store";

export async function POST(req: Request) {
  if (await checkRateLimit(rateLimitKey(req, "change-password"))) {
    return NextResponse.json(
      { error: "Too many attempts. Please try again later." },
      { status: 429 },
    );
  }

  if (!isTrustedMutationOrigin(req)) {
    return NextResponse.json({ error: "Untrusted origin" }, { status: 403 });
  }

  const body = await req.json();
  const isRecoveryFlow = Boolean(typeof body?.access_token === "string" && body.access_token);
  const accessToken =
    (typeof body?.access_token === "string" && body.access_token) ||
    req.headers.get("Authorization")?.replace("Bearer ", "") ||
    req.headers.get("cookie")?.match(/sb-access-token=([^;]+)/)?.[1] ||
    "";
  const refreshToken =
    (typeof body?.refresh_token === "string" && body.refresh_token) ||
    req.headers.get("cookie")?.match(/sb-refresh-token=([^;]+)/)?.[1] ||
    "";
  const newPassword = body?.newPassword;

  if (!accessToken || !refreshToken) {
    return NextResponse.json(
      { error: "Missing reset tokens or active session" },
      { status: 400 },
    );
  }

  const passwordError = validatePasswordStrength(newPassword);
  if (passwordError) {
    return NextResponse.json({ error: passwordError }, { status: 400 });
  }

  const authClient = createAuthClient();

  const { error: sessionError } = await authClient.auth.setSession({
    access_token: accessToken,
    refresh_token: refreshToken,
  });

  if (sessionError) {
    return NextResponse.json({ error: sessionError.message }, { status: 400 });
  }

  const { data: userData } = await supabase.auth.getUser(accessToken);
  const targetUser = userData?.user || null;

  const { error } = await authClient.auth.updateUser({
    password: newPassword,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  // Invalidate all prior tracked device sessions & upstream refresh tokens
  if (targetUser?.id) {
    await revokeAllUserSessions(targetUser.id);
  }
  await supabaseAdmin.auth.admin
    .signOut(accessToken, "global")
    .catch(() => {});

  const response = NextResponse.json({
    message: "Password updated successfully. Other active sessions were signed out.",
  });

  if (!isRecoveryFlow && targetUser?.email) {
    const { data: freshLogin } = await supabase.auth.signInWithPassword({
      email: targetUser.email,
      password: newPassword,
    });
    if (freshLogin?.session) {
      const cookieOpts = getCookieOptions(req, 60 * 60 * 24 * 7);
      const tracked = await createUserSession({ userId: targetUser.id, req });
      response.cookies.set("sb-access-token", freshLogin.session.access_token, cookieOpts);
      response.cookies.set("sb-refresh-token", freshLogin.session.refresh_token, cookieOpts);
      response.cookies.set("tk-session-id", tracked.id, cookieOpts);
      return response;
    }
  }

  const clearOpts = getCookieOptions(req, 0);
  response.cookies.set("sb-access-token", "", clearOpts);
  response.cookies.set("sb-refresh-token", "", clearOpts);
  response.cookies.set("tk-session-id", "", clearOpts);
  return response;
}
