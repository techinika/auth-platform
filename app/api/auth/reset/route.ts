import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/supabase/supabase";
import { sendPasswordResetEmail } from "@/lib/email";
import { checkRateLimit, rateLimitKey } from "@/lib/rate-limit";
import { getSafeRedirect } from "@/lib/redirect";
import { isValidEmail, normalizeEmail } from "@/lib/validation";
import { getCanonicalBaseUrl, isTrustedMutationOrigin } from "@/lib/origins";

export async function POST(req: Request) {
  if (!isTrustedMutationOrigin(req)) {
    return NextResponse.json({ error: "Untrusted origin" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const normalizedEmail = normalizeEmail(body?.email);
    const safeRedirect = getSafeRedirect(body?.redirect);

    if (
      (await checkRateLimit(rateLimitKey(req, "reset"))) ||
      (normalizedEmail &&
        (await checkRateLimit(rateLimitKey(req, "reset-acct", normalizedEmail), 5)))
    ) {
      return NextResponse.json(
        { error: "Too many requests" },
        { status: 429 },
      );
    }

    if (!isValidEmail(normalizedEmail)) {
      return NextResponse.json(
        { error: "A valid email address is required" },
        { status: 400 },
      );
    }

    const baseUrl = getCanonicalBaseUrl(req);
    const redirectTo = safeRedirect
      ? `${baseUrl}/change-password?redirect=${encodeURIComponent(safeRedirect)}`
      : `${baseUrl}/change-password`;

    const { data, error } = await supabaseAdmin.auth.admin.generateLink({
      type: "recovery",
      email: normalizedEmail,
      options: {
        redirectTo,
      },
    });

    if (error) {
      console.error("Failed to generate recovery link:", error);
      return NextResponse.json({ message: "Password reset email sent" });
    }

    const resetLink = data?.properties?.action_link as string | undefined;
    if (!resetLink) {
      console.error("Recovery link missing for:", normalizedEmail);
      return NextResponse.json({ message: "Password reset email sent" });
    }

    try {
      await sendPasswordResetEmail({ to: normalizedEmail, resetLink });
    } catch (emailError) {
      console.error("Failed to send password reset email:", emailError);
      return NextResponse.json(
        { error: "Failed to send reset email" },
        { status: 500 },
      );
    }

    return NextResponse.json({ message: "Password reset email sent" });
  } catch (err) {
    console.error("Password reset error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
