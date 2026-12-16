import supabase from "@/supabase/supabase";
import { NextResponse } from "next/server";

const allowedOrigins = [
  process.env.NEXT_PUBLIC_AUTHOR_DASHBOARD_URL,
  process.env.NEXT_PUBLIC_ORG_DASHBOARD_URL,
].filter(Boolean) as string[];

const isProduction = process.env.NODE_ENV === "production";
const cookieDomain = isProduction ? process.env.NEXT_PUBLIC_COOKIE_DOMAIN || undefined : undefined;

const refreshSession = async (refreshToken: string) => {
  const { data, error } = await supabase.auth.refreshSession({ refresh_token: refreshToken });
  if (error || !data.session) return null;
  return data.session;
};

function getCorsHeaders(req: Request) {
  const origin = req.headers.get("origin") ?? "";
  const isAllowedOrigin = allowedOrigins.includes(origin);

  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
  };

  if (isAllowedOrigin) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Credentials"] = "true";
  }

  return headers;
}

export async function OPTIONS(req: Request) {
  return new NextResponse(null, {
    status: 204,
    headers: getCorsHeaders(req),
  });
}

export async function GET(req: Request) {
  const corsHeaders = getCorsHeaders(req);

  try {
    let token =
      req.headers.get("Authorization")?.replace("Bearer ", "") ||
      req.headers.get("cookie")?.match(/sb-access-token=([^;]+)/)?.[1];

    let refreshToken = req.headers.get("cookie")?.match(/sb-refresh-token=([^;]+)/)?.[1];
    let didRefresh = false;

    if (!token && !refreshToken) {
      return NextResponse.json(
        {
          authenticated: false,
          user: null,
          role: null,
        },
        { headers: corsHeaders },
      );
    }

    const { data: initialUserData, error: authError } = await supabase.auth.getUser(token);
    let userData = initialUserData;

    if ((authError || !userData?.user) && refreshToken) {
      const newSession = await refreshSession(refreshToken);
      if (newSession) {
        token = newSession.access_token;
        refreshToken = newSession.refresh_token;
        didRefresh = true;
        const { data: refreshedUser } = await supabase.auth.getUser(token);
        userData = { user: refreshedUser?.user || null };
      }
    }

    if (!userData?.user) {
      return NextResponse.json(
        {
          authenticated: false,
          user: null,
          role: null,
        },
        { headers: corsHeaders },
      );
    }

    const userId = userData.user.id;

    const { data: author, error: authorError } = await supabase
      .from("authors")
      .select("name, role, is_admin, image_url, active, image_ref(id, url)")
      .eq("id", userId)
      .single();

    const role = author?.role || "undecided";
    const profilePicture = (author?.image_ref as { url?: string } | null)?.url || author?.image_url;

    const response = NextResponse.json(
      {
        authenticated: true,
        user: userData.user,
        role,
        isAdmin: author?.is_admin,
        isActive: author?.active,
        name: author?.name,
        profilePicture,
      },
      { headers: corsHeaders },
    );

    if (didRefresh && token && refreshToken) {
      response.cookies.set("sb-access-token", token, {
        httpOnly: true,
        secure: isProduction,
        domain: cookieDomain,
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
        sameSite: "lax",
      });
      response.cookies.set("sb-refresh-token", refreshToken, {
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
    console.error("Status endpoint error:", err);
    return NextResponse.json(
      { authenticated: false, user: null, role: null },
      { status: 500, headers: corsHeaders },
    );
  }
}
