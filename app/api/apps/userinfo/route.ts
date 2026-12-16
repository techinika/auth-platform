import { NextResponse } from "next/server";
import { getCorsHeadersAsync } from "@/lib/origins";
import { getAuthenticatedContext } from "@/lib/session";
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

  if (!clientId) {
    return NextResponse.json(
      { error: "client_id is required" },
      { status: 400, headers: corsHeaders },
    );
  }

  const app = await getAppByClientId(clientId);
  if (!app || !app.is_active) {
    return NextResponse.json(
      { error: "Unknown or inactive application" },
      { status: 404, headers: corsHeaders },
    );
  }

  const origin = req.headers.get("origin");
  if (origin && !corsHeaders["Access-Control-Allow-Origin"]) {
    return NextResponse.json(
      { error: "Origin not allowed for this application" },
      { status: 403, headers: corsHeaders },
    );
  }

  const ctx = await getAuthenticatedContext(req);
  if (!ctx) {
    return NextResponse.json(
      { authenticated: false, user: null },
      { status: 401, headers: corsHeaders },
    );
  }

  const scopedUser = filterAuthorByScopes(
    ctx.author,
    ctx.user.email,
    ctx.user.id,
    app.allowed_scopes,
  );

  return NextResponse.json(
    {
      authenticated: true,
      app: {
        name: app.name,
        client_id: app.client_id,
        allowed_scopes: app.allowed_scopes,
      },
      user: scopedUser,
    },
    { headers: corsHeaders },
  );
}
