import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/session";
import { isTrustedMutationOrigin } from "@/lib/origins";
import { revokeOtherUserSessions } from "@/lib/sessions-store";
import { supabaseAdmin } from "@/supabase/supabase";

export async function POST(req: Request) {
  if (!isTrustedMutationOrigin(req)) {
    return NextResponse.json({ error: "Untrusted origin" }, { status: 403 });
  }

  try {
    const ctx = await getAuthenticatedContext(req);
    if (!ctx) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const revokedCount = await revokeOtherUserSessions(
      ctx.user.id,
      ctx.sessionId,
    );

    await supabaseAdmin.auth.admin
      .signOut(ctx.accessToken, "others")
      .catch(() => {});

    return NextResponse.json({
      revokedCount,
      message: "All other sessions have been signed out.",
    });
  } catch (err) {
    console.error("POST /api/user/sessions/revoke-others error:", err);
    return NextResponse.json(
      { error: "Failed to sign out other sessions" },
      { status: 500 },
    );
  }
}
