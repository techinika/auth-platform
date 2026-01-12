import supabase from "@/supabase/supabase";
import { NextResponse } from "next/server";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": `${process.env.NEXT_PUBLIC_DASHBOARD_URL}`,
  "Access-Control-Allow-Credentials": "true",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: CORS_HEADERS,
  });
}

export async function GET(req: Request) {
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
        { headers: CORS_HEADERS }
      );
    }

    const { data: userData, error: authError } = await supabase.auth.getUser(
      token
    );

    if (authError || !userData?.user) {
      return NextResponse.json(
        {
          authenticated: false,
          user: null,
          role: null,
        },
        { headers: CORS_HEADERS }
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
      { headers: CORS_HEADERS }
    );
  } catch (err) {
    console.error("Status endpoint error:", err);
    return NextResponse.json(
      { authenticated: false, user: null, role: null },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
