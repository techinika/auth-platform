import supabase from "@/supabase/supabase";
import { NextResponse } from "next/server";

const allowedOrigins = [
  process.env.NEXT_PUBLIC_AUTHOR_DASHBOARD_URL,
  process.env.NEXT_PUBLIC_ORG_DASHBOARD_URL,
].filter(Boolean) as string[];

function getCorsHeaders(req: Request) {
  const origin = req.headers.get("origin") ?? "";
  const isAllowedOrigin = allowedOrigins.includes(origin);

  return {
    "Access-Control-Allow-Origin": isAllowedOrigin ? origin : (allowedOrigins[0] || "*"),
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
  };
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
    const token =
      req.headers.get("Authorization")?.replace("Bearer ", "") ||
      req.headers.get("cookie")?.match(/sb-access-token=([^;]+)/)?.[1];

    if (!token) {
      return NextResponse.json(
        {
          authenticated: false,
          user: null,
          role: null,
        },
        { headers: corsHeaders },
      );
    }

    const { data: userData, error: authError } =
      await supabase.auth.getUser(token);

    if (authError || !userData?.user) {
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
      .select("role, is_admin, image_url")
      .eq("id", userId)
      .single();

    const role = author?.role || "undecided";

    return NextResponse.json(
      {
        authenticated: true,
        user: userData.user,
        role,
        isAdmin: author?.is_admin,
        profilePicture: author?.image_url,
      },
      { headers: corsHeaders },
    );
  } catch (err) {
    console.error("Status endpoint error:", err);
    return NextResponse.json(
      { authenticated: false, user: null, role: null },
      { status: 500, headers: corsHeaders },
    );
  }
}
