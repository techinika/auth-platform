import { NextResponse } from "next/server";
import { supabaseAdmin, isSupabaseConfigured } from "@/supabase/supabase";
import { isTrustedMutationOrigin } from "@/lib/origins";
import { checkRateLimit, rateLimitKey } from "@/lib/rate-limit";
import { verifyEmailVerificationToken } from "@/lib/verification-token";

export async function POST(req: Request) {
  if (!isTrustedMutationOrigin(req)) {
    return NextResponse.json({ error: "Untrusted origin" }, { status: 403 });
  }

  if (await checkRateLimit(rateLimitKey(req, "verify-email"), 15)) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const token = typeof body?.token === "string" ? body.token.trim() : "";
    const verified = verifyEmailVerificationToken(token);
    if (!verified) {
      return NextResponse.json(
        { error: "Verification link is invalid or has expired." },
        { status: 400 },
      );
    }

    if (isSupabaseConfigured) {
      const { error } = await supabaseAdmin.auth.admin.updateUserById(
        verified.userId,
        { email_confirm: true },
      );
      if (error) {
        return NextResponse.json(
          { error: error.message || "Could not verify email." },
          { status: 400 },
        );
      }
    }

    return NextResponse.json({
      verified: true,
      email: verified.email,
    });
  } catch (err) {
    console.error("Verify email error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
