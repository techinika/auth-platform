import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/supabase/supabase";
import { getAuthenticatedContext } from "@/lib/session";
import { updateAuthorByAuthUserId } from "@/lib/authors";
import { getCookieOptions, isTrustedMutationOrigin } from "@/lib/origins";
import { checkRateLimit, rateLimitKey } from "@/lib/rate-limit";
import { isValidOptionalHttpUrl } from "@/lib/validation";

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const DEFAULT_UPLOAD_WORKER_URL = "https://uploads.api.techinika.com";
const ALLOWED_UPLOAD_HOSTS = new Set([
  "uploads.api.techinika.com",
  "upload.api.techinika.com",
]);

function detectRasterImage(
  bytes: Uint8Array,
): { mime: string; ext: string } | null {
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return { mime: "image/jpeg", ext: "jpg" };
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { mime: "image/png", ext: "png" };
  }
  if (
    bytes.length >= 6 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) &&
    bytes[5] === 0x61
  ) {
    return { mime: "image/gif", ext: "gif" };
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { mime: "image/webp", ext: "webp" };
  }
  if (
    bytes.length >= 12 &&
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  ) {
    const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
    if (brand === "avif" || brand === "avis") {
      return { mime: "image/avif", ext: "avif" };
    }
  }
  return null;
}

