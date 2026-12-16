import { NextResponse } from "next/server";
import { createAuthClient } from "@/supabase/supabase";
import { isRateLimited, rateLimitKey } from "@/lib/rate-limit";
import { validatePasswordStrength } from "@/lib/validation";
import { isTrustedMutationOrigin } from "@/lib/origins";

export async function POST(req: Request) {
  if (isRateLimited(rateLimitKey(req, "change-password"))) {
    return NextResponse.json(
      { error: "Too many attempts. Please try again later." },
      { status: 429 },
    );
  }

  if (!isTrustedMutationOrigin(req)) {
    return NextResponse.json({ error: "Untrusted origin" }, { status: 403 });
  }

  const body = await req.json();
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

  const supabase = createAuthClient();

  const { error: sessionError } = await supabase.auth.setSession({
    access_token: accessToken,
    refresh_token: refreshToken,
  });

  if (sessionError) {
    return NextResponse.json({ error: sessionError.message }, { status: 400 });
  }

  const { error } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({
    message: "Password updated successfully",
  });
}
