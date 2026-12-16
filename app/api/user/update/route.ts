import supabase from "@/supabase/supabase";
import { NextResponse } from "next/server";
import { isAllowedSelfServiceRole } from "@/lib/roles";

const isProduction = process.env.NODE_ENV === "production";
const cookieDomain = isProduction ? process.env.NEXT_PUBLIC_COOKIE_DOMAIN || undefined : undefined;

const refreshSession = async (refreshToken: string) => {
  const { data, error } = await supabase.auth.refreshSession({ refresh_token: refreshToken });
  if (error || !data.session) return null;
  return data.session;
};

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const { name, username, title, bio, location, external_link, x_handle, github_handle, linkedin_handle, role } = body;

    const accessToken =
      req.headers.get("Authorization")?.replace("Bearer ", "") ||
      req.headers.get("cookie")?.match(/sb-access-token=([^;]+)/)?.[1];

    const refreshToken = req.headers.get("cookie")?.match(/sb-refresh-token=([^;]+)/)?.[1];

    if (!accessToken && !refreshToken) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    let newAccessToken = accessToken;
    let newRefreshToken = refreshToken;
    let didRefresh = false;

    const { data: initialUserData, error: authError } = await supabase.auth.getUser(accessToken);
    let userData = initialUserData;

    if ((authError || !userData?.user) && refreshToken) {
      const newSession = await refreshSession(refreshToken);
      if (newSession) {
        newAccessToken = newSession.access_token;
        newRefreshToken = newSession.refresh_token;
        didRefresh = true;
        const { data: refreshedUser } = await supabase.auth.getUser(newAccessToken);
        userData = { user: refreshedUser?.user || null };
      }
    }

    if (!userData?.user) {
      return NextResponse.json({ error: "Invalid token" }, { status: 401 });
    }

    const userId = userData.user.id;

    const updateFields: Record<string, string | null> = {};
    if (name !== undefined) updateFields.name = name;
    if (username !== undefined) updateFields.username = username;
    if (title !== undefined) updateFields.title = title;
    if (bio !== undefined) updateFields.bio = bio;
    if (location !== undefined) updateFields.location = location;
    if (external_link !== undefined) updateFields.external_link = external_link;
    if (x_handle !== undefined) updateFields.x_handle = x_handle;
    if (github_handle !== undefined) updateFields.github_handle = github_handle;
    if (linkedin_handle !== undefined) updateFields.linkedin_handle = linkedin_handle;
    if (role !== undefined) {
      if (!isAllowedSelfServiceRole(role)) {
        return NextResponse.json({ error: "Invalid role" }, { status: 400 });
      }
      updateFields.role = role;
    }

    if (Object.keys(updateFields).length === 0) {
      return NextResponse.json({ error: "No fields to update" }, { status: 400 });
    }

    const { error: updateError } = await supabase
      .from("authors")
      .update(updateFields)
      .eq("id", userId);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 400 });
    }

    const { data: updatedAuthor } = await supabase
      .from("authors")
      .select("*, image_ref(id, url)")
      .eq("id", userId)
      .single();

    const response = NextResponse.json({
      message: "Profile updated successfully",
      author: updatedAuthor,
    });

    if (didRefresh && newAccessToken && newRefreshToken) {
      response.cookies.set("sb-access-token", newAccessToken, {
        httpOnly: true,
        secure: isProduction,
        domain: cookieDomain,
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
        sameSite: "lax",
      });
      response.cookies.set("sb-refresh-token", newRefreshToken, {
        httpOnly: true,
        secure: isProduction,
        domain: cookieDomain,
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
        sameSite: "lax",
      });
    }

    return response;
  } catch (err) {
    console.error("profile update error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
