import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/session";
import { isAuthorAdmin } from "@/lib/authors";
import { isTrustedMutationOrigin } from "@/lib/origins";
import {
  APP_SCOPES,
  VALID_SCOPE_IDS,
  createAppRecord,
  listAllApps,
  toPublicApp,
  toPublicLauncherApp,
  type AppScopeId,
} from "@/lib/apps-store";

function parseOriginsList(raw: unknown): { origins: string[]; invalid: string[] } {
  const items = Array.isArray(raw)
    ? raw
    : typeof raw === "string"
      ? raw.split(/[\n,]/)
      : [];
  const origins: string[] = [];
  const invalid: string[] = [];

  for (const item of items) {
    const trimmed = String(item || "").trim();
    if (!trimmed) continue;
    try {
      const url = new URL(trimmed);
      if (url.protocol !== "http:" && url.protocol !== "https:") {
        invalid.push(trimmed);
      } else if (!origins.includes(url.origin)) {
        origins.push(url.origin);
      }
    } catch {
      invalid.push(trimmed);
    }
  }
  return { origins, invalid };
}

function parseRedirectUrisList(raw: unknown): { uris: string[]; invalid: string[] } {
  const items = Array.isArray(raw)
    ? raw
    : typeof raw === "string"
      ? raw.split(/[\n,]/)
      : [];
  const uris: string[] = [];
  const invalid: string[] = [];

  for (const item of items) {
    const trimmed = String(item || "").trim();
    if (!trimmed) continue;
    try {
      const url = new URL(trimmed);
      if (url.protocol !== "http:" && url.protocol !== "https:") {
        invalid.push(trimmed);
      } else if (!uris.includes(url.toString())) {
        uris.push(url.toString());
      }
    } catch {
      invalid.push(trimmed);
    }
  }
  return { uris, invalid };
}

export async function GET(req: Request) {
  try {
    const ctx = await getAuthenticatedContext(req);
    if (!ctx) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const apps = await listAllApps();
    const isAdmin = isAuthorAdmin(ctx.author);

    const visibleApps = isAdmin
      ? apps.map((app) => ({
          ...toPublicApp(app),
          can_manage: true,
        }))
      : apps
          .filter((app) => app.is_active)
          .map((app) => ({
            ...toPublicLauncherApp(app),
            can_manage: false,
          }));

    return NextResponse.json({
      apps: visibleApps,
      scopes: APP_SCOPES,
      isAdmin,
    });
  } catch (err) {
    console.error("GET /api/apps error:", err);
    return NextResponse.json({ error: "Failed to load apps" }, { status: 500 });
  }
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
    if (!isAuthorAdmin(ctx.author)) {
      return NextResponse.json(
        { error: "Administrator access required" },
        { status: 403 },
      );
    }

    const body = await req.json();
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const description =
      typeof body?.description === "string" ? body.description.trim() : null;
    const rawAppUrl = typeof body?.app_url === "string" ? body.app_url.trim() : "";

    if (!name || name.length > 80) {
      return NextResponse.json(
        { error: "App name is required (max 80 characters)." },
        { status: 400 },
      );
    }

    let appUrl = "";
    try {
      const parsed = new URL(rawAppUrl);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        throw new Error("Invalid protocol");
      }
      appUrl = parsed.toString();
    } catch {
      return NextResponse.json(
        { error: "App URL must be a valid http(s) URL." },
        { status: 400 },
      );
    }

    const { origins, invalid: invalidOrigins } = parseOriginsList(
      body?.allowed_origins,
    );
    if (invalidOrigins.length > 0) {
      return NextResponse.json(
        { error: `Invalid allowed origin: ${invalidOrigins[0]}` },
        { status: 400 },
      );
    }

    const appOrigin = new URL(appUrl).origin;
    if (!origins.includes(appOrigin)) {
      origins.unshift(appOrigin);
    }

    const { uris: redirectUris, invalid: invalidUris } = parseRedirectUrisList(
      body?.redirect_uris,
    );
    if (invalidUris.length > 0) {
      return NextResponse.json(
        { error: `Invalid redirect URI: ${invalidUris[0]}` },
        { status: 400 },
      );
    }
    if (redirectUris.length === 0) {
      redirectUris.push(appUrl);
    }

    const requestedScopes: AppScopeId[] = Array.isArray(body?.allowed_scopes)
      ? body.allowed_scopes.filter(
          (s: unknown): s is AppScopeId =>
            typeof s === "string" && VALID_SCOPE_IDS.has(s),
        )
      : ["profile:basic"];

    if (requestedScopes.length === 0) {
      requestedScopes.push("profile:basic");
    }

    const ownerId = ctx.author?.id || ctx.user.id;
    const { app, clientSecret } = await createAppRecord({
      name,
      description,
      app_url: appUrl,
      allowed_origins: origins,
      redirect_uris: redirectUris,
      allowed_scopes: requestedScopes,
      owner_id: ownerId,
    });

    return NextResponse.json(
      {
        app: { ...toPublicApp(app), can_manage: true },
        clientSecret,
      },
      { status: 201 },
    );
  } catch (err) {
    console.error("POST /api/apps error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create app" },
      { status: 500 },
    );
  }
}
