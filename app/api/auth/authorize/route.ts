import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/session";
import {
  APP_SCOPES,
  getAppByClientId,
  isRedirectAllowedForApp,
  isRedirectRegisteredByAnyApp,
  isTechinikaDomainApp,
  issueAuthCode,
} from "@/lib/apps-store";
import { getSafeRedirect } from "@/lib/redirect";
import { isTrustedMutationOrigin } from "@/lib/origins";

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
      requires_token: !isTechinikaDomainApp(app),
    },
    scopes: scopeDetails,
  });
}

export async function POST(req: Request) {
  if (!isTrustedMutationOrigin(req)) {
    return NextResponse.json({ error: "Untrusted origin" }, { status: 403 });
  }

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
    const codeChallenge =
      typeof body?.code_challenge === "string" ? body.code_challenge.trim() : null;
    const codeChallengeMethod =
      typeof body?.code_challenge_method === "string"
        ? body.code_challenge_method.trim()
        : null;

    if (
      codeChallengeMethod &&
      codeChallengeMethod !== "S256" &&
      codeChallengeMethod !== "plain"
    ) {
      return NextResponse.json(
        { error: "Unsupported code_challenge_method" },
        { status: 400 },
      );
    }

    let safeRedirect: string | null = null;
    let app = null;

    if (clientId) {
      app = await getAppByClientId(clientId);
      if (!app || !app.is_active) {
        return NextResponse.json(
          { error: "Unknown or inactive application" },
          { status: 400 },
        );
      }
      if (rawRedirect) {
        if (isRedirectAllowedForApp(rawRedirect, app)) {
          safeRedirect = rawRedirect;
        } else {
          safeRedirect = getSafeRedirect(rawRedirect, app.allowed_origins);
          // For external apps or when explicit redirect doesn't match app origins/URIs, reject
          if (safeRedirect && !isRedirectAllowedForApp(safeRedirect, app)) {
            const parsed = new URL(safeRedirect, "https://auth.techinika.com");
            if (!app.allowed_origins.includes(parsed.origin)) {
              safeRedirect = null;
            }
          }
        }
        if (!safeRedirect) {
          return NextResponse.json(
            { error: "Redirect URI is not authorized for this application" },
            { status: 400 },
          );
        }
      }
    } else if (rawRedirect) {
      safeRedirect = getSafeRedirect(rawRedirect);
      if (!safeRedirect && (await isRedirectRegisteredByAnyApp(rawRedirect))) {
        safeRedirect = rawRedirect;
      }
    }

    if (!safeRedirect) {
      return NextResponse.json({ redirectUrl: "/status" });
    }

    if (responseType === "code" && app) {
      const code = await issueAuthCode({
        userId: ctx.user.id,
        clientId: app.client_id,
        redirectUri: safeRedirect,
        codeChallenge,
        codeChallengeMethod: codeChallenge ? codeChallengeMethod || "S256" : null,
      });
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
