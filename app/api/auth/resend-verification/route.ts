import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/supabase/supabase";
import { checkRateLimit, rateLimitKey } from "@/lib/rate-limit";
import { getCanonicalBaseUrl, isTrustedMutationOrigin } from "@/lib/origins";
import { isValidEmail, normalizeEmail } from "@/lib/validation";
import { createEmailVerificationToken } from "@/lib/verification-token";
import { sendEmailVerificationEmail } from "@/lib/email";
import { getSafeRedirect } from "@/lib/redirect";

export async function POST(req: Request) {
  if (!isTrustedMutationOrigin(req)) {
    return NextResponse.json({ error: "Untrusted origin" }, { status: 403 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const normalizedEmail = normalizeEmail(body?.email);
    const safeRedirect = getSafeRedirect(body?.redirect);

    if (
      (await checkRateLimit(rateLimitKey(req, "resend-verify"), 5)) ||
      (normalizedEmail &&
        (await checkRateLimit(
          rateLimitKey(req, "resend-verify-acct", normalizedEmail),
          3,
        )))
    ) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    if (!isValidEmail(normalizedEmail)) {
      return NextResponse.json(
        { error: "Please provide a valid email address." },
        { status: 400 },
      );
    }

    const { data: author } = await supabaseAdmin
      .from("authors")
      .select("id, auth_user_id, name, email")
      .eq("email", normalizedEmail)
      .maybeSingle();

    if (author && process.env.NEXT_PUBLIC_COMMS_WORKER_URL) {
      const uid = String(
        (author as { auth_user_id?: string | null; id: string }).auth_user_id ||
          (author as { id: string }).id,
      );
      const token = createEmailVerificationToken(uid, normalizedEmail);
      const baseUrl = getCanonicalBaseUrl(req);
      const verifyUrl = new URL(`${baseUrl}/verify-email`);
      verifyUrl.searchParams.set("token", token);
      if (safeRedirect) verifyUrl.searchParams.set("redirect", safeRedirect);

      await sendEmailVerificationEmail({
        to: normalizedEmail,
        verifyLink: verifyUrl.toString(),
        name: (author as { name?: string | null }).name,
      }).catch((err) => {
        console.error("Resend verification error:", err);
      });
    }

    return NextResponse.json({
      message:
        "If an account exists for that email, a verification link has been sent.",
    });
  } catch (err) {
    console.error("Resend verification endpoint error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
