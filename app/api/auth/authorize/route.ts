import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/session";
import {
  APP_SCOPES,
  getAppByClientId,
  isRedirectRegisteredByAnyApp,
  issueAuthCode,
} from "@/lib/apps-store";
import { getSafeRedirect } from "@/lib/redirect";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const clientId = url.searchParams.get("client_id") || "";
  if (!clientId) {
    return NextResponse.json({ app: null, scopes: [] });
  }

  const app = await getAppByClientId(clientId);
  if (!app || !app.is_active) {
    return NextResponse.json({ error: "Application not found" }, { status: 404 });
  }

  const scopeDetails = APP_SCOPES.filter((s) => app.allowed_scopes.includes(s.id));
  return NextResponse.json({
    app: {
      name: app.name,
      description: app.description,
      app_url: app.app_url,
      client_id: app.client_id,
      allowed_origins: app.allowed_origins,
      redirect_uris: app.redirect_uris,
      allowed_scopes: app.allowed_scopes,
    },
    scopes: scopeDetails,
  });
}

export async function POST(req: Request) {
  try {
    const ctx = await getAuthenticatedContext(req);
    if (!ctx) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const body = await req.json();
    const rawRedirect = typeof body?.redirect === "string" ? body.redirect : "";
    const clientId = typeof body?.client_id === "string" ? body.client_id : "";
    const responseType =
      typeof body?.response_type === "string" ? body.response_type : "";

    let extraOrigins: string[] = [];
    let app = null;
    if (clientId) {
      app = await getAppByClientId(clientId);
      if (!app || !app.is_active) {
        return NextResponse.json(
          { error: "Unknown or inactive application" },
          { status: 400 },
        );
      }
      extraOrigins = app.allowed_origins;
    }

    let safeRedirect = getSafeRedirect(rawRedirect, extraOrigins);
    if (!safeRedirect && rawRedirect && (await isRedirectRegisteredByAnyApp(rawRedirect))) {
      safeRedirect = rawRedirect;
    }

    if (!safeRedirect) {
      return NextResponse.json({ redirectUrl: "/status" });
    }

    if (responseType === "code" && app) {
      const code = issueAuthCode(ctx.user.id, app.client_id);
      const target = new URL(safeRedirect);
      target.searchParams.set("code", code);
      return NextResponse.json({ redirectUrl: target.toString() });
    }

    return NextResponse.json({ redirectUrl: safeRedirect });
  } catch (err) {
    console.error("POST /api/auth/authorize error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
