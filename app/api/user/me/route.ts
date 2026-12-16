import supabase from "@/supabase/supabase";
import { NextResponse } from "next/server";

const isProduction = process.env.NODE_ENV === "production";
const cookieDomain = isProduction ? process.env.NEXT_PUBLIC_COOKIE_DOMAIN || undefined : undefined;

const refreshSession = async (refreshToken: string) => {
  const { data, error } = await supabase.auth.refreshSession({ refresh_token: refreshToken });
  if (error || !data.session) return null;
  return data.session;
};

export async function GET(req: Request) {
  try {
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

    const { data: initialUserData, error: authError } = await supabase.auth.getUser(
      accessToken
    );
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

    const { data: author, error: authorError } = await supabase
      .from("authors")
      .select("*, image_ref(id, url)")
      .eq("id", userId)
      .single();

    if (authorError && authorError.code !== "PGRST116") {
      return NextResponse.json({ error: "Failed to load profile" }, { status: 400 });
    }

    const response = NextResponse.json({
      user: userData.user,
      author: author || null,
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
    console.error("me endpoint error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
