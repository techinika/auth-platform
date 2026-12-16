import { NextResponse } from "next/server";
import supabase, { supabaseAdmin } from "@/supabase/supabase";
import { isAllowedSelfServiceRole } from "@/lib/roles";
import { isRateLimited, rateLimitKey } from "@/lib/rate-limit";
import { getCookieOptions } from "@/lib/origins";
import {
  isValidEmail,
  isValidOptionalHttpUrl,
  isValidUsername,
  normalizeEmail,
  validatePasswordStrength,
} from "@/lib/validation";

export async function POST(req: Request) {
  try {
    if (isRateLimited(rateLimitKey(req, "register"))) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const body = await req.json();

    const {
      email,
      password,
      name,
      username,
      title,
      bio,
      externalLink,
      xHandle,
      linkedinLink,
      githubHandle,
      location,
      profilePicture,
      role,
    } = body;

    const normalizedEmail = normalizeEmail(email);
    if (!isValidEmail(normalizedEmail)) {
      return NextResponse.json(
        { error: "Please provide a valid email address." },
        { status: 400 },
      );
    }

    const passwordError = validatePasswordStrength(password);
    if (passwordError) {
      return NextResponse.json({ error: passwordError }, { status: 400 });
    }

    if (typeof name !== "string" || !name.trim()) {
      return NextResponse.json(
        { error: "Full name is required." },
        { status: 400 },
      );
    }

    if (!isValidUsername(username)) {
      return NextResponse.json(
        {
          error:
            "Username must be 3-30 characters using letters, numbers, hyphens, or underscores.",
        },
        { status: 400 },
      );
    }

    if (
      !isValidOptionalHttpUrl(externalLink) ||
      !isValidOptionalHttpUrl(linkedinLink) ||
      !isValidOptionalHttpUrl(profilePicture)
    ) {
      return NextResponse.json(
        { error: "Links and profile picture must be valid http(s) URLs." },
        { status: 400 },
      );
    }

    if (role !== undefined && !isAllowedSelfServiceRole(role)) {
      return NextResponse.json({ error: "Invalid role" }, { status: 400 });
    }

    const { data: signUpData, error: signUpError } =
      await supabaseAdmin.auth.admin.createUser({
        email: normalizedEmail,
        password,
        email_confirm: true,
      });

    if (signUpError || !signUpData.user) {
      return NextResponse.json(
        { error: signUpError?.message || "Failed to create account" },
        { status: 400 },
      );
    }

    const userId = signUpData.user.id;

    const insertPayload: Record<string, unknown> = {
      id: userId,
      auth_user_id: userId,
      email: normalizedEmail,
      name: name.trim(),
      username: username.trim(),
      title: typeof title === "string" && title.trim() ? title.trim() : null,
      bio: typeof bio === "string" && bio.trim() ? bio.trim() : null,
      external_link: externalLink || null,
      x_handle: xHandle || null,
      linkedin_handle: linkedinLink || null,
      github_handle: githubHandle || null,
      location: location || null,
      role: role || "reader",
      is_admin: false,
      active: true,
      lang: "en",
    };

    if (typeof profilePicture === "string" && profilePicture.trim()) {
      insertPayload.image_url = profilePicture.trim();
    }

    const { error: insertError } = await supabaseAdmin
      .from("authors")
      .insert(insertPayload);

    if (insertError) {
      await supabaseAdmin.auth.admin.deleteUser(userId);
      const message =
        insertError.code === "23505"
          ? "An account with this email, username, or name already exists."
          : insertError.message;
      return NextResponse.json({ error: message }, { status: 400 });
    }

    const { data: loginData } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });

    const response = NextResponse.json(
      {
        success: true,
        userId,
        authenticated: Boolean(loginData?.session),
      },
      { status: 200 },
    );

    if (loginData?.session) {
      const cookieOpts = getCookieOptions(req, 60 * 60 * 24 * 7);
      response.cookies.set("sb-access-token", loginData.session.access_token, cookieOpts);
      response.cookies.set("sb-refresh-token", loginData.session.refresh_token, cookieOpts);
    }

    return response;
  } catch (err) {
    console.error("Registration error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
