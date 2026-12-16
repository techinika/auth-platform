import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/session";
import { getCookieOptions, isTrustedMutationOrigin } from "@/lib/origins";
import { revokeUserSession } from "@/lib/sessions-store";
import { supabaseAdmin } from "@/supabase/supabase";

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isTrustedMutationOrigin(req)) {
    return NextResponse.json({ error: "Untrusted origin" }, { status: 403 });
  }

  try {
    const ctx = await getAuthenticatedContext(req);
    if (!ctx) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { id } = await params;
    const revoked = await revokeUserSession(id, ctx.user.id);
    if (!revoked) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    const isCurrent = ctx.sessionId === id;
    const res = NextResponse.json({
      revoked: true,
      signedOutCurrent: isCurrent,
    });

    if (isCurrent) {
      await supabaseAdmin.auth.admin.signOut(ctx.accessToken).catch(() => {});
      const clearOpts = getCookieOptions(req, 0);
      res.cookies.set("sb-access-token", "", clearOpts);
      res.cookies.set("sb-refresh-token", "", clearOpts);
      res.cookies.set("tk-session-id", "", clearOpts);
    }

    return res;
  } catch (err) {
    console.error("DELETE /api/user/sessions/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to revoke session" },
      { status: 500 },
    );
  }
}
