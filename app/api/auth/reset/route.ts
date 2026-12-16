import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/supabase/supabase";
import { sendPasswordResetEmail } from "@/lib/email";
import { isRateLimited, rateLimitKey } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    if (isRateLimited(rateLimitKey(req, "reset"))) {
      return NextResponse.json(
        { error: "Too many requests" },
        { status: 429 },
      );
    }

    const { email } = await req.json();

    if (!email) {
      return NextResponse.json({ error: "Email is required" }, { status: 400 });
    }

    const { data, error } = await supabaseAdmin.auth.admin.generateLink({
      type: "recovery",
      email,
      options: {
        redirectTo: `${process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"}/change-password`,
      },
    });

    if (error) {
      // Do not reveal whether the account exists — report success either way.
      console.error("Failed to generate recovery link:", error);
      return NextResponse.json({ message: "Password reset email sent" });
    }

    const resetLink = data?.properties?.action_link as string | undefined;
    if (!resetLink) {
      console.error("Recovery link missing for:", email);
      return NextResponse.json({ message: "Password reset email sent" });
    }

    try {
      await sendPasswordResetEmail({ to: email, resetLink });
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
