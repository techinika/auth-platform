import { NextResponse } from "next/server";
import { isAllowedSelfServiceRole } from "@/lib/roles";
import { getCookieOptions, isTrustedMutationOrigin } from "@/lib/origins";
import { isValidOptionalHttpUrl, isValidUsername } from "@/lib/validation";
import { getAuthenticatedContext } from "@/lib/session";
import { updateAuthorByAuthUserId } from "@/lib/authors";

export async function PATCH(req: Request) {
  if (!isTrustedMutationOrigin(req)) {
    return NextResponse.json({ error: "Untrusted origin" }, { status: 403 });
  }

  try {
    const ctx = await getAuthenticatedContext(req);
    if (!ctx) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const body = await req.json();
    const {
      name,
      username,
      title,
      bio,
      location,
      lang,
      image_url,
      external_link,
      x_handle,
      github_handle,
      linkedin_handle,
      role,
    } = body;

    if (
      !isValidOptionalHttpUrl(external_link) ||
      !isValidOptionalHttpUrl(linkedin_handle) ||
      !isValidOptionalHttpUrl(image_url)
    ) {
      return NextResponse.json(
        { error: "Links and image URL must be valid http(s) URLs." },
        { status: 400 },
      );
    }

    const updateFields: Record<string, unknown> = {};
    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) {
        return NextResponse.json({ error: "Name cannot be empty." }, { status: 400 });
      }
      updateFields.name = name.trim();
    }
    if (username !== undefined) {
      if (username !== "" && !isValidUsername(username)) {
        return NextResponse.json(
          { error: "Username must be 3-30 characters (letters, numbers, -, _)." },
          { status: 400 },
        );
      }
      updateFields.username = username ? username.trim() : null;
    }
    if (title !== undefined) updateFields.title = title || null;
    if (bio !== undefined) updateFields.bio = bio || null;
    if (location !== undefined) updateFields.location = location || null;
    if (lang !== undefined && typeof lang === "string" && lang.trim()) {
      updateFields.lang = lang.trim().slice(0, 10);
    }
    if (image_url !== undefined) {
      const nextUrl = typeof image_url === "string" ? image_url.trim() || null : null;
      updateFields.image_url = nextUrl;
      if (!nextUrl || (ctx.author?.image_ref && ctx.author.image_ref.url !== nextUrl)) {
        updateFields.image_ref = null;
      }
    }
    if (body.image_ref === null) {
      updateFields.image_ref = null;
    }
    if (external_link !== undefined) updateFields.external_link = external_link || null;
    if (x_handle !== undefined) updateFields.x_handle = x_handle || null;
    if (github_handle !== undefined) updateFields.github_handle = github_handle || null;
    if (linkedin_handle !== undefined) updateFields.linkedin_handle = linkedin_handle || null;
    if (role !== undefined) {
      if (!isAllowedSelfServiceRole(role)) {
        return NextResponse.json({ error: "Invalid role" }, { status: 400 });
      }
      updateFields.role = role;
    }

    if (Object.keys(updateFields).length === 0) {
      return NextResponse.json({ error: "No fields to update" }, { status: 400 });
    }

    const { author: updatedAuthor, error: updateError } =
      await updateAuthorByAuthUserId(ctx.user.id, updateFields);

    if (updateError) {
      const msg =
        updateError.code === "23505"
          ? "Username or name is already taken."
          : updateError.message;
      return NextResponse.json({ error: msg }, { status: 400 });
    }

    const response = NextResponse.json({
      message: "Profile updated successfully",
      author: updatedAuthor,
    });

    if (ctx.refreshedSession) {
      const cookieOpts = getCookieOptions(req, 60 * 60 * 24 * 7);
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

    return response;
  } catch (err) {
    console.error("profile update error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