function resolveUploadWorkerOrigin(): string | null {
  const raw = (
    process.env.UPLOAD_WORKER_URL ||
    process.env.NEXT_PUBLIC_UPLOAD_WORKER_URL ||
    DEFAULT_UPLOAD_WORKER_URL
  ).trim();

  try {
    const parsed = new URL(raw);
    const host = parsed.hostname.toLowerCase();
    const isLocalDev =
      process.env.NODE_ENV !== "production" &&
      parsed.protocol === "http:" &&
      (host === "localhost" || host === "127.0.0.1");

    if (
      isLocalDev ||
      (parsed.protocol === "https:" &&
        (ALLOWED_UPLOAD_HOSTS.has(host) || host.endsWith(".techinika.com")))
    ) {
      return parsed.origin;
    }
    return null;
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  if (!isTrustedMutationOrigin(req)) {
    return NextResponse.json(
      {
        error:
          "Untrusted origin. Photo uploads must come from this auth app or an authorized techinika.com domain.",
        source: "origin",
      },
      { status: 403 },
    );
  }

  try {
    const ctx = await getAuthenticatedContext(req);
    if (!ctx) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }
    if (!ctx.author) {
      return NextResponse.json(
        { error: "Profile record not found" },
        { status: 404 },
      );
    }

    if (await checkRateLimit(rateLimitKey(req, "avatar-upload", ctx.user.id), 15)) {
      return NextResponse.json(
        { error: "Too many upload requests. Please try again shortly." },
        { status: 429 },
      );
    }

    const formData = await req.formData().catch(() => null);
    const fileEntry = formData?.get("file");
    if (!fileEntry || typeof fileEntry === "string") {
      return NextResponse.json(
        { error: "Please attach an image file in the 'file' field." },
        { status: 400 },
      );
    }

    if (fileEntry.size <= 0) {
      return NextResponse.json(
        { error: "Uploaded file is empty." },
        { status: 400 },
      );
    }

    if (fileEntry.size > MAX_AVATAR_BYTES) {
      return NextResponse.json(
        { error: "Profile photo must be 5 MB or smaller." },
        { status: 413 },
      );
    }

    const bytes = new Uint8Array(await fileEntry.arrayBuffer());
    const detected = detectRasterImage(bytes);
    if (!detected) {
      return NextResponse.json(
        {
          error:
            "Unsupported image format. Please upload a PNG, JPG, WebP, GIF, or AVIF image.",
        },
        { status: 400 },
      );
    }

    const workerOrigin = resolveUploadWorkerOrigin();
    if (!workerOrigin) {
      return NextResponse.json(
        { error: "Upload worker URL configuration is invalid." },
        { status: 500 },
      );
    }

    const workerApiKey = (
      process.env.UPLOAD_WORKER_API_KEY ||
      process.env.WORKER_API_KEY ||
      ""
    ).trim();

    if (!workerApiKey) {
      return NextResponse.json(
        {
          error:
            "Upload worker API key is not configured on the server. Set UPLOAD_WORKER_API_KEY or WORKER_API_KEY.",
        },
        { status: 503 },
      );
    }

    const uniqueFileName = `avatar-${ctx.author.id.slice(0, 8)}-${Date.now()}-${crypto.randomBytes(3).toString("hex")}.${detected.ext}`;
    const safeBlob = new Blob([bytes], { type: detected.mime });

    const workerForm = new FormData();
    workerForm.append("file", safeBlob, uniqueFileName);
    workerForm.append("folder", "avatars");
    workerForm.append("authorId", ctx.author.id);
    workerForm.append("record", "false");
    workerForm.append("optimize", "true");

    const workerRes = await fetch(`${workerOrigin}/api/upload`, {
      method: "POST",
      headers: {
        "X-API-Key": workerApiKey,
        Accept: "application/json",
      },
      body: workerForm,
      signal: AbortSignal.timeout(15000),
    });

    const workerRawText = await workerRes.text().catch(() => "");
    let workerBody: {
      url?: string;
      name?: string;
      error?: string;
    } = {};
    if (workerRawText) {
      try {
        const parsed = JSON.parse(workerRawText) as Record<string, unknown>;
        workerBody = {
          url: typeof parsed.url === "string" ? parsed.url : undefined,
          name: typeof parsed.name === "string" ? parsed.name : undefined,
          error: typeof parsed.error === "string" ? parsed.error : undefined,
        };
      } catch {
        workerBody = {};
      }
    }

    if (!workerRes.ok || !workerBody.url || !isValidOptionalHttpUrl(workerBody.url)) {
      const contentType = workerRes.headers.get("content-type") || "unknown";
      console.error("Upload worker rejected request:", {
        status: workerRes.status,
        contentType,
        hasJsonError: Boolean(workerBody.error),
      });

      let message = workerBody.error
        ? `Upload service rejected the request (${workerRes.status}): ${workerBody.error}`
        : `Upload service failed (${workerRes.status}).`;

      if (workerRes.status === 403 && !workerBody.error) {
        message =
          "Upload service firewall rejected the request (403). Check upload worker WAF/Bot rules or API key configuration.";
      }

      return NextResponse.json(
        {
          error: message,
          source: "upload_worker",
        },
        { status: workerRes.status >= 400 && workerRes.status < 500 ? workerRes.status : 502 },
      );
    }

    const uploadedUrl = workerBody.url.trim();

    const { data: assetData, error: assetError } = await supabaseAdmin
      .from("assets")
      .insert({
        name: uniqueFileName,
        url: uploadedUrl,
        type: "image",
        views: 0,
        author_id: ctx.author.id,
      })
      .select("id, name, url, type, views, author_id, created_at")
      .single();

    if (assetError || !assetData) {
      return NextResponse.json(
        { error: assetError?.message || "Failed to record uploaded asset." },
        { status: 500 },
      );
    }

    const { author: updatedAuthor, error: updateError } =
      await updateAuthorByAuthUserId(ctx.user.id, {
        image_ref: assetData.id,
        image_url: uploadedUrl,
      });

    if (updateError) {
      return NextResponse.json(
        { error: updateError.message || "Failed to link uploaded avatar to profile." },
        { status: 500 },
      );
    }

    const res = NextResponse.json({
      message: "Profile photo uploaded successfully.",
      asset: assetData,
      author: updatedAuthor,
    });

    if (ctx.refreshedSession) {
      const cookieOpts = getCookieOptions(req, 60 * 60 * 24 * 7);
      res.cookies.set(
        "sb-access-token",
        ctx.refreshedSession.access_token,
        cookieOpts,
      );
      res.cookies.set(
        "sb-refresh-token",
        ctx.refreshedSession.refresh_token,
        cookieOpts,
      );
    }

    return res;
  } catch (err) {
    console.error("POST /api/user/avatar error:", err);
    return NextResponse.json({ error: "Server error during upload" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  if (!isTrustedMutationOrigin(req)) {
    return NextResponse.json(
      {
        error:
          "Untrusted origin. Photo changes must come from this auth app or an authorized techinika.com domain.",
        source: "origin",
      },
      { status: 403 },
    );
  }

  try {
    const ctx = await getAuthenticatedContext(req);
    if (!ctx) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { author: updatedAuthor, error } = await updateAuthorByAuthUserId(
      ctx.user.id,
      {
        image_ref: null,
        image_url: null,
      },
    );

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      message: "Profile photo removed.",
      author: updatedAuthor,
    });
  } catch (err) {
    console.error("DELETE /api/user/avatar error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
