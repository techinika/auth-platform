import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/session";
import { isAuthorAdmin } from "@/lib/authors";
import { isTrustedMutationOrigin } from "@/lib/origins";
import { getAppById, rotateAppSecretRecord, toPublicApp } from "@/lib/apps-store";

export async function POST(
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

    if (!isAuthorAdmin(ctx.author)) {
      return NextResponse.json(
        { error: "Administrator access required" },
        { status: 403 },
      );
    }

    const { id } = await params;
    const existing = await getAppById(id);
    if (!existing) {
      return NextResponse.json({ error: "App not found" }, { status: 404 });
    }

    const rotated = await rotateAppSecretRecord(id);
    if (!rotated) {
      return NextResponse.json({ error: "App not found" }, { status: 404 });
    }

    return NextResponse.json({
      app: { ...toPublicApp(rotated.app), can_manage: true },
      clientSecret: rotated.clientSecret,
    });
  } catch (err) {
    console.error("POST /api/apps/[id]/rotate-secret error:", err);
    return NextResponse.json(
      { error: "Failed to rotate client secret" },
      { status: 500 },
    );
  }
}
