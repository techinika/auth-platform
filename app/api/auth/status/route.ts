import { NextResponse } from "next/server";
import { getCookieOptions, getCorsHeadersAsync } from "@/lib/origins";
import { getAuthenticatedContext } from "@/lib/session";
import { isAuthorAdmin } from "@/lib/authors";
import { filterAuthorByScopes, getAppByClientId } from "@/lib/apps-store";

export async function OPTIONS(req: Request) {
  const url = new URL(req.url);
  const clientId =
    url.searchParams.get("client_id") || req.headers.get("X-Client-Id");
  return new NextResponse(null, {
    status: 204,
    headers: await getCorsHeadersAsync(req, "GET, OPTIONS", clientId),
  });
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const clientId =
    url.searchParams.get("client_id") || req.headers.get("X-Client-Id");
  const corsHeaders = await getCorsHeadersAsync(req, "GET, OPTIONS", clientId);

  try {
    const ctx = await getAuthenticatedContext(req);
    if (!ctx) {
      return NextResponse.json(
        {
          authenticated: false,
          user: null,
          role: null,
        },
        { headers: corsHeaders },
      );
    }

    const author = ctx.author;
    const role = author?.role || "reader";
    const profilePicture =
      author?.image_ref?.url || author?.image_url || null;

    let scopedUser: Record<string, unknown> | undefined;
    if (clientId) {
      const app = await getAppByClientId(clientId);
      if (app && app.is_active) {
        scopedUser = filterAuthorByScopes(
          author,
          ctx.user.email,
          ctx.user.id,
          app.allowed_scopes,
        );
      }
    }

    const response = NextResponse.json(
      {
        authenticated: true,
        user: ctx.user,
        email: author?.email || ctx.user.email || null,
        username: author?.username || null,
        role,
        isAdmin: isAuthorAdmin(author),
        isActive: author?.active ?? true,
        name: author?.name || null,
        profilePicture,
        ...(scopedUser ? { scopedUser } : {}),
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
    console.error("Status endpoint error:", err);
    return NextResponse.json(
      { authenticated: false, user: null, role: null },
      { status: 500, headers: corsHeaders },
    );
  }
}
