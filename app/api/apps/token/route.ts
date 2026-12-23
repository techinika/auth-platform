import { NextResponse } from "next/server";
import supabase from "@/supabase/supabase";
import { findAuthorByAuthUserId } from "@/lib/authors";
import {
  consumeAuthCode,
  filterAuthorByScopes,
  getAppByClientId,
  touchAppLastUsed,
  verifyAppSecret,
} from "@/lib/apps-store";
import { checkRateLimit, rateLimitKey } from "@/lib/rate-limit";

function extractClientCredentials(
  req: Request,
  body: Record<string, unknown>,
): { clientId: string; clientSecret: string } {
  const authHeader = req.headers.get("Authorization") || "";
  if (authHeader.startsWith("Basic ")) {
    try {
      const decoded = Buffer.from(authHeader.slice(6), "base64").toString("utf8");
      const sep = decoded.indexOf(":");
      if (sep !== -1) {
        return {
          clientId: decoded.slice(0, sep),
          clientSecret: decoded.slice(sep + 1),
        };
      }
    } catch {
      // ignore malformed Basic header
    }
  }

  return {
    clientId:
      req.headers.get("X-Client-Id") ||
      (typeof body.client_id === "string" ? body.client_id : ""),
    clientSecret:
      req.headers.get("X-Client-Secret") ||
      (typeof body.client_secret === "string" ? body.client_secret : ""),
  };
}

export async function POST(req: Request) {
  if (await checkRateLimit(rateLimitKey(req, "apps-token"), 30)) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const { clientId, clientSecret } = extractClientCredentials(req, body);

    if (!clientId || !clientSecret) {
      return NextResponse.json(
        { error: "Missing client_id or client_secret" },
        { status: 401 },
      );
    }

    const app = await getAppByClientId(clientId);
    if (!app || !app.is_active) {
      return NextResponse.json(
        { error: "Unknown or inactive application" },
        { status: 401 },
      );
    }

    if (!verifyAppSecret(app, clientSecret)) {
      return NextResponse.json(
        { error: "Invalid client credentials" },
        { status: 401 },
      );
    }

    const code = typeof body.code === "string" ? body.code.trim() : "";
    const accessToken =
      typeof body.access_token === "string" ? body.access_token.trim() : "";
    const redirectUri =
      typeof body.redirect_uri === "string" ? body.redirect_uri.trim() : null;
    const codeVerifier =
      typeof body.code_verifier === "string" ? body.code_verifier.trim() : null;

    let userId: string | null = null;
    let userEmail: string | undefined;

    if (code) {
      const consumed = await consumeAuthCode({
        code,
        clientId: app.client_id,
        redirectUri,
        codeVerifier,
      });
      if (!consumed) {
        return NextResponse.json(
          { error: "Invalid or expired authorization code" },
          { status: 400 },
        );
      }
      userId = consumed.userId;
    } else if (accessToken) {
      const { data, error } = await supabase.auth.getUser(accessToken);
      if (error || !data?.user) {
        return NextResponse.json(
          { error: "Invalid or expired user access token" },
          { status: 401 },
        );
      }
      userId = data.user.id;
      userEmail = (data.user as { email_confirmed_at?: string | null })
        .email_confirmed_at
        ? data.user.email
        : undefined;
    } else {
      return NextResponse.json(
        { error: "Provide either code or access_token" },
        { status: 400 },
      );
    }

    const { author } = await findAuthorByAuthUserId(userId, userEmail);
    if (author && author.active === false) {
      return NextResponse.json(
        { error: "Account is inactive" },
        { status: 403 },
      );
    }

    await touchAppLastUsed(app.id);

    const scopedUser = filterAuthorByScopes(
      author,
      userEmail,
      userId,
      app.allowed_scopes,
    );

    return NextResponse.json({
      authenticated: true,
      app: {
        id: app.id,
        name: app.name,
        client_id: app.client_id,
        allowed_scopes: app.allowed_scopes,
      },
      user: scopedUser,
    });
  } catch (err) {
    console.error("POST /api/apps/token error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
