import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/session";
import { isTrustedMutationOrigin } from "@/lib/origins";
import {
  VALID_SCOPE_IDS,
  deleteAppRecord,
  getAppById,
  toPublicApp,
  updateAppRecord,
  type AppScopeId,
} from "@/lib/apps-store";

function canManageApp(
  app: { owner_id: string | null },
  ctx: NonNullable<Awaited<ReturnType<typeof getAuthenticatedContext>>>,
): boolean {
  if (ctx.author?.is_admin) return true;
  if (app.owner_id && (app.owner_id === ctx.user.id || app.owner_id === ctx.author?.id)) {
    return true;
  }
  return false;
}

export async function PATCH(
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
    const existing = await getAppById(id);
    if (!existing) {
      return NextResponse.json({ error: "App not found" }, { status: 404 });
    }
    if (!canManageApp(existing, ctx)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const updates: Parameters<typeof updateAppRecord>[1] = {};

    if (typeof body?.name === "string" && body.name.trim()) {
      updates.name = body.name.trim().slice(0, 80);
    }
    if (body?.description !== undefined) {
      updates.description =
        typeof body.description === "string" && body.description.trim()
          ? body.description.trim()
          : null;
    }
    if (typeof body?.app_url === "string" && body.app_url.trim()) {
      try {
        const parsed = new URL(body.app_url.trim());
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
          return NextResponse.json({ error: "Invalid App URL" }, { status: 400 });
        }
        updates.app_url = parsed.toString();
      } catch {
        return NextResponse.json({ error: "Invalid App URL" }, { status: 400 });
      }
    }
    if (body?.allowed_origins !== undefined) {
      const items = Array.isArray(body.allowed_origins)
        ? body.allowed_origins
        : String(body.allowed_origins || "").split(/[\n,]/);
      const origins: string[] = [];
      for (const item of items) {
        const trimmed = String(item || "").trim();
        if (!trimmed) continue;
        try {
          const parsed = new URL(trimmed);
          if (parsed.protocol === "http:" || parsed.protocol === "https:") {
            if (!origins.includes(parsed.origin)) origins.push(parsed.origin);
          } else {
            return NextResponse.json({ error: `Invalid origin: ${trimmed}` }, { status: 400 });
          }
        } catch {
          return NextResponse.json({ error: `Invalid origin: ${trimmed}` }, { status: 400 });
        }
      }
      updates.allowed_origins = origins;
    }
    if (body?.redirect_uris !== undefined) {
      const items = Array.isArray(body.redirect_uris)
        ? body.redirect_uris
        : String(body.redirect_uris || "").split(/[\n,]/);
      const uris: string[] = [];
      for (const item of items) {
        const trimmed = String(item || "").trim();
        if (!trimmed) continue;
        try {
          const parsed = new URL(trimmed);
          if (parsed.protocol === "http:" || parsed.protocol === "https:") {
            if (!uris.includes(parsed.toString())) uris.push(parsed.toString());
          } else {
            return NextResponse.json({ error: `Invalid redirect URI: ${trimmed}` }, { status: 400 });
          }
        } catch {
          return NextResponse.json({ error: `Invalid redirect URI: ${trimmed}` }, { status: 400 });
        }
      }
      updates.redirect_uris = uris;
    }
    if (Array.isArray(body?.allowed_scopes)) {
      const filtered = body.allowed_scopes.filter(
        (s: unknown): s is AppScopeId =>
          typeof s === "string" && VALID_SCOPE_IDS.has(s),
      );
      updates.allowed_scopes = filtered.length > 0 ? filtered : ["profile:basic"];
    }
    if (typeof body?.is_active === "boolean") {
      updates.is_active = body.is_active;
    }

    const updated = await updateAppRecord(id, updates);
    if (!updated) {
      return NextResponse.json({ error: "App not found" }, { status: 404 });
    }

    return NextResponse.json({
      app: { ...toPublicApp(updated), can_manage: true },
    });
  } catch (err) {
    console.error("PATCH /api/apps/[id] error:", err);
    return NextResponse.json({ error: "Failed to update app" }, { status: 500 });
  }
}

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
    const existing = await getAppById(id);
    if (!existing) {
      return NextResponse.json({ error: "App not found" }, { status: 404 });
    }
    if (!canManageApp(existing, ctx)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await deleteAppRecord(id);
    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error("DELETE /api/apps/[id] error:", err);
    return NextResponse.json({ error: "Failed to delete app" }, { status: 500 });
  }
}
