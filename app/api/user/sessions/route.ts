import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/session";
import { listActiveUserSessions, toPublicSession } from "@/lib/sessions-store";

export async function GET(req: Request) {
  try {
    const ctx = await getAuthenticatedContext(req);
    if (!ctx) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const rows = await listActiveUserSessions(ctx.user.id);
    return NextResponse.json({
      sessions: rows.map((s) => toPublicSession(s, ctx.sessionId)),
      currentSessionId: ctx.sessionId,
    });
  } catch (err) {
    console.error("GET /api/user/sessions error:", err);
    return NextResponse.json(
      { error: "Failed to load active sessions" },
      { status: 500 },
    );
  }
}
