import { NextResponse } from "next/server";
import { getCookieOptions, getCorsHeadersAsync } from "@/lib/origins";
import { getAuthenticatedContext } from "@/lib/session";
import { isAuthorAdmin } from "@/lib/authors";

export async function OPTIONS(req: Request) {
  return new NextResponse(null, {
    status: 204,
    headers: await getCorsHeadersAsync(req, "GET, OPTIONS"),
  });
}

export async function GET(req: Request) {
  const corsHeaders = await getCorsHeadersAsync(req, "GET, OPTIONS");

  try {
    const ctx = await getAuthenticatedContext(req);
    if (!ctx) {
      return NextResponse.json(
        { error: "Not authenticated" },
        { status: 401, headers: corsHeaders },
      );
    }

    const response = NextResponse.json(
      {
        user: ctx.user,
        author: ctx.author,
        isAdmin: isAuthorAdmin(ctx.author),
      },
      { headers: corsHeaders },
    );

    if (ctx.refreshedSession || ctx.newSessionId) {
      const cookieOpts = getCookieOptions(req, 60 * 60 * 24 * 7);
      if (ctx.refreshedSession) {
        response.cookies.set(
          "sb-access-token",
          ctx.refreshedSession.access_token,
          cookieOpts,
        );
        response.cookies.set(
          "sb-refresh-token",
          ctx.refreshedSession.refresh_token,
          cookieOpts,
        );
      }
      if (ctx.newSessionId) {
        response.cookies.set("tk-session-id", ctx.newSessionId, cookieOpts);
      }
    }

    return response;
  } catch (err) {
    console.error("me endpoint error:", err);
    return NextResponse.json(
      { error: "Server error" },
      { status: 500, headers: corsHeaders },
    );
  }
}
