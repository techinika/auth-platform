import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/supabase/supabase";
import { sendPasswordResetEmail } from "@/lib/email";
import { isRateLimited, rateLimitKey } from "@/lib/rate-limit";
import { getSafeRedirect } from "@/lib/redirect";
import { isValidEmail, normalizeEmail } from "@/lib/validation";

export async function POST(req: Request) {
  try {
    if (isRateLimited(rateLimitKey(req, "reset"))) {
      return NextResponse.json(
        { error: "Too many requests" },
        { status: 429 },
      );
    }

    const body = await req.json();
    const normalizedEmail = normalizeEmail(body?.email);
    const safeRedirect = getSafeRedirect(body?.redirect);

    if (!isValidEmail(normalizedEmail)) {
      return NextResponse.json(
        { error: "A valid email address is required" },
        { status: 400 },
      );
    }

    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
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
      // Do not reveal whether the account exists — report success either way.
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
