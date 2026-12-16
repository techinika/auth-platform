import { NextResponse } from "next/server";
import { getCorsHeadersAsync, isTechinikaHostname } from "@/lib/origins";
import { getAuthenticatedContext } from "@/lib/session";
import {
  filterAuthorByScopes,
  getAppByClientId,
  isTechinikaDomainApp,
  touchAppLastUsed,
} from "@/lib/apps-store";

function isTechinikaOriginHeader(origin: string | null): boolean {
  if (!origin) return false;
  try {
    const parsed = new URL(origin);
    return (
      (parsed.protocol === "https:" ||
        (process.env.NODE_ENV !== "production" && parsed.protocol === "http:")) &&
      isTechinikaHostname(parsed.hostname)
    );
  } catch {
    return false;
  }
}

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
  const origin = req.headers.get("origin");
  const corsHeaders = await getCorsHeadersAsync(req, "GET, OPTIONS", clientId);

  if (!clientId) {
    if (!isTechinikaOriginHeader(origin)) {
      return NextResponse.json(
        { error: "client_id is required for external origins" },
        { status: 400, headers: corsHeaders },
      );
    }

    const ctx = await getAuthenticatedContext(req);
    if (!ctx) {
      return NextResponse.json(
        { authenticated: false, user: null },
        { status: 401, headers: corsHeaders },
      );
    }

    const defaultScopes = ["profile:basic", "profile:email"];
    const scopedUser = filterAuthorByScopes(
      ctx.author,
      ctx.user.email,
      ctx.user.id,
      defaultScopes,
    );

    return NextResponse.json(
      {
        authenticated: true,
        token_required: false,
        app: {
          name: "Techinika Domain SSO",
          client_id: null,
          allowed_scopes: defaultScopes,
        },
        user: scopedUser,
      },
      { headers: corsHeaders },
    );
  }

  const app = await getAppByClientId(clientId);
  if (!app || !app.is_active) {
    return NextResponse.json(
      { error: "Unknown or inactive application" },
      { status: 404, headers: corsHeaders },
    );
  }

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

  await touchAppLastUsed(app.id);

  const scopedUser = filterAuthorByScopes(
    ctx.author,
    ctx.user.email,
    ctx.user.id,
    app.allowed_scopes,
  );

  return NextResponse.json(
    {
      authenticated: true,
      token_required: !isTechinikaDomainApp(app),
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
